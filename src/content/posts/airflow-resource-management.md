---
title: "One greedy DAG shouldn't starve the rest — resource management in Airflow 3"
summary: "A single heavy DAG — a big backfill, a massive fan-out, long-running tasks — can monopolize the whole environment and make every other pipeline late. Here's the toolbox to stop that, from the finest knob to the most radical: pools, priorities, concurrency limits, queues, and the one senior reflex that beats them all."
date: 2026-12-06
lang: "en"
tag: "Platform engineering"
---

Sooner or later one DAG becomes the problem child. A nightly backfill, a fan-out over ten thousand files, a handful of tasks that each run for an hour. It fills every worker slot, and suddenly your small, business-critical pipelines are stuck in the queue behind it. The scheduler isn't broken — it's doing exactly what you told it, which is *nothing in particular*.

This is the classic **noisy-neighbor** problem, and Airflow 3 gives you a precise toolbox for it. Here it is, from the finest knob to the most radical — and the one reflex that makes most of it unnecessary.

## Pools: give the greedy DAG a budget

A **pool** is a bounded set of execution slots. Tasks assigned to a pool can only run `slots`-at-a-time; the rest wait. By default every task lands in `default_pool` (128 slots). The fix for a greedy DAG is to put *its* tasks in a **dedicated pool with a small budget**, so it can never consume more than its share.

Create the pool once (CLI, or via Composer):

```bash
# Airflow CLI
airflow pools set heavy_pool 4 "Budget for the heavy ingestion/backfill tasks"

# On Cloud Composer
gcloud composer environments run my-env --location europe-west1 \
  pools set -- heavy_pool 4 "Budget for the heavy ingestion/backfill tasks"
```

Then point the heavy tasks at it:

```python
from airflow.providers.standard.operators.python import PythonOperator

transform = PythonOperator(
    task_id="transform",
    python_callable=run_transform,
    pool="heavy_pool",      # capped at the pool's 4 slots, whatever else happens
)
```

Even inside that budget, not all tasks are equal. A task that is genuinely expensive can claim **several slots at once** with `pool_slots`, so Airflow counts it as the heavyweight it is:

```python
heavy_merge = PythonOperator(
    task_id="heavy_merge",
    python_callable=run_merge,
    pool="heavy_pool",
    pool_slots=4,           # this one task eats the whole 4-slot budget — it runs alone
)
```

With `pool_slots=4` against a 4-slot pool, `heavy_merge` runs on its own and nothing else in that pool starts until it's done — a clean way to serialize a memory-hungry step without touching the rest of the environment.

## Priorities: who goes first when slots are scarce

When more tasks are runnable than there are slots, `priority_weight` decides the order. Give your critical path a higher weight so it jumps the queue:

```python
critical = PythonOperator(
    task_id="critical_kpi_refresh",
    python_callable=refresh_kpis,
    priority_weight=100,        # scheduled ahead of ordinary tasks under contention
    weight_rule="absolute",     # take this number as-is (not summed with downstream)
)
```

`weight_rule="absolute"` uses the number you set literally. The default (`"downstream"`) instead adds up the weights of everything downstream — handy to prioritize whole branches, surprising if you don't know it's happening.

## Concurrency limits: caps at every level

Pools cap a *category* of tasks. Sometimes you want to cap a *DAG* or a *single task*.

**Per DAG** — stop one DAG from flooding the scheduler, and stop backfills from running many days at once:

```python
from airflow import DAG
import pendulum

with DAG(
    dag_id="heavy_backfill",
    start_date=pendulum.datetime(2024, 1, 1, tz="UTC"),
    schedule="@daily",
    catchup=False,
    max_active_tasks=8,     # at most 8 of this DAG's tasks run concurrently
    max_active_runs=1,      # one run at a time — no 30 backfill days in parallel
) as dag:
    ...
```

**Per task** — the big one for **dynamic task mapping**. `.expand()` can explode into thousands of parallel tasks; `max_active_tis_per_dag` throttles how many run at once without giving up the fan-out:

```python
# Map over a dynamic list of input files, but never more than 5 at a time.
load = PythonOperator.partial(
    task_id="load_file",
    python_callable=load_one_file,
    max_active_tis_per_dag=5,
).expand(op_args=discover_files())
```

## Queues: send heavy work to its own workers

Limiting slots still runs the heavy tasks on the *same* workers as everything else. With the Celery or Kubernetes executor you can route them to **dedicated workers** with `queue`:

```python
export = PythonOperator(
    task_id="export",
    python_callable=run_export,
    queue="heavy",          # only workers listening on "heavy" pick this up
)
```

Now the heavy tasks live on their own machines (sized for them), and the lightweight DAGs keep humming on the default workers. When two workloads are *truly* different profiles, the cleanest isolation is a **separate Composer environment** altogether.

On **Composer 3**, these knobs meet the environment: the number and size of workers, autoscaling, and `[core] parallelism` (the ceiling across the whole environment). Pools and `max_active_*` live *inside* that ceiling — there's no point budgeting 50 pool slots if the environment only has 12.

## The senior reflex: Airflow orchestrates, it doesn't compute

Here's the thing that makes most of the above unnecessary: **a DAG is only "greedy" when the heavy work runs on the Airflow worker itself.** It usually shouldn't. Push the compute to the engine built for it — BigQuery, Dataflow, Dataproc, a Cloud Run job — and let the worker just *wait* for it.

And waiting should cost nothing. A **deferrable** operator hands the wait off to the triggerer and **releases its worker slot** while the external job runs:

```python
from airflow.providers.google.cloud.operators.bigquery import BigQueryInsertJobOperator

transform = BigQueryInsertJobOperator(
    task_id="transform",
    configuration={"query": {"query": "{{ sql }}", "useLegacySql": False}},
    deferrable=True,     # BigQuery does the heavy lifting; the worker slot is freed meanwhile
)
```

The same pattern applies to sensors — use the async variants so a waiting task isn't sitting on a slot for hours:

```python
from airflow.providers.standard.sensors.time_delta import TimeDeltaSensorAsync
```

Do this and the "greedy" DAG stops being greedy *on Airflow*: its tasks submit work, defer, and hold nothing. The contention problem you were about to solve with pools often just... disappears.

## A decision order

When a DAG is crowding out the others, go down this list — stop as soon as it's solved:

1. **Is the heavy work on the worker?** Offload it (BigQuery/Dataflow/Cloud Run) and make the wait **deferrable**. Fix this first; it's usually the real cause.
2. **Cap it** with a dedicated **pool** (and `pool_slots` for the truly heavy tasks).
3. **Protect the critical path** with `priority_weight`.
4. **Bound** the DAG (`max_active_runs`, `max_active_tasks`) and mapped tasks (`max_active_tis_per_dag`).
5. **Isolate** with a dedicated **queue**/workers, or a separate environment when the profile is genuinely different.

I wired exactly these knobs into my config-driven Airflow DAG builder: each flow declares an optional `resources` block (pool, priority, weight rule, run limits) and the mother class applies it to the whole DAG — so capping a greedy flow is a few lines of config, not a per-task edit. See [the builder write-up](https://mithy45.github.io/qguyot-personal-site/blog/industrializing-airflow-dag-builders/) and [the repo](https://github.com/mithy45/qguyot-airflow-dag-builders).

Pools and priorities are how you *share* an environment fairly. Offloading and deferral are how you stop needing to fight over it in the first place.

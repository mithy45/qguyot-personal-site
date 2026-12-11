---
title: "One greedy DAG shouldn't starve the rest — resource management in Airflow 3"
summary: "A single heavy DAG — a large backfill, a massive fan-out, long-running tasks — can monopolize an entire environment and delay every other pipeline. Here is the full set of controls to prevent that, from the finest-grained to the most radical: pools, priorities, concurrency limits, queues, and the one practice that makes most of them unnecessary."
date: 2026-12-06
lang: "en"
tag: "Platform engineering"
tech: ["Airflow", "Cloud Composer"]
translationKey: "airflow-resources"
---

Sooner or later, a single DAG becomes the one that disrupts everything else: a nightly backfill, a fan-out across ten thousand files, a handful of tasks that each run for an hour. It fills every worker slot, and the small, business-critical pipelines end up queued behind it. The scheduler is not malfunctioning — it is doing exactly what it was told, which includes nothing in particular about fairness.

This is the classic **noisy-neighbor** problem, and Airflow 3 provides a precise set of controls for it. They are presented here from the finest-grained to the most radical — along with the one practice that makes most of them unnecessary.

## Pools: giving a demanding DAG a budget

A **pool** is a bounded set of execution slots. A pool with *N* slots runs at most *N* of its tasks at a time; the rest wait. By default, every task lands in `default_pool` (128 slots). The remedy for a resource-hungry DAG is to place its tasks in a **dedicated pool with a small budget**, so it can never consume more than its share.

Create the pool once (via the CLI or Composer):

```bash
# Airflow CLI
airflow pools set heavy_pool 4 "Budget for the heavy ingestion/backfill tasks"

# On Cloud Composer
gcloud composer environments run my-env --location europe-west1 \
  pools set -- heavy_pool 4 "Budget for the heavy ingestion/backfill tasks"
```

Then assign the heavy tasks to it:

```python
from airflow.providers.standard.operators.python import PythonOperator

transform = PythonOperator(
    task_id="transform",
    python_callable=run_transform,
    pool="heavy_pool",      # capped at the pool's 4 slots, whatever else happens
)
```

Within that budget, not all tasks are equal. A genuinely expensive task can claim **several slots at once** with `pool_slots`, so Airflow accounts for its true weight:

```python
heavy_merge = PythonOperator(
    task_id="heavy_merge",
    python_callable=run_merge,
    pool="heavy_pool",
    pool_slots=4,           # this one task consumes the whole 4-slot budget — it runs alone
)
```

With `pool_slots=4` against a four-slot pool, `heavy_merge` runs on its own: nothing else in that pool starts until it completes — a clean way to serialize a memory-intensive step without affecting the rest of the environment.

## Priorities: ordering work when slots are scarce

When more tasks are runnable than there are slots, `priority_weight` determines the order. Assign a higher weight to the critical path so it is scheduled ahead of the rest:

```python
critical = PythonOperator(
    task_id="critical_kpi_refresh",
    python_callable=refresh_kpis,
    priority_weight=100,        # scheduled ahead of ordinary tasks under contention
    weight_rule="absolute",     # take this number as-is (not summed with downstream)
)
```

`weight_rule="absolute"` uses the value literally. The default, `"downstream"`, instead sums the weights of everything downstream — useful for prioritizing entire branches, but easy to misjudge if you are unaware it is happening.

## Concurrency limits: caps at every level

Pools cap a *category* of tasks. Sometimes the cap belongs on a single *DAG* or a single *task*.

**Per DAG** — to prevent one DAG from flooding the scheduler, and to stop a backfill from running many days at once:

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

**Per task** — particularly relevant for **dynamic task mapping**. `.expand()` can produce thousands of parallel tasks; `max_active_tis_per_dag` limits how many run at once without sacrificing the fan-out:

```python
# Map over a dynamic list of input files, but never more than 5 at a time.
load = PythonOperator.partial(
    task_id="load_file",
    python_callable=load_one_file,
    max_active_tis_per_dag=5,
).expand(op_args=discover_files())
```

## Queues: routing heavy work to dedicated workers

Limiting slots still runs the heavy tasks on the *same* workers as everything else. With the Celery or Kubernetes executor, they can be routed to **dedicated workers** via `queue`:

```python
export = PythonOperator(
    task_id="export",
    python_callable=run_export,
    queue="heavy",          # only workers listening on "heavy" pick this up
)
```

The heavy tasks then run on their own machines, sized accordingly, while the lightweight DAGs continue to run on the default workers. When two workloads have genuinely different profiles, the cleanest isolation is a **separate Composer environment** altogether.

On **Composer 3**, these controls meet the environment itself: the number and size of workers, autoscaling, and `[core] parallelism` (the ceiling across the whole environment). Pools and the `max_active_*` limits operate *within* that ceiling — there is no point budgeting 50 pool slots if the environment provides only 12.

## The decisive practice: Airflow orchestrates, it does not compute

The single practice that renders most of the above unnecessary: **a DAG is only resource-hungry when the heavy work runs on the Airflow worker itself** — and it usually should not. Delegate the computation to the engine built for it — BigQuery, Dataflow, Dataproc, a Cloud Run job — and let the worker simply wait for the result.

That wait should cost nothing. A **deferrable** operator hands the wait to the triggerer and **releases its worker slot** while the external job runs:

```python
from airflow.providers.google.cloud.operators.bigquery import BigQueryInsertJobOperator

transform = BigQueryInsertJobOperator(
    task_id="transform",
    configuration={"query": {"query": "{{ sql }}", "useLegacySql": False}},
    deferrable=True,     # BigQuery does the heavy lifting; the worker slot is freed meanwhile
)
```

The same approach applies to sensors: use the async variants so a waiting task does not hold a slot for hours:

```python
from airflow.providers.standard.sensors.time_delta import TimeDeltaSensorAsync
```

With this in place, the resource-hungry DAG is no longer demanding *on Airflow itself*: its tasks submit work, defer, and hold nothing. The contention problem that pools were about to solve is frequently eliminated entirely.

## A decision order

When a DAG is crowding out the others, work down this list and stop as soon as the issue is resolved:

1. **Is the heavy work on the worker?** Offload it (BigQuery/Dataflow/Cloud Run) and make the wait **deferrable**. Address this first; it is usually the real cause.
2. **Cap it** with a dedicated **pool** (and `pool_slots` for the genuinely heavy tasks).
3. **Protect the critical path** with `priority_weight`.
4. **Bound** the DAG (`max_active_runs`, `max_active_tasks`) and mapped tasks (`max_active_tis_per_dag`).
5. **Isolate** with a dedicated **queue** and workers, or a separate environment when the profile is genuinely different.

I wired exactly these controls into my config-driven Airflow DAG builder: each flow declares an optional `resources` block (pool, priority, weight rule, run limits) and the parent class applies it to the whole DAG — so capping a demanding flow is a few lines of configuration rather than a task-by-task change. See [the builder write-up](https://mithy45.github.io/qguyot-personal-site/blog/industrializing-airflow-dag-builders/) and [the repo](https://github.com/mithy45/qguyot-airflow-dag-builders).

Pools and priorities are how an environment is shared fairly. Offloading and deferral are how the need to compete for it is removed in the first place.

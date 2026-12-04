---
title: "Industrializing Airflow: generate your DAGs from a config, don't hand-write them"
summary: "Writing an Airflow DAG by hand for every data flow doesn't scale. A mother DagBuilder + a DataformBuilder turn a short, validated config into a full DAG — with Airflow Assets for chaining and Dataform run directly in a task."
date: 2026-12-03
lang: "en"
tag: "Platform engineering"
---

Every data team hits the same wall. The first few Airflow DAGs are fun to write. By the thirtieth, you're copy-pasting the same scheduling, the same dependency wiring, the same monitoring — slightly differently each time. A small mistake in any of that plumbing silently breaks a pipeline in production, and nobody notices until a downstream table is stale.

The fix isn't "write DAGs more carefully". It's to **stop writing them by hand**.

## One config, one flow, one DAG

A team describes *what* its flow needs in a short config, and the platform generates the *how* — the entire DAG — identically for everyone.

```json
{
  "name": "orders_daily_enrichment",
  "input_assets": ["bq://sales/raw/orders"],
  "output_assets": ["bq://sales/mart/orders_enriched"],
  "dataform": {
    "project": "data-platform-prod",
    "region": "europe-west1",
    "repository": "sales-transformations",
    "tag": "orders_enriched"
  }
}
```

The config is a **self-validating dataclass** per flow kind: build a `DataformConfig` and it checks its own requirements on the spot — a missing project or repository fails loudly, not halfway through building the DAG.

## A mother builder, then one class per flow kind

```python
class DagBuilder:
    def __init__(self, config):
        self.config = config
        self._dag = self._init_dag()                 # the DAG, instantiated once

    def build(self):
        task_id = get_parsing_context().task_id      # set on the worker
        with self._dag:
            if task_id is not None:
                self._make(task_id)                  # minimalist: only that task
            else:
                start = EmptyOperator(task_id="start")
                end = EmptyOperator(task_id="end")
                self.wire(start, end)                # the subclass owns dependencies
        return self._dag
```

The **mother class, `DagBuilder`**, owns everything identical across flow kinds: the DAG (instantiated once), data-aware scheduling, and the two mandatory bookend tasks — a `start` and an `end` `EmptyOperator`.

A **kind subclass, `DataformBuilder`**, implements two things — `make_task(task_id)`, which returns **one operator per task**, and `wire()`, which **owns the dependencies**:

```python
class DataformBuilder(DagBuilder):
    def make_task(self, task_id):
        if task_id == "compile":
            return DataformCreateCompilationResultOperator(...)
        if task_id == "run_dataform":
            return DataformCreateWorkflowInvocationOperator(..., outlets=output_assets)

    def wire(self, start, end):
        start >> self.make_task("compile") >> self.make_task("run_dataform") >> end
```

`self.make_task(...)` resolves to the subclass's method (plain polymorphism); the mother only declares the contract. A new kind is a small, focused class — not another full DAG.

And `build()` takes no argument: it always reads `get_parsing_context().task_id`. On the scheduler it's `None` → the whole DAG. On the worker, Composer parses the file once per task and sets `task_id` → only that task is built, which keeps parsing cheap.

## Chaining flows with Airflow Assets

Instead of a separate message bus to connect flows, this leans on **Airflow's own Assets** (the data-aware scheduling that matured in Airflow 3):

- **Input Assets** (optional) drive scheduling: a flow runs when its inputs are *refreshed*, not on a clock.
- **Output Assets** are emitted by the run task: finishing the run updates them, which **automatically triggers any downstream flow** scheduled on those assets.

So `orders_daily_enrichment` produces `bq://sales/mart/orders_enriched`, and a `customers_segmentation` flow that lists it as an input Asset just... starts, on its own, when the data is ready. No cron guessing, no glue.

## Run Dataform directly — skip the Cloud Run detour

A common approach is to run the Dataform CLI inside a container on Cloud Run, launched by the DAG. It works, but it's an extra service to build, deploy, monitor and fail. The managed **Dataform API** lets you compile and invoke a workspace **straight from a task** (`DataformCreateCompilationResultOperator` → `DataformCreateWorkflowInvocationOperator`). One task = one operator, the run task *is* the Dataform run, and it's the task that emits the output Assets. One less moving part.

## Where the DAG is generated

Each flow repo owns its config and a tiny DAG file — four lines that build the DAG. The **CI/CD ships it to the Cloud Composer bucket on GCS**; Composer discovers the DAG and the shared library (synced to the same environment) turns the config into the DAG. The flow repo carries no orchestration code of its own.

## The code

Two small public repos, written from scratch to illustrate the approach:

- **[qguyot-airflow-dag-builders](https://github.com/mithy45/qguyot-airflow-dag-builders)** — the library: `DagBuilder`, `DataformBuilder`, the self-validating config, a runnable demo and tests.
- **[qguyot-airflow-flow-example](https://github.com/mithy45/qguyot-airflow-flow-example)** — an example flow repo: one `flow.json`, a four-line DAG file, the rest generated by the library.

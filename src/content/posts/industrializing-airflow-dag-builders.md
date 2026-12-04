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

```python
@dataclass
class DataformConfig(DagConfig):          # DagConfig holds name, schedule, assets...
    project: str = ""
    region: str = ""
    repository: str = ""

    def __post_init__(self):
        super().__post_init__()           # validates the common fields first
        if not (self.project and self.region and self.repository):
            raise ValueError("a Dataform flow needs project, region and repository")
```

## A mother builder, then one class per flow kind

```python
class DagBuilder:                                    # the mother
    def build(self):
        task_id = get_parsing_context().task_id      # set on the worker
        with self._dag:                              # the DAG, instantiated once
            tasks = {}
            if task_id is not None:
                tasks[task_id] = self._build_task(task_id)  # only that task
            else:
                tasks["start"] = self._build_task("start")
                tasks["end"] = self._build_task("end")
                for tid in self.task_ids:
                    tasks[tid] = self._build_task(tid)
                self.set_dependencies(tasks)               # the mother wires the edges
        return self._dag

    def _build_task(self, task_id):
        # start/end are the mother's — EmptyOperator here, but nothing forces that.
        if task_id == "start":
            return EmptyOperator(task_id="start")
        if task_id == "end":
            return EmptyOperator(task_id="end")
        return self.make_task(task_id)
```

The **mother class, `DagBuilder`**, owns everything identical across flow kinds: the DAG (instantiated once), data-aware scheduling, the `start`/`end` tasks, and — crucially — the actual chaining (`set_dependencies` applies the edges, including those to `start` and `end`).

A **kind subclass, `DataformBuilder`**, declares its tasks and edges as data, letting both be **conditional on the config**:

```python
class DataformBuilder(DagBuilder):
    @property
    def task_ids(self):
        ids = ["compile"]
        if self.config.enable_validation:
            ids.append("validate")       # an extra task, only when configured
        ids.append("run_dataform")
        return ids

    def make_task(self, task_id):
        ...  # dispatch to make_compile_task / make_validation_task / make_run_task

    def get_dependencies(self):              # only edges between its own tasks
        if self.config.enable_validation:
            return [("compile", "validate"), ("validate", "run_dataform")]
        return [("compile", "run_dataform")]
```

The subclass never names `start` or `end`. The mother wires the kind's internal edges, then **auto-connects** `start` to the entry task(s) (no internal upstream) and the exit task(s) (no internal downstream) to `end` — so that boilerplate is written once, not in every kind.

**Each flow kind implements exactly three methods** — nothing more:

- a **`task_ids`** property — the tasks it contributes (can depend on the config);
- **`make_task(task_id)`** — returns the single operator for one task id;
- **`get_dependencies()`** — the `(upstream, downstream)` edges **between its own tasks** (never `start`/`end`).

…plus its own **config dataclass**. Everything else lives in the mother: the DAG, the `start`/`end` tasks, and `set_dependencies()` which applies the internal edges and auto-connects `start`/`end`. `self.make_task(...)` resolves to the subclass's method (plain polymorphism), so a new kind is a small, focused class — not another full DAG.

And `build()` takes no argument: it always reads `get_parsing_context().task_id`. On the scheduler it's `None` → the whole DAG. On the worker, Composer parses the file once per task and sets `task_id` → only that task is built, which keeps parsing cheap.

## Chaining flows with Airflow Assets

Instead of a separate message bus to connect flows, this leans on **Airflow's own Assets** (the data-aware scheduling that matured in Airflow 3):

- **Input Assets** (optional) drive scheduling: a flow runs when its inputs are *refreshed*, not on a clock.
- **Output Assets** are emitted by the run task: finishing the run updates them, which **automatically triggers any downstream flow** scheduled on those assets.

So `orders_daily_enrichment` produces `bq://sales/mart/orders_enriched`, and a `customers_segmentation` flow that lists it as an input Asset just... starts, on its own, when the data is ready. No cron guessing, no glue.

## Run Dataform directly — skip the Cloud Run detour

A common approach is to run the Dataform CLI inside a container on Cloud Run, launched by the DAG. It works, but it's an extra service to build, deploy, monitor and fail. The managed **Dataform API** lets you compile and invoke a workspace **straight from a task** (`DataformCreateCompilationResultOperator` → `DataformCreateWorkflowInvocationOperator`). One task = one operator, the run task *is* the Dataform run, and it's the task that emits the output Assets. One less moving part.

## Running it on Cloud Composer

Two folders, one rule each:

- The **shared library** goes to the environment's **`plugins/`** folder — Composer puts `plugins/` on the Python path, so `from dagbuilders import ...` just works.
- Each **flow's DAG file** (plus its config) goes to **`dags/`** — four lines that build the DAG.

On **GCP Composer**, both are synced through the environment's **GCS bucket** (`gs://<composer-bucket>/plugins/` and `gs://<composer-bucket>/dags/`), typically by CI/CD. **Locally**, the `composer-dev` CLI gives you the same `plugins/` and `dags/` folders to drop them in. Same layout, same code.

Two Airflow quirks will bite you silently — I hit both while testing this on a local Composer (Airflow 3):

- **Use absolute imports inside the library.** Composer imports each file in `plugins/` on its own, not as part of a package, so a relative import (`from ..builder import ...`) raises *attempted relative import with no known parent package*. Import by the package name instead — `from dagbuilders.builder import ...` — it resolves through the path however the file is loaded.
- **Put the word "airflow" in every DAG file.** Airflow's `safe_mode` only parses a file in `dags/` if it contains both `"airflow"` and `"dag"`. A file that merely imports your library and calls `.build()` can contain neither — and Airflow skips it with **no error and no DAG**. A one-line comment (`# Airflow DAG`) is enough.

Everything above was **verified on a real Airflow 3 environment** — the whole-DAG build, the conditional validation task, and the single-task worker parse.

## The code

Two small public repos, written from scratch to illustrate the approach:

- **[qguyot-airflow-dag-builders](https://github.com/mithy45/qguyot-airflow-dag-builders)** — the library: `DagBuilder`, `DataformBuilder`, the self-validating config, a runnable demo and tests.
- **[qguyot-airflow-flow-example](https://github.com/mithy45/qguyot-airflow-flow-example)** — an example flow repo: one `flow.json`, a four-line DAG file, the rest generated by the library.

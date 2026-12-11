---
title: "Industrializing Airflow: generate your DAGs from a config, don't hand-write them"
summary: "Writing an Airflow DAG by hand for every data flow doesn't scale. A parent DagBuilder plus an IngestionBuilder turn a short, validated config into a full DAG — load raw into a date-sharded table, transform into the target, one guaranteed output Asset named after the flow, and the SQL kept in the flow's own transform.sql / check.sql."
date: 2026-12-03
lang: "en"
tag: "Platform engineering"
tech: ["Airflow", "Cloud Composer", "Python", "BigQuery"]
translationKey: "industrializing-airflow"
---

Every data team reaches the same wall. The first few Airflow DAGs are straightforward to write. By the thirtieth, you are copy-pasting the same scheduling, the same dependency wiring, the same monitoring — each one slightly different. A small mistake anywhere in that plumbing silently breaks a pipeline in production, and it goes unnoticed until a downstream table is stale.

The answer is not to "write DAGs more carefully". It is to **stop writing them by hand**.

## One config, one flow, one DAG

A team describes *what* its flow needs in a short config, and the platform generates the *how* — the entire DAG — identically for everyone.

```json
{
  "name": "customers_daily_ingest",
  "ingestion": {
    "bucket": "landing-zone",
    "glob": "crm/customers/dt=*/*.jsonl",
    "file_format": "NEWLINE_DELIMITED_JSON",
    "target": { "project": "data-platform-{{ env }}", "dataset": "crm", "table": "customers_raw" },
    "sql_params": {
      "target": { "project": "data-platform-{{ env }}", "dataset": "crm", "table": "customers" },
      "source": { "project": "data-platform-{{ env }}", "dataset": "crm", "table": "customers_raw_*" }
    },
    "enable_check": true
  }
}
```

The config is a **self-validating dataclass** per flow kind: building an `IngestionConfig` checks its own requirements immediately — a missing bucket or load target fails loudly, not halfway through building the DAG. Note what is **not** there: no output Asset. A flow does not get to name what it produces — the platform does that (more below). Note also the two distinct `target`s: the top-level one is `load_raw`'s own destination (the builder only appends the run's date to it); `sql_params` is a *separate*, unrelated dict with its own `target`/`source`, injected into the SQL tasks **verbatim and unvalidated**. If a flow gets `sql_params` wrong, that is the flow's responsibility; the config enforces only what it needs to build the DAG. flow.json itself is rendered as a **Jinja template** before being parsed, which is why `{{ env }}` resolves above — there is no per-environment pipeline wired behind it yet, so it always resolves to `"dev"`.

```python
@dataclass
class IngestionConfig(DagConfig):          # DagConfig holds name, schedule, input_assets...
    bucket: str = ""                       # source GCS bucket
    glob: str = ""                         # a glob — GCS/BigQuery match it natively
    file_format: str = "CSV"
    target: dict = field(default_factory=dict)      # load_raw's own destination
    sql_params: dict = field(default_factory=dict)  # injected as-is into the SQL tasks
    enable_check: bool = False
    transform_sql: str | None = None       # read once from the flow's transform.sql
    check_sql: str | None = None           # read once from check.sql (when enabled)

    def __post_init__(self):
        super().__post_init__()            # validates the common fields first (name is required)
        missing = [k for k in ("bucket", "glob") if not getattr(self, k)]
        if missing:
            raise ValueError(f"an ingestion flow needs {', '.join(missing)}")
        if not all(self.target.get(f) for f in ("project", "dataset", "table")):
            raise ValueError("'target' needs 'project', 'dataset' and 'table'")
        # sql_params itself is not validated — it's injected into the SQL as-is.
        if not self.transform_sql:
            raise ValueError("transform.sql is required")
        if self.enable_check and not self.check_sql:
            raise ValueError("enable_check is set but the flow's check.sql is missing")
```

## A parent builder, then one class per flow kind

```python
class DagBuilder:                                    # the parent
    @property
    def output_asset(self):
        return Asset(name=self.config.name)          # one per DAG, named after the flow

    @property
    def input_assets(self):
        return [Asset(name=a) for a in self.config.input_assets]  # optional, upstream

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
                self.set_dependencies(tasks)               # the parent wires the edges
        return self._dag

    def _build_task(self, task_id):
        if task_id == "start":
            # The flow's (optional) input Assets ride on `start` as inlets.
            return EmptyOperator(task_id="start", inlets=self.input_assets)
        if task_id == "end":
            # The one output Asset rides on `end` as an outlet — see below.
            return EmptyOperator(task_id="end", outlets=[self.output_asset])
        return self.make_task(task_id)
```

The **parent class, `DagBuilder`**, owns everything identical across flow kinds: the DAG (instantiated once), data-aware scheduling, the `start`/`end` tasks, the single output Asset, and — crucially — the actual chaining (`set_dependencies` applies the edges, including those to `start` and `end`).

A **kind subclass, `IngestionBuilder`**, declares its tasks and edges as data, which makes both **conditional on the config**:

```python
class IngestionBuilder(DagBuilder):
    @property
    def task_ids(self):
        ids = ["load_raw", "transform"]
        if self.config.enable_check:
            ids.append("check")          # an extra task, only when configured
        return ids

    def make_task(self, task_id):
        ...  # dispatch to make_load_raw_task / make_transform_task / make_check_task

    def get_dependencies(self):              # only edges between its own tasks
        deps = [("load_raw", "transform")]
        if self.config.enable_check:
            deps.append(("transform", "check"))
        return deps
```

The subclass never names `start` or `end`. The parent wires the kind's internal edges, then **auto-connects** `start` to the entry task(s) (those with no internal upstream) and the exit task(s) (those with no internal downstream) to `end` — so that boilerplate is written once, not in every kind.

**Each flow kind implements exactly three methods** — nothing more:

- a **`task_ids`** property — the tasks it contributes (which can depend on the config);
- **`make_task(task_id)`** — returns the single operator for one task id;
- **`get_dependencies()`** — the `(upstream, downstream)` edges **between its own tasks** (never `start`/`end`).

…plus its own **config dataclass**. Everything else lives in the parent: the DAG, the `start`/`end` tasks, the output Asset, and `set_dependencies()`. `self.make_task(...)` resolves to the subclass's method (standard polymorphism), so a new kind is a small, focused class — not another full DAG.

And `build()` takes no argument: it always reads `get_parsing_context().task_id`. On the scheduler it is `None` → the whole DAG. On the worker, Composer parses the file once per task and sets `task_id` → only that task is built, which keeps parsing inexpensive.

## Exactly one output Asset — and the platform names it

A flow does not declare what it produces. **Every DAG emits exactly one output Asset, named after the flow's `name`, and the parent places it on the `end` task.** This is a deliberate constraint: one flow = one product, identified consistently, with no way to forget it, misname it, or emit two.

There is a subtle detail in the code above. `end` is an `EmptyOperator`, and Airflow's scheduler normally *fast-tracks* empty operators straight to success without running them — which would skip the Asset event. That shortcut applies only to an empty operator with **no outlets**. Give `end` an outlet and it runs for real and emits. The single output Asset therefore lands exactly once, at the very end, only after everything upstream (including the quality check) has succeeded.

## Chaining flows with Airflow Assets

That output Asset is what connects flows — no separate message bus, just **Airflow's own Assets** (the data-aware scheduling that matured in Airflow 3):

- **Input Assets** (optional, and the only Assets a flow configures) drive scheduling: a flow runs when its inputs are *refreshed*, not on a clock. The parent also declares them as `inlets` on the `start` task — so the DAG's lineage shows, symmetrically, the Assets it consumes on `start` and the one it produces on `end`.
- **The output Asset** is emitted by `end`: completing the flow updates it, which **automatically triggers any downstream flow** scheduled on it.

So `customers_daily_ingest` produces the Asset `customers_daily_ingest`, and any downstream flow that lists it as an input Asset simply starts on its own, once the data is loaded and validated. No cron to guess at, no glue code.

## One operator per task — and the SQL lives in the repo

Each task is a single, managed **provider operator**: `load_raw` loads the globbed files into a **date-sharded** raw table with `GCSToBigQueryOperator`, `transform` runs the flow's `transform.sql` as an `INSERT INTO` the target with `BigQueryInsertJobOperator`, and `check` (optional) asserts the result with `BigQueryCheckOperator`. No custom container, no additional service to deploy and monitor — one task, one operator.

The SQL is **not** hard-coded in the builder. It lives in the flow's own **`transform.sql`** (and **`check.sql`** when the check is enabled), next to its `flow.json`, and the config *requires `transform.sql` to exist*. Teams own their logic as plain SQL in their repo.

Each flow is a **folder** — its `flow.json`, its `transform.sql` (and `check.sql`) and the DAG file all travel together — so on Composer they land in `dags/<flow>/` and the paths always resolve. The SQL is **read once**, when the config is built, and kept in memory; the builder itself opens no file, so task construction (including the single-task parse a worker performs) does no repeated I/O.

```
[input Assets] ⇢ start → load_raw → transform → [check] → end ⇢ one output Asset (= flow name)
                 └ inlets (optional)                             └ outlet on end

load_raw lands in a date-sharded raw table; transform runs transform.sql (INSERT INTO target)
[check] appears only when enable_check is set, and reads the flow's check.sql
```

## Resource policy, declared once per flow

Nothing above specifies *how much* of the environment a flow may use. That lives in a `resources` block in the same config — and the parent applies it to the whole DAG, so no task repeats it:

```json
"resources": {
  "pool": "heavy_pool",
  "priority_weight": 10,
  "weight_rule": "absolute",
  "max_active_runs": 1
}
```

`pool`, `priority_weight`, `weight_rule` and `queue` ride on the DAG's `default_args`, so every task — bookends included — inherits them; `max_active_tasks` and `max_active_runs` cap the DAG itself. Anything a flow omits keeps Airflow's default. Confining a demanding flow to a small pool is a four-line block, not a per-task change. (The *rationale* behind these controls — pools, priorities, offloading — is covered separately: [One greedy DAG shouldn't starve the rest](https://mithy45.github.io/qguyot-personal-site/blog/airflow-resource-management/).)

## Running it on Cloud Composer

Two folders, one rule each:

- The **shared library** goes to the environment's **`plugins/`** folder — Composer puts `plugins/` on the Python path, so `from dagbuilders import ...` works directly.
- Each **flow is a folder** (its DAG file + `flow.json` + `transform.sql`, plus `check.sql` when the check is enabled) and goes to **`dags/`** as `dags/<flow>/` — the files travel together, so the config can read its SQL at parse time.

On **GCP Composer**, both are synced through the environment's **GCS bucket** (`gs://<composer-bucket>/plugins/` and `gs://<composer-bucket>/dags/`), typically by CI/CD. **Locally**, the `composer-dev` CLI provides the same `plugins/` and `dags/` folders. Same layout, same code.

Two Airflow behaviours can fail silently — I encountered both while testing this on a local Composer (Airflow 3):

- **Use absolute imports inside the library.** Composer imports each file in `plugins/` on its own, not as part of a package, so a relative import (`from ..builder import ...`) raises *attempted relative import with no known parent package*. Import by the package name instead — `from dagbuilders.builder import ...` — which resolves through the path however the file is loaded.
- **Include the word "airflow" in every DAG file.** Airflow's `safe_mode` only parses a file in `dags/` if it contains both `"airflow"` and `"dag"`. A file that merely imports the library and calls `.build()` may contain neither — and Airflow skips it with **no error and no DAG**. A one-line comment (`# Airflow DAG`) is enough.

Everything above was **verified on a real Airflow 3 environment** — the whole-DAG build (`load_raw → transform → [check]`), the single output Asset on `end`, the SQL read once into memory, and the single-task worker parse.

## The code

Two small public repos, written from scratch to illustrate the approach:

- **[qguyot-airflow-dag-builders](https://github.com/mithy45/qguyot-airflow-dag-builders)** — the library: `DagBuilder`, `IngestionBuilder`, the self-validating config and tests.
- **[qguyot-orders-ingestion](https://github.com/mithy45/qguyot-orders-ingestion)** — an example ingestion flow: a `flow.json` (exercising the extra DAG parameters — `max_active_tasks`, `resources`, `input_assets`…), its `transform.sql` and `check.sql`, **no Python** — the DAG is generated from the config by the platform's CI/CD.

---
title: "Industrializing Airflow: generate your DAGs from a config, don't hand-write them"
summary: "Writing an Airflow DAG by hand for every data flow doesn't scale. A mother DagBuilder + an IngestionBuilder turn a short, validated config into a full DAG — load raw into a date-sharded table, transform into the target, one guaranteed output Asset named after the flow, and the SQL kept in the flow's own transform.sql / check.sql."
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

The config is a **self-validating dataclass** per flow kind: build an `IngestionConfig` and it checks its own requirements on the spot — a missing bucket or load target fails loudly, not halfway through building the DAG. Notice what's **not** there: no output Asset. A flow doesn't get to name what it produces — the platform does that (more below). Notice also two different `target`s: the top-level one is `load_raw`'s own destination (the builder only appends the run's date to it); `sql_params` is a *separate*, unrelated dict with its own `target`/`source` — injected into the SQL tasks **verbatim, unvalidated**. If a flow gets `sql_params` wrong, that's the flow's problem; the config only enforces what it needs to build the DAG. flow.json itself is rendered as a **Jinja template** before being parsed, which is why `{{ env }}` works above — there's no real per-environment pipeline wired to it yet, so it always resolves to `"dev"`.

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

## A mother builder, then one class per flow kind

```python
class DagBuilder:                                    # the mother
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
                self.set_dependencies(tasks)               # the mother wires the edges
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

The **mother class, `DagBuilder`**, owns everything identical across flow kinds: the DAG (instantiated once), data-aware scheduling, the `start`/`end` tasks, the single output Asset, and — crucially — the actual chaining (`set_dependencies` applies the edges, including those to `start` and `end`).

A **kind subclass, `IngestionBuilder`**, declares its tasks and edges as data, letting both be **conditional on the config**:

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

The subclass never names `start` or `end`. The mother wires the kind's internal edges, then **auto-connects** `start` to the entry task(s) (no internal upstream) and the exit task(s) (no internal downstream) to `end` — so that boilerplate is written once, not in every kind.

**Each flow kind implements exactly three methods** — nothing more:

- a **`task_ids`** property — the tasks it contributes (can depend on the config);
- **`make_task(task_id)`** — returns the single operator for one task id;
- **`get_dependencies()`** — the `(upstream, downstream)` edges **between its own tasks** (never `start`/`end`).

…plus its own **config dataclass**. Everything else lives in the mother: the DAG, the `start`/`end` tasks, the output Asset, and `set_dependencies()`. `self.make_task(...)` resolves to the subclass's method (plain polymorphism), so a new kind is a small, focused class — not another full DAG.

And `build()` takes no argument: it always reads `get_parsing_context().task_id`. On the scheduler it's `None` → the whole DAG. On the worker, Composer parses the file once per task and sets `task_id` → only that task is built, which keeps parsing cheap.

## Exactly one output Asset — and the platform names it

A flow doesn't declare what it produces. **Every DAG emits exactly one output Asset, named after the flow's `name`, and the mother puts it on the `end` task.** That's a deliberate constraint: one flow = one product, identified consistently, with no way to forget it, misname it, or emit two.

There's a subtle trick in the code above. `end` is an `EmptyOperator` — and Airflow's scheduler normally *fast-tracks* empty operators straight to success without running them, which would skip the Asset event. But that shortcut only applies to an empty operator with **no outlets**. Give `end` an outlet and it runs for real and emits. So the single output Asset lands precisely once, at the very end, only after everything upstream (including the quality check) has succeeded.

## Chaining flows with Airflow Assets

That output Asset is what connects flows — no separate message bus, just **Airflow's own Assets** (the data-aware scheduling that matured in Airflow 3):

- **Input Assets** (optional, and the only Assets a flow configures) drive scheduling: a flow runs when its inputs are *refreshed*, not on a clock. The mother also declares them as `inlets` on the `start` task — so the DAG's lineage shows, symmetrically, the Assets it consumes on `start` and the one it produces on `end`.
- **The output Asset** is emitted by `end`: finishing the flow updates it, which **automatically triggers any downstream flow** scheduled on it.

So `customers_daily_ingest` produces the Asset `customers_daily_ingest`, and any downstream flow that lists it as an input Asset just... starts, on its own, once the data is in and validated. No cron guessing, no glue.

## One operator per task — and the SQL lives in the repo

Each task is a single, managed **provider operator**: `load_raw` loads the globbed files into a **date-sharded** raw table with `GCSToBigQueryOperator`, `transform` runs the flow's `transform.sql` as an `INSERT INTO` the target with `BigQueryInsertJobOperator`, and `check` (optional) asserts the result with `BigQueryCheckOperator`. No custom container, no extra service to deploy and monitor — one task, one operator.

The SQL is **not** hard-coded in the builder. It lives in the flow's own **`transform.sql`** (and **`check.sql`** when the check is on), next to its `flow.json`, and the config *requires `transform.sql` to exist*. Teams own their logic as plain SQL in their repo.

Each flow is a **folder** — its `flow.json`, its `transform.sql` (and `check.sql`) and the DAG file all travel together — so on Composer they land in `dags/<flow>/` and the paths always resolve. The SQL is **read once**, when the config is built, and kept in memory; the builder itself opens no file, so task construction (including the single-task parse a worker does) does no repeated I/O.

```
input Assets
    │
    ▼
  start
    │
    ▼
 load_raw
    │
    ▼
 transform
    │
    ▼
  [check]
    │
    ▼
   end
    │
    ▼
output Asset
```

- **input Assets** *(optional)* — upstream Assets the flow consumes; they ride on `start` as `inlets` and drive data-aware scheduling.
- **load_raw** — loads the globbed files into a date-sharded raw table.
- **transform** — runs the flow's `transform.sql` (an `INSERT INTO` the target).
- **[check]** — appears only when `enable_check` is set; runs the flow's `check.sql`.
- **output Asset** — the single Asset, named after the flow, emitted by `end` as an `outlet`.

## Resource policy, declared once per flow

Nothing above says *how much* of the environment a flow may use. That lives in a `resources` block in the same config — and the mother applies it to the whole DAG, so no task repeats it:

```json
"resources": {
  "pool": "heavy_pool",
  "priority_weight": 10,
  "weight_rule": "absolute",
  "max_active_runs": 1
}
```

`pool`, `priority_weight`, `weight_rule` and `queue` ride on the DAG's `default_args`, so every task — bookends included — inherits them; `max_active_tasks` and `max_active_runs` cap the DAG itself. Anything a flow leaves out keeps Airflow's default. Boxing a greedy flow into a small pool is a four-line block, not a per-task edit. (The *why* behind these knobs — pools, priorities, offloading — is its own write-up: [One greedy DAG shouldn't starve the rest](https://mithy45.github.io/qguyot-personal-site/blog/airflow-resource-management/).)

## Running it on Cloud Composer

Two folders, one rule each:

- The **shared library** goes to the environment's **`plugins/`** folder — Composer puts `plugins/` on the Python path, so `from dagbuilders import ...` just works.
- Each **flow is a folder** (its DAG file + `flow.json` + `transform.sql`, plus `check.sql` when the check is on) and goes to **`dags/`** as `dags/<flow>/` — the files travel together, so the config can read its SQL at parse time.

On **GCP Composer**, both are synced through the environment's **GCS bucket** (`gs://<composer-bucket>/plugins/` and `gs://<composer-bucket>/dags/`), typically by CI/CD. **Locally**, the `composer-dev` CLI gives you the same `plugins/` and `dags/` folders to drop them in. Same layout, same code.

Two Airflow quirks will bite you silently — I hit both while testing this on a local Composer (Airflow 3):

- **Use absolute imports inside the library.** Composer imports each file in `plugins/` on its own, not as part of a package, so a relative import (`from ..builder import ...`) raises *attempted relative import with no known parent package*. Import by the package name instead — `from dagbuilders.builder import ...` — it resolves through the path however the file is loaded.
- **Put the word "airflow" in every DAG file.** Airflow's `safe_mode` only parses a file in `dags/` if it contains both `"airflow"` and `"dag"`. A file that merely imports your library and calls `.build()` can contain neither — and Airflow skips it with **no error and no DAG**. A one-line comment (`# Airflow DAG`) is enough.

Everything above was **verified on a real Airflow 3 environment** — the whole-DAG build (`load_raw → transform → [check]`), the single output Asset on `end`, the SQL read once into memory, and the single-task worker parse.

## The code

Two small public repos, written from scratch to illustrate the approach:

- **[qguyot-airflow-dag-builders](https://github.com/mithy45/qguyot-airflow-dag-builders)** — the library: `DagBuilder`, `IngestionBuilder`, the self-validating config and tests.
- **[qguyot-orders-ingestion](https://github.com/mithy45/qguyot-orders-ingestion)** — an example ingestion flow: a `flow.json` (exercising the extra DAG parameters — `max_active_tasks`, `resources`, `input_assets`…), its `transform.sql` and `check.sql`, **no Python** — the DAG is generated from the config by the platform's CI/CD.

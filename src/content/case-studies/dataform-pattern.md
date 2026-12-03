---
title: "A self-service Dataform pattern for a retail data platform"
summary: "I designed, architected and built a pattern that lets product teams ship a production data pipeline by writing a single config file — instead of hand-coding an Airflow DAG each time."
urlKey: "dataform-pattern"
client: "Sephora (via Devoteam)"
role: "Data Architect & Data Engineer"
period: "2025 — 2026"
date: 2026-07-01
lang: "en"
tags: ["GCP", "Airflow", "Dataform", "BigQuery", "Cloud Run", "Platform engineering"]
---

## Context

On a large retail data platform running on Google Cloud, dozens of data flows transform raw data into business-ready tables in BigQuery. Historically, shipping a new flow meant **hand-coding an Airflow DAG** every time: the scheduling, the upstream/downstream dependencies, the monitoring, the recovery logic, the metadata bookkeeping. Every team re-implemented the same plumbing slightly differently, and a small mistake in any of it could silently break a pipeline in production.

The goal was to let product teams **own their transformations** without owning the orchestration complexity.

## The idea

One pattern, consumed as self-service: a team describes its flow in a **single configuration file, in its own repository**. From that config, the platform generates the **entire production DAG** automatically — scheduling, event-driven dependencies, the Dataform run, monitoring and error handling included.

> One repository = one flow = one use of the pattern.

A team never writes orchestration code. It writes *what* its flow needs; the pattern provides the *how*, identically for everyone.

## Architecture

I designed and built the pattern end to end. The core is a **config-driven DAG factory**: a builder class that reads the flow's config and assembles a standardized DAG.

```
   wait for input events (inlets)
            │
     read & fetch metadata
            │
       compute run config
            │
   run Dataform  (Cloud Run Job)
            │
   ┌────────┴─────────┐
 notify outlets   publish asset
   └────────┬─────────┘
        end of flow
            │
   ┌────────┴─────────┐
 record OK          record KO
```

The pieces behind it:

- **Event-driven dependencies.** A flow declares its *inlets* (the upstream data it needs) and *outlets* (what it produces). Instead of fragile time-based coupling, flows wait for and emit **events via Pub/Sub** — so a downstream flow starts when its inputs are actually ready, and announces completion to whoever depends on it.
- **A containerized Dataform launcher.** Dataform itself runs inside a **Docker image** (Google Cloud SDK + Node.js + the Dataform CLI) executed as a **Cloud Run Job**. I built and published that image so every flow runs its transformations in the exact same, reproducible environment.
- **Metadata & assets.** Each run is tracked (start, outcome, correlation) and publishes asset/lineage notifications, so the platform always knows what ran and what it produced.
- **Operational controls.** Recovery mode (re-run a past window), full-refresh, and a priority weight derived from each flow's business impact and urgency — all driven by the same config.

## Developer experience

What a team writes is a short, declarative config:

```yaml
name: orders_daily_enrichment
schedule: "0 6 * * *"
timezone: Europe/Paris
scope: sales

inlets:
  - event: raw_orders_ready
    tables: [raw.orders]

outlets:
  - tables: [mart.orders_enriched]
```

What it gets is a full, production-grade DAG — waiting on `raw_orders_ready`, running the Dataform transformation, notifying downstream consumers, recording metadata, with success and failure branches — without writing a single line of orchestration code.

Under the hood, the factory turns that config into tasks and wires them together:

```python
class DataformDagBuilder:
    def __init__(self, **config):
        self.config = config
        self.validate()               # fail early on a bad config

    def build(self):
        tasks = []
        if self.config.get("inlets"):
            tasks.append(self.wait_for_inlets())
        tasks += [
            self.read_metadata(),
            self.compute_run_config(),
            self.run_dataform(),        # Cloud Run Job
            self.notify_outlets(),
            self.record_outcome(),
        ]
        return chain(tasks)
```

*(Illustrative — rewritten from scratch, not the production code.)*

## Industrialization & CI/CD

A pattern is only useful if it reaches every repo reliably. Each flow repository ships with a **standardized CI/CD** — build, publish the artifact, deploy the generated DAGs across environments (dev → integration → production). I wrote the Python for the pattern, the **Bash for the CI/CD**, and the tests. A central mechanism rolls the pattern and its pipeline out across the **whole fleet of flow repositories**, so an improvement to the pattern propagates everywhere instead of being copied by hand.

## Safety: golden tests and a careful migration

Because one builder generates many DAGs, a subtle change could silently alter dozens of pipelines. To prevent that, every pattern serializes its **fully-built DAG to JSON** and diffs it against a **committed reference** (a golden snapshot). A change that flips a trigger rule, drops a dependency or swaps an operator shows up as a diff in review — not as a surprise in production.

I also **migrated existing legacy flows** from their old repositories to the new pattern, preserving behavior: same outputs, new foundation.

## Outcome

Shipping a new data flow went from *writing and reviewing an Airflow DAG* to *writing a config file*. Standardization is guaranteed by construction, orchestration bugs stop being re-invented per team, and improvements land fleet-wide. I designed, architected and developed the whole thing solo — the Python library, the Dataform launcher image, the CI/CD, and the test suite.

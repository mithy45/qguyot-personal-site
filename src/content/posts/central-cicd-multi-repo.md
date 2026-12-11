---
title: "One central CI/CD for a fleet of repos — so developers only write the use case"
summary: "In a multi-repo data platform, every repo copying its own CI/CD is a slow failure: drift, divergence, pipelines no one dares touch. The fix is a single central CI/CD repo that owns the real pipeline code, and repos that inherit the right pipeline automatically from their type. A developer on an ingestion repo then writes one thing: their use case."
date: 2026-12-08
lang: "en"
tag: "Platform engineering"
tech: ["CI/CD", "GitHub Actions", "Cloud Composer"]
translationKey: "central-cicd"
---

A data platform rarely lives in a single repository. Each flow, each ingestion, each service has its own — it is cleaner, it scopes ownership, and it keeps the blast radius small. The cost appears later: **every repo also carries its own CI/CD**, copy-pasted from a neighbour, each drifting a little further from the others. A fix to the deploy step has to land in forty places, and the oldest pipelines become the ones no one wants to touch. The per-repo isolation you wanted has turned your pipeline into forty slightly different pipelines.

The answer is not "be more disciplined about copying". It is to **stop copying** — a single central CI/CD repo owns the real pipeline code, and every other repo inherits the right pipeline automatically, from its type.

## A central repo that owns the real CI/CD

One repository — call it `data-cicd` — holds the actual pipeline logic: the test steps, the build, the deploy-to-Composer, the environment promotion. Not a wiki that describes it; the executable code. Everything else references it.

With GitHub Actions this is a **reusable workflow**; GitLab has `include:`, Cloud Build has shared config — the shape is the same. The central repo exposes one pipeline per *repo type*:

```yaml
# data-cicd/.github/workflows/ingestion.yml  — the real pipeline, owned centrally
on:
  workflow_call: {}         # callable by any repo of the "ingestion" type

jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install -r requirements.txt
      - run: python -m unittest discover        # unit tests
      - run: python ci/validate_flow.py         # flow.json is valid AND the DAG parses
  cd:
    needs: ci
    strategy:
      matrix:
        env: [dev, staging, prod]               # staged promotion
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: ./cd/deploy_to_composer.sh "${{ matrix.env }}"   # sync the flow to the env
```

## Each repo gets its pipeline from its type

A repo's **type is encoded in its name** — a prefix or suffix keyword. Every ingestion repo is `*-ingestion` (`customers-ingestion`, `orders-ingestion`, …). That one convention is enough to route it to the correct central pipeline.

A leaf repo then carries no pipeline logic — only a single line pointing at the central pipeline for its type:

```yaml
# customers-ingestion/.github/workflows/pipeline.yml  — the whole CI/CD of this repo
name: pipeline
on: [push]
jobs:
  run:
    uses: my-org/data-cicd/.github/workflows/ingestion.yml@v1   # type = ingestion
    secrets: inherit
```

How does it get there *automatically*? Two clean options: a **repo template** per type (creating a `*-ingestion` repo from the template drops that one file in), or a small **bootstrap** that, on repo creation, reads the name suffix and writes the matching `uses:`. Either way, the developer never writes CI/CD — the type decides it, and bumping `@v1` → `@v2` in the central repo rolls out to the whole fleet at once.

## CI: tests and build, so a broken flow never ships

The CI side is identical for every ingestion repo because the central pipeline owns it: **run the unit tests** and — the step that catches the most — **validate the flow**. The validation is not re-implemented in the CI/CD repo: the pipeline reads the flow and **sends its raw config text to the repo that owns the builder**, which **renders the `flow.json` template first** — resolving `{{ env }}` to `dev` — and then validates the *rendered* object. So CI validates exactly the config Composer will build, not the raw template, and it returns any errors. The rules (required fields, a supported file format, the SQL files present) live in exactly one place, and a broken flow fails CI — not the Composer UI three days later.

## CD: deploy the DAG to Cloud Composer, one environment at a time

The CD side ships the flow to the environment's Cloud Composer bucket — the flow's folder to `dags/<flow>/`, with the shared library kept in `plugins/` centrally — then promotes `dev → staging → prod`, each stage gated by tests:

```bash
# cd/deploy_to_composer.sh — owned by data-cicd, identical for every ingestion repo
gcloud storage rsync -r ./flow "gs://composer-$1-bucket/dags/${FLOW_NAME}/"
```

The leaf repo contributes only its flow folder; where it lands, how it is promoted, and how it is rolled back are the platform's concern, written once.

## What the developer actually writes

This is the point of the whole approach. On an ingestion repo, the developer never touches CI, CD, orchestration or deployment. They describe **their use case**, and nothing else — a short config plus one SQL file.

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
    }
  }
}
```

The contract for an ingestion repo is exactly:

1. **Where to read** — a `bucket` and a pattern. Use a **glob** (`*` wildcards), not a regex: Cloud Storage and BigQuery match a wildcard in the source URI *natively*, so the listing and the load happen on Google's side. A regex would force you to list a prefix and filter every object in code — slower, and more to maintain. Reach for a regex only when a wildcard genuinely cannot express the match.
2. **What the files are** — the `file_format` (JSONL, CSV, Avro…), in the config, so the load is typed correctly.
3. **Land it raw, date-sharded** — the matched files are loaded as-is into `target`, the load task's own destination; the platform only appends the run's date to it. There is no automatic derivation beyond that: the flow names `target` itself.
4. **Transform into the target** — one `INSERT INTO` that reads the raw shard(s) and writes the modelled table, transformations included. Neither side of that query is hard-coded: the whole `sql_params` dict (its own `target` and `source`, distinct from the load task's `target` above) is injected into the SQL verbatim, exactly as the flow wrote it — the platform does not validate or reshape it:

```sql
-- transform.sql — the only real logic the developer owns
INSERT INTO `{{ params.target.project }}.{{ params.target.dataset }}.{{ params.target.table }}` (id, email, country, ingested_date)
SELECT
  id,
  LOWER(email)                          AS email,
  UPPER(country_code)                   AS country,
  PARSE_DATE('%Y%m%d', _TABLE_SUFFIX)   AS ingested_date
FROM `{{ params.source.project }}.{{ params.source.dataset }}.{{ params.source.table }}`
WHERE _TABLE_SUFFIX = @run_date         -- just today's shard
```

flow.json itself is a Jinja template — `{{ env }}` can be used anywhere in it, as above. There is no per-environment pipeline behind it yet; it always resolves to `"dev"`.

That is the whole job: a glob, a format, a target, and a transform query. The DAG that orchestrates *load → transform*, the tests, the build, the Composer deployment and the promotion are all provided — generated from the type, run by the central CI/CD.

## Where the DAG comes from

The leaf repo contains no Python at all — so where does the DAG come from? **The CD generates it.** The platform owns one generic DAG template per type; at deploy time the pipeline drops it into the flow folder as `<flow name>_ingestion.py` (the DAG name suffixed by the pattern) and ships it to `dags/<flow>/`. That template is identical for every ingestion flow: at parse time it reads *its own folder's* `flow.json` and `transform.sql` and wires `load_raw → transform` — load the globbed files into a date-sharded raw table, then run the flow's `INSERT INTO` the target. The developer never writes or sees it; the type decides the DAG exactly as it decides the pipeline. (How a config *becomes* a DAG is a separate topic: see [industrializing Airflow with config-driven builders](https://mithy45.github.io/qguyot-personal-site/blog/industrializing-airflow-dag-builders/).)

## Why it pays off

- **The developer concentrates on the use case.** Their mental model is "which files, which format, which transform" — not YAML, not `gcloud`, not Composer buckets.
- **One fix, everywhere.** A change to the deploy step, a new test gate, a security bump — it lands in `data-cicd` and the whole fleet inherits it on the next run.
- **Standardization by construction.** Every ingestion repo tests, builds and deploys *identically*, because they all run the same central pipeline. There is no "the old repos do it differently" — there is one way, and it is the type's way.

A central CI/CD plus a naming convention turns "forty slightly different pipelines" back into one. The repos stay small and independent; the pipeline stays single and owned.

## The code

Two small public repos, written from scratch to illustrate the approach:

- **[qguyot-data-cicd](https://github.com/mithy45/qguyot-data-cicd)** — the central CI/CD: the reusable ingestion pipeline, with each type's scripts under `types/<type>/{ci,cd}` so nothing is mixed.
- **[qguyot-customers-ingestion](https://github.com/mithy45/qguyot-customers-ingestion)** — an ingestion leaf repo: only a `flow.json` and a `transform.sql`, its whole CI/CD inherited from the central repo through the `*-ingestion` convention.

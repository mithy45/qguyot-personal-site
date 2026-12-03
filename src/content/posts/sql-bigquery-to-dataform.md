---
title: "From SQL in BigQuery to Dataform: why migrate your transformations"
summary: "Running SQL directly in BigQuery works — until it doesn't. A look at why moving your transformations to Dataform pays off."
date: 2026-12-03
lang: "en"
tag: "Data Engineering"
---

> First article — draft to review, edit or replace with whatever you want to publish.

Many data teams start the same way: SQL queries run directly in BigQuery, scheduled by hand or through scripts. It's quick to set up and serves well for a long time. Then the number of tables grows, the dependencies between them become implicit, and nobody knows anymore in which order everything should run or what breaks when a field changes.

## What Dataform changes

Dataform turns those scattered queries into a **versioned project** where each table is a definition, and where dependencies between tables are declared (or inferred). You gain several concrete things:

- **An explicit dependency graph**: the execution order is no longer guessed, it's computed.
- **Code under Git**: code review, history, rollback — transformations become real software.
- **Data quality tests** in the same place as the transformations.
- **Environments** (dev / prod) without duplicating SQL by hand.

## What to anticipate

The migration isn't just a copy-paste of queries. The points that need attention:

1. **Rebuilding the dependency graph** — this is often where surprises hide, when one table feeds others without it being documented.
2. **Pinning behavior before migrating** — comparing outputs before/after to guarantee you changed nothing in the result, only in the way it's produced.
3. **Integrating Dataform into the existing orchestration** (Airflow / Cloud Composer) rather than making it a silo of its own.

## In short

Moving from raw SQL to Dataform isn't about adding complexity: it's about making **readable and maintainable** what already existed. You replace "it works, don't touch anything" with a base you can evolve without fear.

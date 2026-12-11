---
title: "From SQL in BigQuery to Dataform: why migrate your transformations"
summary: "Running SQL directly in BigQuery works — until the dependencies become implicit and changing a single field feels risky. Why moving your transformations to Dataform turns a collection of queries into software you can maintain and evolve."
date: 2026-12-03
lang: "en"
tag: "Data Engineering"
tech: ["BigQuery", "Dataform", "SQL"]
translationKey: "sql-dataform"
---

It usually begins the same way: a handful of SQL queries in BigQuery, scheduled by a script or a `bq query` in cron, and the first dashboard is live within days. The queries work, so they stay. One table becomes ten, then a hundred, each reading from the previous one. Eventually a column is renamed, several dashboards break, and the person who knew the execution order has moved on. The SQL still runs — it simply can no longer be changed safely.

That is the real limitation, and it is not a BigQuery problem: BigQuery executes the SQL perfectly. The issue is that a collection of scheduled queries was never treated as software — no dependency graph, no tests, no history, no reliable way to know what depends on what. Dataform supplies all four.

## What Dataform actually changes

Dataform turns those scattered queries into a **versioned project**. Each table becomes a definition that declares where its data comes from — so the execution order is no longer institutional knowledge that must be passed on, but something the tool computes.

```sql
-- definitions/customers.sqlx
config { type: "table", schema: "crm" }

SELECT
  id,
  LOWER(email)         AS email,
  UPPER(country_code)  AS country
FROM ${ref("customers_raw")}   -- the dependency is declared here; order is inferred
```

That single `ref()` is the core shift. From it you gain, concretely:

- **An explicit dependency graph.** The execution order is computed rather than remembered. Rename a source and Dataform identifies exactly what breaks downstream — before the run, not after a dashboard goes blank.
- **Transformations under version control.** Review, history, rollback. A change to a model becomes a pull request rather than an untracked edit to a query no one versioned.
- **Tests alongside the logic.** Assertions live next to the table they protect and fail the *run* instead of the dashboard.
- **Environments without duplication.** The same code compiles to dev or prod by swapping a schema — no SQL copied and hand-edited across dozens of files.

```sql
-- the assertion lives with the table it protects
config {
  type: "table",
  assertions: {
    nonNull: ["id", "email"],
    uniqueKey: ["id"]
  }
}
```

## What the migration actually involves

The common mistake is to treat it as a lift-and-shift. Moving the text of a query is the straightforward part; the real work lies in what was never documented.

1. **Reconstruct the real dependency graph.** This is where most surprises appear — the table that quietly feeds three others, the view no one documented. Expect to map your own pipeline as you go.
2. **Pin the behaviour before changing it.** Migrate a model, then compare the previous output with the new one, row by row. The objective is no change to the *result* and a complete change to how it is *produced*. If the figures move, a bug has been promoted to a feature.
3. **Keep it within the existing orchestration.** Dataform does not replace Airflow; it is a step within it. Trigger the Dataform run from the existing DAG so it remains part of a single pipeline rather than a second scheduler to operate.

## Not more complexity — more control

Moving from raw SQL to Dataform does not add tooling for its own sake. It makes **readable and governable** something that already ran — but ran on trust. "It works, don't touch it" is replaced by a codebase that can be changed deliberately, with the confidence that nothing broke. That is the point: not more elaborate SQL, but SQL that can finally be maintained and evolved.

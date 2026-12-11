---
title: "Un DAG gourmand ne doit pas affamer les autres — gérer les ressources dans Airflow 3"
summary: "Un seul DAG lourd — un gros backfill, un fan-out massif, des tâches qui durent des heures — peut monopoliser tout l'environnement et faire traîner tous les autres pipelines. Voici l'ensemble des leviers pour l'empêcher, du plus fin au plus radical : pools, priorités, limites de concurrence, queues, et la pratique qui les rend presque tous superflus."
date: 2026-12-06
lang: "fr"
tag: "Platform engineering"
tech: ["Airflow", "Cloud Composer"]
translationKey: "airflow-resources"
---

Tôt ou tard, un DAG devient celui qui perturbe tous les autres : un backfill nocturne, un fan-out sur dix mille fichiers, quelques tâches qui tournent une heure chacune. Il remplit tous les slots de worker, et les petits pipelines critiques se retrouvent en file derrière lui. Le scheduler n'est pas défaillant — il fait exactement ce qu'on lui a demandé, ce qui n'inclut rien de particulier en matière d'équité.

C'est le problème classique du **voisin bruyant** (noisy neighbor), et Airflow 3 fournit un ensemble de leviers précis pour le traiter. Ils sont présentés ici du plus fin au plus radical — avec la pratique qui rend l'essentiel superflu.

## Les pools : donner un budget à un DAG exigeant

Un **pool** est un ensemble borné de slots d'exécution. Un pool de *N* slots laisse s'exécuter au plus *N* de ses tâches en parallèle ; les autres attendent. Par défaut, chaque tâche atterrit dans `default_pool` (128 slots). Le remède pour un DAG gourmand consiste à placer ses tâches dans un **pool dédié à faible budget**, afin qu'il ne puisse jamais consommer plus que sa part.

On crée le pool une fois (via la CLI ou Composer) :

```bash
# CLI Airflow
airflow pools set heavy_pool 4 "Budget pour les tâches d'ingestion/backfill lourdes"

# Sur Cloud Composer
gcloud composer environments run my-env --location europe-west1 \
  pools set -- heavy_pool 4 "Budget pour les tâches d'ingestion/backfill lourdes"
```

On pointe ensuite les tâches lourdes dessus :

```python
from airflow.providers.standard.operators.python import PythonOperator

transform = PythonOperator(
    task_id="transform",
    python_callable=run_transform,
    pool="heavy_pool",      # plafonné aux 4 slots du pool, quoi qu'il arrive ailleurs
)
```

Au sein de ce budget, toutes les tâches ne se valent pas. Une tâche réellement coûteuse peut réclamer **plusieurs slots à la fois** avec `pool_slots`, pour qu'Airflow la compte à son juste poids :

```python
heavy_merge = PythonOperator(
    task_id="heavy_merge",
    python_callable=run_merge,
    pool="heavy_pool",
    pool_slots=4,           # cette tâche consomme tout le budget de 4 slots — elle tourne seule
)
```

Avec `pool_slots=4` sur un pool de quatre slots, `heavy_merge` s'exécute seule : rien d'autre dans ce pool ne démarre tant qu'elle n'est pas terminée — une manière propre de sérialiser une étape gourmande en mémoire sans affecter le reste de l'environnement.

## Les priorités : ordonner le travail quand les slots manquent

Quand plus de tâches sont exécutables qu'il n'y a de slots, `priority_weight` détermine l'ordre. On attribue un poids plus élevé à la voie critique pour qu'elle soit planifiée avant le reste :

```python
critical = PythonOperator(
    task_id="critical_kpi_refresh",
    python_callable=refresh_kpis,
    priority_weight=100,        # planifiée avant les tâches ordinaires en cas de contention
    weight_rule="absolute",     # ce nombre est pris tel quel (pas sommé avec l'aval)
)
```

`weight_rule="absolute"` utilise la valeur littéralement. Le défaut, `"downstream"`, additionne au contraire les poids de tout l'aval — utile pour prioriser des branches entières, mais facile à mal évaluer quand on ignore que cela se produit.

## Les limites de concurrence : des plafonds à chaque niveau

Les pools plafonnent une *catégorie* de tâches. Parfois, le plafond doit porter sur un seul *DAG* ou une seule *tâche*.

**Par DAG** — pour empêcher un DAG d'inonder le scheduler, et un backfill de lancer plusieurs jours à la fois :

```python
from airflow import DAG
import pendulum

with DAG(
    dag_id="heavy_backfill",
    start_date=pendulum.datetime(2024, 1, 1, tz="UTC"),
    schedule="@daily",
    catchup=False,
    max_active_tasks=8,     # au plus 8 tâches de ce DAG en parallèle
    max_active_runs=1,      # un run à la fois — pas 30 jours de backfill en parallèle
) as dag:
    ...
```

**Par tâche** — particulièrement pertinent pour le **dynamic task mapping**. `.expand()` peut produire des milliers de tâches parallèles ; `max_active_tis_per_dag` limite combien s'exécutent à la fois sans renoncer au fan-out :

```python
# Mappe sur une liste dynamique de fichiers, mais jamais plus de 5 à la fois.
load = PythonOperator.partial(
    task_id="load_file",
    python_callable=load_one_file,
    max_active_tis_per_dag=5,
).expand(op_args=discover_files())
```

## Les queues : envoyer le travail lourd sur des workers dédiés

Limiter les slots exécute toujours les tâches lourdes sur les *mêmes* workers que le reste. Avec l'exécuteur Celery ou Kubernetes, on peut les router vers des **workers dédiés** avec `queue` :

```python
export = PythonOperator(
    task_id="export",
    python_callable=run_export,
    queue="heavy",          # seuls les workers à l'écoute de "heavy" prennent cette tâche
)
```

Les tâches lourdes s'exécutent alors sur leurs propres machines, dimensionnées en conséquence, tandis que les DAGs légers continuent de tourner sur les workers par défaut. Lorsque deux charges ont des profils réellement différents, l'isolation la plus propre reste un **environnement Composer distinct**.

Sur **Composer 3**, ces leviers rencontrent l'environnement lui-même : le nombre et la taille des workers, l'autoscaling, et `[core] parallelism` (le plafond sur tout l'environnement). Les pools et les limites `max_active_*` opèrent *à l'intérieur* de ce plafond — il est inutile de budgéter 50 slots de pool si l'environnement n'en fournit que 12.

## La pratique décisive : Airflow orchestre, il ne calcule pas

Le levier qui rend l'essentiel de ce qui précède superflu : **un DAG n'est gourmand que lorsque le travail lourd s'exécute sur le worker Airflow lui-même** — ce qui ne devrait généralement pas être le cas. On délègue le calcul au moteur conçu pour cela — BigQuery, Dataflow, Dataproc, un job Cloud Run — et le worker se contente d'attendre le résultat.

Et cette attente ne devrait rien coûter. Un opérateur **deferrable** confie l'attente au triggerer et **libère son slot de worker** pendant que le job externe s'exécute :

```python
from airflow.providers.google.cloud.operators.bigquery import BigQueryInsertJobOperator

transform = BigQueryInsertJobOperator(
    task_id="transform",
    configuration={"query": {"query": "{{ sql }}", "useLegacySql": False}},
    deferrable=True,     # BigQuery fait le gros du travail ; le slot de worker est libéré pendant ce temps
)
```

Le même principe s'applique aux sensors : on utilise les variantes async pour qu'une tâche en attente n'immobilise pas un slot pendant des heures :

```python
from airflow.providers.standard.sensors.time_delta import TimeDeltaSensorAsync
```

Avec cela en place, le DAG gourmand cesse de l'être *sur Airflow lui-même* : ses tâches soumettent le travail, deferrent, et n'immobilisent rien. Le problème de contention que les pools allaient résoudre est fréquemment éliminé entièrement.

## Un ordre de décision

Lorsqu'un DAG étouffe les autres, parcourir cette liste et s'arrêter dès que le problème est résolu :

1. **Le travail lourd est-il sur le worker ?** Le déporter (BigQuery/Dataflow/Cloud Run) et rendre l'attente **deferrable**. À traiter en premier ; c'est généralement la vraie cause.
2. **Le plafonner** avec un **pool** dédié (et `pool_slots` pour les tâches réellement lourdes).
3. **Protéger la voie critique** avec `priority_weight`.
4. **Borner** le DAG (`max_active_runs`, `max_active_tasks`) et les tâches mappées (`max_active_tis_per_dag`).
5. **Isoler** avec une **queue** et des workers dédiés, ou un environnement distinct lorsque le profil est réellement différent.

J'ai intégré précisément ces leviers dans ma librairie de génération de DAGs Airflow pilotée par config : chaque flux déclare un bloc `resources` optionnel (pool, priorité, weight rule, limites de runs) et la classe mère l'applique à tout le DAG — plafonner un flux gourmand tient donc en quelques lignes de configuration, et non en une modification tâche par tâche. Voir [l'article sur le builder](https://mithy45.github.io/qguyot-personal-site/fr/blog/industrialiser-ses-dags-airflow/) et [le repo](https://github.com/mithy45/qguyot-airflow-dag-builders).

Les pools et les priorités permettent de partager un environnement équitablement. Le déport et le defer permettent, eux, de ne plus avoir à se le disputer.

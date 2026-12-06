---
title: "Un DAG gourmand ne doit pas affamer les autres — gérer les ressources dans Airflow 3"
summary: "Un seul DAG lourd — un gros backfill, un fan-out massif, des tâches qui durent des heures — peut monopoliser tout l'environnement et faire traîner tous les autres pipelines. Voici la boîte à outils pour l'empêcher, du réglage le plus fin au plus radical : pools, priorités, limites de concurrence, queues, et le réflexe senior qui les rend presque inutiles."
date: 2026-12-06
lang: "fr"
tag: "Platform engineering"
---

Tôt ou tard, un DAG devient l'enfant terrible. Un backfill nocturne, un fan-out sur dix mille fichiers, quelques tâches qui tournent une heure chacune. Il remplit tous les slots de worker, et soudain tes petits pipelines critiques sont coincés dans la file derrière lui. Le scheduler n'est pas cassé — il fait exactement ce que tu lui as dit, c'est-à-dire *rien de particulier*.

C'est le problème classique du **voisin bruyant** (noisy neighbor), et Airflow 3 te donne une boîte à outils précise pour ça. La voici, du réglage le plus fin au plus radical — et le réflexe qui rend l'essentiel superflu.

## Les Pools : donner un budget au DAG gourmand

Un **pool** est un ensemble borné de slots d'exécution. Les tâches affectées à un pool ne peuvent tourner qu'à `slots` en parallèle ; le reste attend. Par défaut, chaque tâche atterrit dans `default_pool` (128 slots). La solution pour un DAG gourmand : mettre *ses* tâches dans un **pool dédié à petit budget**, pour qu'il ne puisse jamais consommer plus que sa part.

On crée le pool une fois (CLI, ou via Composer) :

```bash
# CLI Airflow
airflow pools set heavy_pool 4 "Budget pour les tâches d'ingestion/backfill lourdes"

# Sur Cloud Composer
gcloud composer environments run my-env --location europe-west1 \
  pools set -- heavy_pool 4 "Budget pour les tâches d'ingestion/backfill lourdes"
```

Puis on pointe les tâches lourdes dessus :

```python
from airflow.providers.standard.operators.python import PythonOperator

transform = PythonOperator(
    task_id="transform",
    python_callable=run_transform,
    pool="heavy_pool",      # plafonné aux 4 slots du pool, quoi qu'il arrive ailleurs
)
```

Et même dans ce budget, toutes les tâches ne se valent pas. Une tâche vraiment coûteuse peut réclamer **plusieurs slots d'un coup** avec `pool_slots`, pour qu'Airflow la compte à son juste poids :

```python
heavy_merge = PythonOperator(
    task_id="heavy_merge",
    python_callable=run_merge,
    pool="heavy_pool",
    pool_slots=4,           # cette tâche mange tout le budget de 4 slots — elle tourne seule
)
```

Avec `pool_slots=4` sur un pool de 4 slots, `heavy_merge` tourne seule et rien d'autre dans ce pool ne démarre tant qu'elle n'a pas fini — une façon propre de sérialiser une étape gourmande en mémoire sans toucher au reste de l'environnement.

## Les priorités : qui passe en premier quand les slots manquent

Quand il y a plus de tâches exécutables que de slots, `priority_weight` décide de l'ordre. Donne à ta voie critique un poids plus élevé pour qu'elle double la file :

```python
critical = PythonOperator(
    task_id="critical_kpi_refresh",
    python_callable=refresh_kpis,
    priority_weight=100,        # planifiée avant les tâches ordinaires en cas de contention
    weight_rule="absolute",     # ce nombre est pris tel quel (pas sommé avec l'aval)
)
```

`weight_rule="absolute"` utilise littéralement le nombre que tu mets. Le défaut (`"downstream"`) additionne au contraire les poids de tout ce qui est en aval — pratique pour prioriser des branches entières, surprenant si tu ignores que ça se passe.

## Les limites de concurrence : des plafonds à chaque niveau

Les pools plafonnent une *catégorie* de tâches. Parfois tu veux plafonner un *DAG* ou une *seule tâche*.

**Par DAG** — empêcher un DAG d'inonder le scheduler, et empêcher les backfills de lancer plusieurs jours en même temps :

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

**Par tâche** — le point clé du **dynamic task mapping**. `.expand()` peut exploser en des milliers de tâches parallèles ; `max_active_tis_per_dag` bride combien tournent à la fois sans renoncer au fan-out :

```python
# Mappe sur une liste dynamique de fichiers, mais jamais plus de 5 à la fois.
load = PythonOperator.partial(
    task_id="load_file",
    python_callable=load_one_file,
    max_active_tis_per_dag=5,
).expand(op_args=discover_files())
```

## Les queues : envoyer le travail lourd sur ses propres workers

Limiter les slots fait quand même tourner les tâches lourdes sur les *mêmes* workers que tout le reste. Avec l'exécuteur Celery ou Kubernetes, tu peux les router vers des **workers dédiés** avec `queue` :

```python
export = PythonOperator(
    task_id="export",
    python_callable=run_export,
    queue="heavy",          # seuls les workers à l'écoute de "heavy" prennent cette tâche
)
```

Les tâches lourdes vivent alors sur leurs propres machines (dimensionnées pour elles), et les DAGs légers continuent de tourner sur les workers par défaut. Quand deux charges ont *vraiment* des profils différents, l'isolation la plus propre reste un **environnement Composer séparé**.

Sur **Composer 3**, ces réglages rencontrent l'environnement : le nombre et la taille des workers, l'autoscaling, et `[core] parallelism` (le plafond sur tout l'environnement). Les pools et les `max_active_*` vivent *à l'intérieur* de ce plafond — inutile de budgéter 50 slots de pool si l'environnement n'en a que 12.

## Le réflexe senior : Airflow orchestre, il ne calcule pas

Voici ce qui rend l'essentiel de ce qui précède superflu : **un DAG n'est « gourmand » que quand le travail lourd tourne sur le worker Airflow lui-même.** En général, il ne devrait pas. Déporte le compute vers le moteur fait pour ça — BigQuery, Dataflow, Dataproc, un job Cloud Run — et laisse le worker simplement *attendre*.

Et attendre devrait coûter zéro. Un opérateur **deferrable** délègue l'attente au triggerer et **libère son slot de worker** pendant que le job externe tourne :

```python
from airflow.providers.google.cloud.operators.bigquery import BigQueryInsertJobOperator

transform = BigQueryInsertJobOperator(
    task_id="transform",
    configuration={"query": {"query": "{{ sql }}", "useLegacySql": False}},
    deferrable=True,     # BigQuery fait le gros du travail ; le slot de worker est libéré pendant ce temps
)
```

Le même principe vaut pour les sensors — utilise les variantes async pour qu'une tâche en attente ne squatte pas un slot pendant des heures :

```python
from airflow.providers.standard.sensors.time_delta import TimeDeltaSensorAsync
```

Fais ça et le DAG « gourmand » cesse de l'être *sur Airflow* : ses tâches soumettent du travail, deferrent, et ne tiennent rien. Le problème de contention que tu allais régler avec des pools... disparaît souvent tout seul.

## Un ordre de décision

Quand un DAG étouffe les autres, descends cette liste — arrête-toi dès que c'est réglé :

1. **Le travail lourd est-il sur le worker ?** Déporte-le (BigQuery/Dataflow/Cloud Run) et rends l'attente **deferrable**. Corrige ça en premier ; c'est souvent la vraie cause.
2. **Plafonne-le** avec un **pool** dédié (et `pool_slots` pour les tâches vraiment lourdes).
3. **Protège la voie critique** avec `priority_weight`.
4. **Borne** le DAG (`max_active_runs`, `max_active_tasks`) et les tâches mappées (`max_active_tis_per_dag`).
5. **Isole** avec une **queue**/des workers dédiés, ou un environnement séparé quand le profil est vraiment différent.

J'ai câblé exactement ces réglages dans ma librairie de génération de DAGs Airflow pilotée par config : chaque flux déclare un bloc `resources` optionnel (pool, priorité, weight rule, limites de runs) et la classe mère l'applique à tout le DAG — donc plafonner un flux gourmand, c'est quelques lignes de config, pas une modif tâche par tâche. Voir [l'article sur le builder](https://mithy45.github.io/qguyot-personal-site/fr/blog/industrialiser-ses-dags-airflow/) et [le repo](https://github.com/mithy45/qguyot-airflow-dag-builders).

Les pools et les priorités, c'est comme ça qu'on *partage* un environnement équitablement. Le déport et le defer, c'est comme ça qu'on cesse d'avoir à se battre pour lui.

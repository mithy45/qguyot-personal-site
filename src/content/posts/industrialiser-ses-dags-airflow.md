---
title: "Industrialiser Airflow : générez vos DAGs depuis une config, ne les écrivez plus à la main"
summary: "Écrire un DAG Airflow à la main pour chaque flux ne passe pas à l'échelle. Une classe mère DagBuilder + un DataformBuilder transforment une config courte et validée en DAG complet — avec les Assets Airflow pour le chaînage et Dataform lancé directement dans la tâche."
date: 2026-12-03
lang: "fr"
tag: "Platform engineering"
---

Toutes les équipes data butent sur le même mur. Les premiers DAGs Airflow sont agréables à écrire. Au trentième, on copie-colle le même scheduling, le même câblage de dépendances, la même supervision — un peu différemment à chaque fois. Une petite erreur dans cette plomberie casse un pipeline en production en silence, et personne ne le voit tant qu'une table aval n'est pas périmée.

La solution n'est pas « écrire les DAGs plus soigneusement ». C'est d'**arrêter de les écrire à la main**.

## Une config, un flux, un DAG

Une équipe décrit *ce dont* son flux a besoin dans une config courte, et la plateforme génère le *comment* — tout le DAG — à l'identique pour tout le monde.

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

La config est une **dataclass auto-validante** par type de flux : on construit un `DataformConfig` et il vérifie ses propres exigences immédiatement — un projet ou un repository manquant échoue tout de suite, pas à mi-chemin de la construction du DAG.

## Une classe mère, puis une classe par type de flux

```python
class DagBuilder:
    def __init__(self, config):
        self.config = config
        self._dag = self._init_dag()                 # le DAG, instancié une seule fois

    def build(self):
        task_id = get_parsing_context().task_id      # défini sur le worker
        with self._dag:
            if task_id is not None:
                self._make(task_id)                  # minimaliste : seulement cette tâche
            else:
                start = EmptyOperator(task_id="start")
                end = EmptyOperator(task_id="end")
                self.wire(start, end)                # la sous-classe gère les dépendances
        return self._dag
```

La **classe mère `DagBuilder`** porte tout ce qui est identique entre types de flux : le DAG (instancié une seule fois), le scheduling orienté données, et les deux tâches obligatoires — un `start` et un `end` en `EmptyOperator`.

Une **classe fille `DataformBuilder`** implémente deux choses — `make_task(task_id)`, qui renvoie **un operator par tâche**, et `wire()`, qui **gère les dépendances** :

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

`self.make_task(...)` appelle la méthode de la sous-classe (polymorphisme) ; la mère ne fait que déclarer le contrat. Un nouveau type devient une petite classe ciblée — pas un nouveau DAG complet.

Et `build()` ne prend aucun argument : il lit toujours `get_parsing_context().task_id`. Sur le scheduler il vaut `None` → tout le DAG. Sur le worker, Composer parse le fichier une fois par tâche et renseigne `task_id` → seule cette tâche est construite, ce qui garde le parsing léger.

## Chaîner les flux avec les Assets Airflow

Au lieu d'un bus de messages séparé, on s'appuie sur les **Assets natifs d'Airflow** (le scheduling orienté données, mûri avec Airflow 3) :

- Les **Assets d'entrée** (optionnels) pilotent le scheduling : un flux démarre quand ses entrées sont *rafraîchies*, pas à l'horloge.
- Les **Assets de sortie** sont émis par la tâche de run : terminer le run les met à jour, ce qui **déclenche automatiquement tout flux aval** schedulé sur ces assets.

Ainsi `orders_daily_enrichment` produit `bq://sales/mart/orders_enriched`, et un flux `customers_segmentation` qui le liste en Asset d'entrée démarre tout seul, dès que la donnée est prête. Pas de cron à deviner, pas de glu.

## Lancer Dataform directement — sans détour par Cloud Run

Un schéma courant consiste à exécuter le CLI Dataform dans un conteneur sur Cloud Run, lancé par le DAG. Ça marche, mais c'est un service de plus à construire, déployer, superviser et faire échouer. L'**API managée Dataform** permet de compiler et d'invoquer un workspace **directement depuis une tâche** (`DataformCreateCompilationResultOperator` → `DataformCreateWorkflowInvocationOperator`). Une tâche = un operator, la tâche de run *est* le run Dataform, et c'est elle qui émet les Assets de sortie. Une pièce mobile en moins.

## Où le DAG est généré

Chaque repo de flux possède sa config et un petit fichier DAG — quatre lignes qui construisent le DAG. La **CI/CD le déploie sur le bucket GCS de Cloud Composer** ; Composer découvre le DAG et la librairie partagée (synchronisée sur le même environnement) transforme la config en DAG. Le repo de flux ne porte aucun code d'orchestration.

## Le code

Deux petits repos publics, écrits de zéro pour illustrer l'approche :

- **[qguyot-airflow-dag-builders](https://github.com/mithy45/qguyot-airflow-dag-builders)** — la librairie : `DagBuilder`, `DataformBuilder`, la config auto-validante, un demo exécutable et des tests.
- **[qguyot-airflow-flow-example](https://github.com/mithy45/qguyot-airflow-flow-example)** — un repo de flux exemple : un `flow.json`, un fichier DAG de quatre lignes, le reste généré par la librairie.

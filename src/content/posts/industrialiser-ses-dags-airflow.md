---
title: "Industrialiser Airflow : générez vos DAGs depuis une config, ne les écrivez plus à la main"
summary: "Écrire un DAG Airflow à la main pour chaque flux ne passe pas à l'échelle. Une classe mère + un builder Dataform transforment une simple config en DAG complet — avec les Assets Airflow pour le chaînage et Dataform lancé directement dans la tâche."
date: 2026-12-03
lang: "fr"
tag: "Platform engineering"
---

Toutes les équipes data butent sur le même mur. Les premiers DAGs Airflow sont agréables à écrire. Au trentième, on copie-colle le même scheduling, le même câblage de dépendances, la même supervision et gestion d'erreurs — un peu différemment à chaque fois. Une petite erreur dans cette plomberie casse un pipeline en production en silence, et personne ne le voit tant qu'une table aval n'est pas périmée.

La solution n'est pas « écrire les DAGs plus soigneusement ». C'est d'**arrêter de les écrire à la main**.

## Une config, un flux, un DAG

L'objectif : une équipe décrit *ce dont* son flux a besoin dans un court fichier de config, et la plateforme génère le *comment* — tout le DAG de production — à l'identique pour tout le monde.

```json
{
  "name": "orders_daily_enrichment",
  "input_assets": ["bq://sales/raw/orders"],
  "output_assets": ["bq://sales/mart/orders_enriched"],
  "dataform": { "repository": "sales-transformations", "tag": "orders_enriched" }
}
```

Une équipe n'écrit plus jamais de code d'orchestration. Elle possède sa config ; la librairie partagée possède la plomberie.

## Une classe mère, puis une classe par pattern

Ce qui rend l'ensemble maintenable, c'est de l'héritage tout simple :

- Une **classe mère** (`BaseDagBuilder`) porte tout ce qui est identique entre patterns : accès et validation de la config, l'enveloppe du DAG, le scheduling orienté données, et les tâches « gratuites » (`start`, traçage de l'issue).
- Une **classe fille** (`DataformDagBuilder`) n'implémente que ce qui est spécifique à son type de flux.

Un nouveau pattern devient une petite classe ciblée — pas un nouveau DAG complet. C'est tout le gain d'industrialisation : écrire la mécanique partagée une fois, la réutiliser partout, la corriger à un seul endroit.

```python
class DataformDagBuilder(BaseDagBuilder):
    kind = "dataform"

    def build(self):
        self.validate()
        plan = self.new_plan()
        start = plan.add(self.start_task())
        run = plan.add(self.run_dataform_task())   # lance Dataform directement
        ok = plan.add(self.record_task("success"))
        ko = plan.add(self.record_task("failure"))
        plan.chain(start.id, run.id, ok.id)
        plan.edge(run.id, ko.id)                    # branche échec
        return plan
```

## Chaîner les flux avec les Assets Airflow

Au lieu d'un bus de messages séparé pour relier les flux, on s'appuie sur les **Assets natifs d'Airflow** (le scheduling orienté données, mûri avec Airflow 3) :

- Les **Assets d'entrée** (optionnels) pilotent le scheduling : un flux démarre quand ses entrées sont *rafraîchies*, pas à l'horloge.
- Les **Assets de sortie** sont émis par la tâche de run : terminer le run les met à jour, ce qui **déclenche automatiquement tout flux aval** schedulé sur ces assets.

Ainsi `orders_daily_enrichment` produit `bq://sales/mart/orders_enriched`, et un flux `customers_segmentation` qui le liste en Asset d'entrée démarre tout seul, dès que la donnée est prête. Pas de cron à deviner, pas de glu.

## Lancer Dataform directement — sans détour par Cloud Run

Un schéma courant consiste à exécuter le CLI Dataform dans un conteneur sur Cloud Run, lancé par le DAG. Ça marche, mais c'est un service de plus à construire, déployer, superviser et faire échouer. L'**API managée Dataform** permet de compiler et d'invoquer un workspace **directement depuis une tâche** (`DataformCreateCompilationResultOperator` → `DataformCreateWorkflowInvocationOperator`). La tâche *est* le run Dataform, et c'est elle qui émet les Assets de sortie. Une pièce mobile en moins.

## Garder le builder testable

Un seul builder génère de nombreux DAGs : un changement subtil pourrait modifier des dizaines de pipelines en silence. L'astuce : les builders produisent un **plan agnostique du framework** (tâches + dépendances, de la donnée pure), et un adaptateur fin transforme ce plan en vrai DAG Airflow. La logique se teste alors sans runtime Airflow — rapide, et exécutable partout.

## Le code

Deux petits repos publics, écrits de zéro pour illustrer l'approche :

- **[qguyot-airflow-dag-builders](https://github.com/mithy45/qguyot-airflow-dag-builders)** — la librairie : classe mère, builder Dataform, l'adaptateur Airflow, un demo exécutable et des tests (stdlib uniquement).
- **[qguyot-airflow-flow-example](https://github.com/mithy45/qguyot-airflow-flow-example)** — un repo de flux exemple : un `flow.json`, zéro code d'orchestration, le DAG généré par la librairie.

Clonez-les et lancez `python3 examples/build_demo.py` pour voir une config devenir un DAG.

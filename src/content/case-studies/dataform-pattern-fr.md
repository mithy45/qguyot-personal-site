---
title: "Un pattern Dataform self-service pour une plateforme data retail"
summary: "J'ai conçu, architecturé et développé un pattern qui permet aux équipes produit de livrer un pipeline de données en production en écrivant un simple fichier de config — au lieu de coder un DAG Airflow à la main à chaque fois."
urlKey: "dataform-pattern"
client: "Sephora (via Devoteam)"
role: "Data Architect & Data Engineer"
period: "2025 — 2026"
date: 2026-07-01
lang: "fr"
tags: ["GCP", "Airflow", "Dataform", "BigQuery", "Cloud Run", "Platform engineering"]
---

## Contexte

Sur une grande plateforme data retail tournant sur Google Cloud, des dizaines de flux transforment la donnée brute en tables exploitables dans BigQuery. Historiquement, livrer un nouveau flux signifiait **coder un DAG Airflow à la main** à chaque fois : le scheduling, les dépendances amont/aval, la supervision, la logique de reprise, le suivi des métadonnées. Chaque équipe réimplémentait la même plomberie, légèrement différemment — et la moindre erreur pouvait casser un pipeline en production, en silence.

L'objectif : permettre aux équipes produit de **posséder leurs transformations** sans avoir à gérer la complexité de l'orchestration.

## L'idée

Un pattern, consommé en self-service : une équipe décrit son flux dans **un seul fichier de configuration, dans son propre repository**. À partir de cette config, la plateforme génère **tout le DAG de production** automatiquement — scheduling, dépendances événementielles, exécution Dataform, supervision et gestion d'erreurs incluses.

> Un repository = un flux = un usage du pattern.

Une équipe n'écrit jamais de code d'orchestration. Elle écrit *ce dont* son flux a besoin ; le pattern fournit le *comment*, à l'identique pour tout le monde.

## Architecture

J'ai conçu et développé le pattern de bout en bout. Le cœur est une **factory de DAG config-driven** : une classe builder qui lit la config du flux et assemble un DAG standardisé.

```
   attente des événements d'entrée (inlets)
            │
   lecture & récupération des métadonnées
            │
      calcul de la config de run
            │
   exécution Dataform  (Cloud Run Job)
            │
   ┌────────┴─────────┐
 notifie outlets   publie asset
   └────────┬─────────┘
        fin du flux
            │
   ┌────────┴─────────┐
 trace OK           trace KO
```

Les briques derrière :

- **Dépendances événementielles.** Un flux déclare ses *inlets* (la donnée amont dont il a besoin) et ses *outlets* (ce qu'il produit). Au lieu d'un couplage fragile basé sur l'heure, les flux attendent et émettent des **événements via Pub/Sub** — un flux aval démarre quand ses entrées sont réellement prêtes, et annonce sa fin à qui en dépend.
- **Un launcher Dataform conteneurisé.** Dataform lui-même s'exécute dans une **image Docker** (Google Cloud SDK + Node.js + le CLI Dataform) lancée en **Cloud Run Job**. J'ai construit et publié cette image pour que chaque flux exécute ses transformations dans le même environnement reproductible.
- **Métadonnées & assets.** Chaque run est tracé (début, issue, corrélation) et publie des notifications d'assets/lineage, pour que la plateforme sache toujours ce qui a tourné et ce qui a été produit.
- **Contrôles opérationnels.** Mode recovery (rejouer une fenêtre passée), full-refresh, et une priorité calculée à partir de l'impact et de l'urgence métier du flux — le tout piloté par la même config.

## Expérience développeur

Ce qu'une équipe écrit, c'est une config courte et déclarative :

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

Ce qu'elle obtient, c'est un DAG complet, prêt pour la production — attente de `raw_orders_ready`, exécution de la transformation Dataform, notification des consommateurs aval, traçage des métadonnées, branches succès et échec — sans écrire une seule ligne d'orchestration.

En coulisses, la factory transforme cette config en tâches et les relie :

```python
class DataformDagBuilder:
    def __init__(self, **config):
        self.config = config
        self.validate()               # échec immédiat si config invalide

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

*(Illustratif — réécrit de zéro, pas le code de production.)*

## Industrialisation & CI/CD

Un pattern n'est utile que s'il atteint tous les repos de façon fiable. Chaque repository de flux embarque une **CI/CD standardisée** — build, publication de l'artefact, déploiement des DAGs générés sur les environnements (dev → intégration → production). J'ai écrit le Python du pattern, le **Bash de la CI/CD** et les tests. Un mécanisme central propage le pattern et son pipeline sur **toute la fleet de repos de flux**, pour qu'une amélioration du pattern se diffuse partout au lieu d'être recopiée à la main.

## Sûreté : tests golden et migration maîtrisée

Comme un seul builder génère de nombreux DAGs, un changement subtil pourrait modifier des dizaines de pipelines en silence. Pour l'éviter, chaque pattern sérialise son **DAG entièrement construit en JSON** et le compare à une **référence commitée** (un snapshot golden). Un changement qui inverse une règle de déclenchement, retire une dépendance ou change un operator apparaît comme un diff en revue — pas comme une surprise en production.

J'ai aussi **migré des flux legacy** depuis leurs anciens repositories vers le nouveau pattern, en préservant le comportement : mêmes sorties, nouveau socle.

## Résultat

Livrer un nouveau flux est passé de *écrire et relire un DAG Airflow* à *écrire un fichier de config*. La standardisation est garantie par construction, les bugs d'orchestration ne sont plus réinventés par chaque équipe, et les améliorations atterrissent sur toute la fleet. J'ai conçu, architecturé et développé l'ensemble en solo — la librairie Python, l'image launcher Dataform, la CI/CD et la suite de tests.

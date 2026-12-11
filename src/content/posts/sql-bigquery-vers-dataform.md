---
title: "Du SQL dans BigQuery à Dataform : pourquoi migrer ses transformations"
summary: "Exécuter du SQL directement dans BigQuery fonctionne — jusqu'à ce que les dépendances deviennent implicites et que modifier un seul champ devienne risqué. Pourquoi passer ses transformations sous Dataform transforme un ensemble de requêtes en logiciel que l'on peut maintenir et faire évoluer."
date: 2026-12-03
lang: "fr"
tag: "Data Engineering"
tech: ["BigQuery", "Dataform", "SQL"]
translationKey: "sql-dataform"
---

Cela commence généralement de la même manière : quelques requêtes SQL dans BigQuery, planifiées par un script ou un `bq query` en cron, et le premier dashboard est en ligne en quelques jours. Les requêtes fonctionnent, alors elles restent. Une table en devient dix, puis cent, chacune lisant la précédente. Un jour, une colonne est renommée, plusieurs dashboards se brisent, et la personne qui connaissait l'ordre d'exécution est partie. Le SQL tourne toujours — il ne peut simplement plus être modifié sans risque.

C'est la vraie limite, et ce n'est pas un problème de BigQuery : BigQuery exécute le SQL parfaitement. Le problème, c'est qu'un ensemble de requêtes planifiées n'a jamais été traité comme du logiciel — pas de graphe de dépendances, pas de tests, pas d'historique, aucun moyen fiable de savoir ce qui dépend de quoi. Dataform apporte les quatre.

## Ce que Dataform change vraiment

Dataform transforme ces requêtes éparpillées en un **projet versionné**. Chaque table devient une définition qui déclare d'où viennent ses données — l'ordre d'exécution n'est plus un savoir à transmettre, mais quelque chose que l'outil calcule.

```sql
-- definitions/customers.sqlx
config { type: "table", schema: "crm" }

SELECT
  id,
  LOWER(email)         AS email,
  UPPER(country_code)  AS country
FROM ${ref("customers_raw")}   -- la dépendance est déclarée ici ; l'ordre est déduit
```

Ce simple `ref()` résume le changement. On en tire, concrètement :

- **Un graphe de dépendances explicite.** L'ordre d'exécution est calculé plutôt que mémorisé. Renommer une source, et Dataform identifie exactement ce qui casse en aval — avant l'exécution, pas après qu'un dashboard s'est vidé.
- **Des transformations sous gestion de version.** Revue, historique, rollback. Une modification de modèle devient une pull request plutôt qu'une édition non suivie d'une requête que personne ne versionnait.
- **Des tests au plus près de la logique.** Les assertions vivent à côté de la table qu'elles protègent et font échouer *l'exécution* plutôt que le dashboard.
- **Des environnements sans duplication.** Le même code compile en dev ou en prod en changeant un schéma — pas de SQL copié et édité à la main dans des dizaines de fichiers.

```sql
-- l'assertion vit avec la table qu'elle protège
config {
  type: "table",
  assertions: {
    nonNull: ["id", "email"],
    uniqueKey: ["id"]
  }
}
```

## Ce que la migration implique réellement

L'erreur courante consiste à la traiter comme un simple déménagement. Déplacer le texte d'une requête est la partie facile ; le vrai travail réside dans ce qui n'a jamais été documenté.

1. **Reconstituer le véritable graphe de dépendances.** C'est là qu'apparaissent la plupart des surprises — la table qui en alimente discrètement trois autres, la vue que personne n'a documentée. Il faut s'attendre à cartographier son propre pipeline au fil de l'eau.
2. **Figer le comportement avant de le modifier.** Migrer un modèle, puis comparer l'ancienne sortie à la nouvelle, ligne à ligne. L'objectif : aucun changement du *résultat*, et un changement complet de la façon de le *produire*. Si les chiffres bougent, c'est qu'un bug vient d'être promu en fonctionnalité.
3. **Le conserver dans l'orchestration existante.** Dataform ne remplace pas Airflow ; c'est une étape à l'intérieur. Déclencher l'exécution Dataform depuis le DAG existant, pour qu'elle reste dans un seul pipeline et non un second ordonnanceur à opérer.

## Pas plus de complexité — plus de maîtrise

Passer du SQL brut à Dataform n'ajoute pas d'outillage pour l'outillage. Cela rend **lisible et gouvernable** quelque chose qui tournait déjà — mais tournait sur la confiance. On remplace « ça marche, n'y touchez pas » par une base que l'on peut modifier de façon délibérée, avec l'assurance de n'avoir rien cassé. C'est là tout l'enjeu : non pas du SQL plus élaboré, mais du SQL qui peut enfin être maintenu et évoluer.

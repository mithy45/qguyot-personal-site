---
title: "Du SQL dans BigQuery à Dataform : pourquoi migrer ses transformations"
summary: "Exécuter du SQL directement dans BigQuery marche — jusqu'à ce que ça ne marche plus. Retour sur l'intérêt de passer ses transformations sous Dataform."
date: 2026-12-03
lang: "fr"
tag: "Data Engineering"
---

> Premier article — brouillon à relire, éditer ou remplacer selon ce que tu veux publier.

Beaucoup d'équipes data commencent de la même façon : des requêtes SQL exécutées directement dans BigQuery, planifiées à la main ou via des scripts. C'est rapide à mettre en place, et ça rend service longtemps. Puis le nombre de tables grandit, les dépendances entre elles deviennent implicites, et personne ne sait plus dans quel ordre tout doit tourner ni ce qui casse quand on change un champ.

## Ce que Dataform change

Dataform transforme ces requêtes éparpillées en un **projet versionné** où chaque table est une définition, et où les dépendances entre tables sont déclarées (ou déduites). On y gagne plusieurs choses concrètes :

- **Un graphe de dépendances explicite** : l'ordre d'exécution n'est plus à deviner, il est calculé.
- **Du code sous Git** : revue de code, historique, rollback — les transformations deviennent du vrai logiciel.
- **Des tests de qualité** sur les données, au même endroit que les transformations.
- **Des environnements** (dev / prod) sans dupliquer le SQL à la main.

## Ce qu'il faut anticiper

La migration n'est pas qu'un copier-coller de requêtes. Les points qui demandent de l'attention :

1. **Reconstruire le graphe de dépendances** — c'est souvent là que se cachent les surprises, quand une table en alimente d'autres sans que ce soit documenté.
2. **Figer le comportement avant de migrer** — comparer les sorties avant/après pour garantir qu'on n'a rien changé au résultat, seulement à la façon de le produire.
3. **Intégrer Dataform dans l'orchestration existante** (Airflow / Cloud Composer) plutôt que d'en faire un silo à part.

## En résumé

Passer de SQL brut à Dataform, ce n'est pas chercher de la complexité : c'est rendre **lisible et maintenable** ce qui existait déjà. On remplace « ça marche, ne touche à rien » par une base qu'on peut faire évoluer sans crainte.

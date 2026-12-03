---
title: "Change Impact Mapper"
summary: "À partir d'un changement de schéma proposé, remonte le graphe de dépendances d'une fleet pour dire précisément qui est impacté, avec la preuve."
order: 3
repoPath: "change-impact-mapper"
---

## Le problème

Dans la société dans laquelle je travaille, un contrat de données partagé (un schéma d'événement, une table, un format de message) a des producteurs et des consommateurs répartis sur de nombreux repos. Avant de changer un champ, il faut pouvoir répondre à "qui lit ça ?" — et deviner de mémoire ou se fier à une page de wiki obsolète, c'est exactement comment une casse silencieuse finit en production.

## L'approche

1. Un graphe décrit les nœuds (schémas/contrats) et les arêtes (quel repo produit ou consomme quel nœud).
2. Pour un champ cible, l'outil résout le schéma propriétaire puis remonte les arêtes de consommation.
3. Pour chaque repo consommateur, l'outil ne se contente pas de dire "impacté" : il va chercher la référence réelle et retourne le fichier + la ligne — une preuve, pas une intuition.
4. Le rapport distingue les consommateurs **directs** (référencent le champ par son nom) des consommateurs **indirects** (dépendent d'un nœud qui dépend lui-même du schéma modifié) — l'impact indirect est précisément celui qu'on rate le plus souvent à la main.

## Le résultat

Une analyse d'impact devient une commande plutôt qu'une réunion de "qui pense savoir qui consomme ça". L'impact indirect, le plus dangereux, est rendu visible au même titre que le direct.

---

Code générique complet (graphe + fixtures de code incluses) : [change-impact-mapper sur GitHub](https://github.com/mithy45/qguyot-fleet-agents-toolkit/tree/main/change-impact-mapper)

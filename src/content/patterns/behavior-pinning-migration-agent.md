---
title: "Behavior-Pinning Migration Agent"
summary: "Fige le comportement black-box du système déployé avant une migration, puis prouve par diff qu'aucun comportement n'a changé après."
order: 5
repoPath: "behavior-pinning-migration-agent"
---

## Le problème

Dans la société dans laquelle je travaille, migrer un service vers une stack moderne (nouvelle version de framework, nouveau runtime) est censé changer *comment* il est construit, pas *ce qu'il répond*. Le risque n'est pas la migration elle-même, c'est le changement de comportement silencieux que personne ne remarque jusqu'à ce qu'un consommateur en aval casse : un champ renommé, une règle d'arrondi différente, un code d'erreur qui passe de 404 à 500.

## L'approche

1. **Figer** : on exécute la version legacy actuellement déployée sur un jeu d'entrées représentatif, et on enregistre ses sorties comme référence — avant d'écrire la moindre ligne de migration.
2. **Migrer** : le vrai travail d'ingénierie, celui que cet outil protège.
3. **Comparer** : on exécute la version migrée sur exactement les mêmes entrées et on compare chaque sortie champ par champ avec la référence.
4. Tout écart est rapporté avec l'entrée exacte, la valeur attendue et la valeur obtenue — pas un simple "le test a échoué".

## Le résultat

Une migration de stack est validée sur ce qu'elle répond réellement, pas seulement sur une relecture de code — et une régression de comportement (par exemple un arrondi différent) est détectée avant la mise en production, pas après.

---

Code générique complet (une régression volontaire est incluse dans la démo pour montrer le rapport en action) : [behavior-pinning-migration-agent sur GitHub](https://github.com/mithy45/qguyot-fleet-agents-toolkit/tree/main/behavior-pinning-migration-agent)

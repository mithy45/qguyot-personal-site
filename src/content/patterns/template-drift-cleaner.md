---
title: "Template Drift Cleaner"
summary: "Détecte et annule la partie d'un push d'auto-updater qui ne colle pas à un repo donné, en gardant la partie légitime."
order: 2
repoPath: "template-drift-cleaner"
---

## Le problème

Dans la société dans laquelle je travaille, un bot central pousse périodiquement un template partagé (build parent, boilerplate de CI, config commune) sur toute la fleet pour la garder standardisée. Ce template est pensé pour le cas général. Certains repos ne collent pas au moule : un repo dans un autre langage reçoit des fichiers qu'il n'utilisera jamais, un repo avec une matrice de déploiement sur-mesure se retrouve écrasé par la matrice par défaut. Annuler le commit du bot à la main, repo par repo, est lent et source d'erreur : il faut savoir quelle ligne était une vraie amélioration et laquelle n'était que du bruit de template.

## L'approche

1. Le template du bot déclare ce qu'il possède : un manifeste des fichiers qu'il a le droit de toucher.
2. Pour un repo donné, on compare l'état avant et après le commit du bot.
3. Pour chaque fichier modifié : s'il appartient au manifeste, le changement est légitime — on le garde. S'il n'y appartient pas, c'est du drift — on le signale et on restaure la version d'avant.
4. Le rapport distingue : gardé (template légitime), restauré (drift corrigé), signalé (nouveau fichier hors périmètre, laissé pour revue humaine).

## Le résultat

Revenir sur un push de bot mal ciblé devient une opération automatique et sûre plutôt qu'un travail manuel risqué de rétro-ingénierie du diff.

---

Code générique complet (fixtures avant/après incluses) : [template-drift-cleaner sur GitHub](https://github.com/mithy45/qguyot-fleet-agents-toolkit/tree/main/template-drift-cleaner)

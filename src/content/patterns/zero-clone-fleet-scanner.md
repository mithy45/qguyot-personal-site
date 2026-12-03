---
title: "Zero-Clone Fleet Scanner"
summary: "Scanne un réglage donné sur des centaines de repos via l'API GitHub uniquement, sans clone, et regroupe les résultats par valeur."
order: 4
repoPath: "zero-clone-fleet-scanner"
---

## Le problème

Dans la société dans laquelle je travaille, répondre à "quels repos utilisent encore l'ancien réglage ?" sur une fleet de plus de 100 repos en clonant chacun d'eux est lent et inutilement lourd — la question porte presque toujours sur un seul fichier, voire une seule ligne.

## L'approche

1. Pour chaque repo, on ne récupère que le contenu du fichier cible via l'API (un seul appel HTTP par repo, aucun clone).
2. On extrait la valeur recherchée avec un extracteur explicite et minimal — pas un parseur de config générique, l'objectif est de regarder exactement une chose.
3. On regroupe les repos par valeur plutôt que de les lister un par un — une fleet de 100 repos se résume en général à 3 ou 4 valeurs distinctes, et ce qui compte c'est la traîne qui ne correspond pas à la majorité.
4. Le rapport distingue la valeur majoritaire, les groupes minoritaires, et les repos où le fichier est totalement absent — ce qui est en soi un résultat.

## Le résultat

Un audit qui prenait des heures de clone devient une poignée d'appels API, et le résultat met en avant les 3 ou 4 exceptions plutôt qu'une liste plate de 100 lignes à relire.

---

Code générique complet (API simulée en fixture, aucun token requis) : [zero-clone-fleet-scanner sur GitHub](https://github.com/mithy45/qguyot-fleet-agents-toolkit/tree/main/zero-clone-fleet-scanner)

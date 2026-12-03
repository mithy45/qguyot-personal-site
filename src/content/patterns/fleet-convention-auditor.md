---
title: "Fleet Convention Auditor"
summary: "Un agent read-only qui audite une fleet de repos contre un standard partagé et sort un verdict OK / WARN / FIX, plutôt qu'une vérification manuelle au cas par cas."
order: 1
repoPath: "fleet-convention-auditor"
---

## Le problème

Dans la société dans laquelle je travaille, des dizaines de repos sont censés suivre les mêmes conventions : fichiers requis, nommage, structure. En pratique, ça dérive — un README disparaît ici, un fichier de CI change de nom là, une licence saute après un renommage. Personne ne le remarque jusqu'à ce que ça bloque quelque chose en aval (une pipeline de release, un scan de sécurité, un audit).

## L'approche

1. Les conventions sont déclarées une seule fois, de façon déclarative (pas codées en dur dans le vérificateur).
2. L'agent parcourt chaque repo de la fleet et évalue chaque règle.
3. Chaque règle produit un verdict : `OK` (conforme), `WARN` (manquant mais non bloquant), `FIX` (manquant et bloquant).
4. Le rapport est trié pour mettre en évidence les pires cas en premier — l'objectif est de rendre visibles les 2 repos non conformes sur 50, pas de produire un mur de coches vertes.

## Le résultat

Les écarts de convention sont détectés avant qu'ils ne bloquent une pipeline ou un audit, au lieu d'être découverts après coup. Le standard devient vérifiable automatiquement, plutôt que de reposer sur la mémoire de quelqu'un.

---

Code générique complet (dépendances standard Python uniquement, fixtures incluses) : [fleet-convention-auditor sur GitHub](https://github.com/mithy45/qguyot-fleet-agents-toolkit/tree/main/fleet-convention-auditor)

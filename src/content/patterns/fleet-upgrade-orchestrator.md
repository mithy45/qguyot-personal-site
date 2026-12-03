---
title: "Fleet Upgrade Orchestrator"
summary: "Planifie une montée de version fleet-wide en vagues, avec un canary en premier, plutôt qu'un big-bang sur tous les repos à la fois."
order: 6
repoPath: "fleet-upgrade-orchestrator"
---

## Le problème

Dans la société dans laquelle je travaille, une montée de version récurrente (un provider, une image de base, un runtime) doit atterrir sur tous les repos d'une fleet. Tout faire en même temps signifie qu'une seule mauvaise interaction sur un repo bloque ou casse tout le monde simultanément. Le faire un par un à la main ne tient pas la charge au-delà d'une poignée de repos.

## L'approche

1. Une seule cible figée pour toute la fleet — aucun repo ne reste discrètement sur une ancienne version "pour l'instant".
2. Un audit par repo en amont : version actuelle, écart par rapport à la cible, drapeaux de risque spécifiques (environnement protégé, pipeline sur-mesure).
3. Construction de vagues échelonnées : une petite vague **canary** (repos à faible risque) part en premier ; seulement si elle est saine, la vague suivante est planifiée ; les repos signalés à risque sont toujours promus en dernier, jamais en canary.
4. Le résultat est un plan, pas une action — cet outil décide de l'ordre et du regroupement, il n'applique rien. Chaque vague est un point de passage pour confirmation humaine (ou de CI) avant de libérer la suivante.

## Le résultat

Une montée de version fleet-wide devient une séquence de vagues contrôlées avec un point d'arrêt entre chacune, plutôt qu'un big-bang ou une série d'opérations manuelles non coordonnées.

---

Code générique complet (planification uniquement, aucune application réelle) : [fleet-upgrade-orchestrator sur GitHub](https://github.com/mithy45/qguyot-fleet-agents-toolkit/tree/main/fleet-upgrade-orchestrator)

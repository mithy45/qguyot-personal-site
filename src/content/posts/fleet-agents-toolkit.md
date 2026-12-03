---
title: "6 patterns d'agents pour gouverner une fleet de repos, en open source"
summary: "Je publie 6 agents génériques, réécrits de zéro à partir de ce que j'utilise au quotidien pour faire tenir la gouvernance d'une fleet de repos sans équipe plateforme dédiée."
date: 2026-12-03
---

Dans la société dans laquelle je travaille, une partie de mon travail consiste à faire en sorte qu'une fleet de repos reste cohérente : conventions respectées, drift d'outillage central nettoyé, impact d'un changement de schéma connu avant qu'il ne surprenne quelqu'un, migrations prouvées sans régression de comportement, montées de version orchestrées sans big-bang.

Ce sont des problèmes génériques. La solution concrète, elle, ne l'est jamais complètement — mais le *pattern* derrière chaque solution, lui, l'est. J'ai donc réécrit six de ces patterns de zéro, sans aucun code ni donnée spécifique à un client, pour les partager :

- **Fleet Convention Auditor** — audite N repos contre un standard partagé, verdict OK/WARN/FIX.
- **Template Drift Cleaner** — annule un push d'auto-updater hors de son périmètre déclaré, garde le reste.
- **Change Impact Mapper** — remonte un graphe de dépendances pour dire qui est impacté par un changement de schéma, avec la preuve.
- **Zero-Clone Fleet Scanner** — scanne un réglage sur une fleet via API uniquement, sans cloner un seul repo.
- **Behavior-Pinning Migration Agent** — fige le comportement d'un service avant migration, prouve par diff qu'il n'a pas changé.
- **Fleet Upgrade Orchestrator** — planifie une montée de version en vagues canary-first.

Chaque pattern est autonome : un README (problème → approche → résultat), un script qui tourne vraiment sur des fixtures factices, zéro dépendance externe.

Le détail de chaque pattern est sur ce site, dans [Patterns](/qguyot-personal-site/patterns). Le code est sur GitHub : [qguyot-fleet-agents-toolkit](https://github.com/mithy45/qguyot-fleet-agents-toolkit).

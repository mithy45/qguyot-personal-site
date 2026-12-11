---
title: "Transformer un scan de sécurité en vraie remédiation — sur une fleet de microservices cloud"
summary: "Un scan signale des dizaines de vos services comme potentiellement affectés par une vulnérabilité critique. Patcher de façon indifférenciée n'est pas le travail ; savoir lesquels sont réellement affectés, lesquels sont réellement exploitables, et dans quel ordre les corriger sans perturber la production — c'est cela, le travail."
date: 2026-12-04
lang: "fr"
tag: "Security"
tech: ["Containers", "CI/CD"]
translationKey: "security-remediation"
---

Tôt ou tard, un rapport de sécurité atterrit sur une équipe plateforme : des dizaines de services, répartis sur plusieurs projets cloud, signalés comme potentiellement affectés par une vulnérabilité critique — un runtime obsolète, une image de base vulnérable, une dépendance signalée. Le rapport est une liste plate, sans verdict. Patcher tout de façon indifférenciée est lent, risqué, et passe souvent à côté de l'essentiel. Les vraies questions sont : **lesquels de ces services sont réellement affectés, lesquels sont réellement exploitables, et dans quel ordre les corriger sans perturber la production ?**

Voici la méthode que j'applique sur une fleet de microservices conteneurisés sur cloud managé. Elle se transpose à n'importe quelle fleet, n'importe quel cloud et n'importe quel CVE.

## D'un rapport brut à un inventaire actionnable

La sortie du scan est généralement un CSV plat : des identifiants d'assets, un champ de périmètre, et une colonne `Status` vide. Inexploitable tel quel. Première passe :

- filtrer les assets qui relèvent réellement de son périmètre, et mettre le reste de côté pour le transmettre aux équipes responsables ;
- regrouper les instances déployées individuelles dans les **services** auxquels elles appartiennent — un scanner rapporte des instances, mais la remédiation se fait au niveau des services.

On dispose alors de quelque chose sur quoi raisonner : *N services, répartis sur tels environnements.*

## Ne pas croire le manifeste — vérifier ce qui est réellement déployé

Le raccourci tentant consiste à ouvrir le Dockerfile (ou le lockfile) de chaque repo et à y lire la version. **Il ne faut pas s'y fier.**

Un **tag flottant** d'image de base ou de dépendance signifie que le manifeste indique une chose alors que l'artefact déployé peut être n'importe quoi, construit à n'importe quel moment. La console cloud n'aide pas davantage : elle montre l'image et son digest, pas les versions qui s'exécutent à l'intérieur.

La seule vérité terrain est **l'artefact déployé lui-même**. Lire la configuration de chaque image directement depuis le registry et en extraire les versions qui vont réellement s'exécuter. Le faire pour **chaque révision déployée, dans chaque environnement**, afin d'obtenir des verdicts vérifiés plutôt que des verdicts déduits d'un manifeste qui ne reflète peut-être pas ce qui a été livré. Cela fait immédiatement apparaître les pièges : des artefacts dont la version déclarée diffère de ce qui tourne réellement, et des métadonnées de release qui ne correspondent pas à l'image déployée. Le registry, lui, reflète la réalité.

## « Signalé » n'est pas « exploitable »

Un scanner compare des versions ; il ne connaît pas le contexte. La panique comme le rejet sont deux erreurs. Pour chaque finding, vérifier les **conditions réelles** :

- le code vulnérable est-il réellement atteignable dans l'usage qui est fait du composant ;
- le service est-il **exposé** (ingress public) ou interne uniquement ;
- qu'y a-t-il devant (authentification, passerelle, contrôles réseau) ;
- l'environnement d'exécution remplit-il les prérequis de l'exploit.

Lorsqu'une condition ne peut être écartée, retenir le **pire cas**. Le résultat n'est ni « tout est critique » ni « rien à traiter » — c'est une évaluation d'applicabilité précise, service par service.

## Ordre de correction : contenir d'abord, patcher ensuite

- **Mitigation provisoire, lorsqu'elle existe.** Un réglage de configuration, un feature flag, une règle de passerelle — quelque chose qui neutralise rapidement le risque, idéalement sans rebuild. Appliquée **en premier aux services de production exposés sur Internet**.
- **Le vrai correctif — deux voies.** Soit **reconstruire sur un runtime de base à jour** (une montée de version majeure qui embarque *déjà* le correctif), soit **figer une version patchée précise**. Choisir la voie la moins disruptive — idéalement sans changement de code applicatif — mais aboutir dans les deux cas à un résultat **figé** : un tag flottant est précisément la raison pour laquelle personne ne pouvait prouver ce qui tournait au départ.
- **Déploiement par paliers.** dev → intégration → pré-production → production, avec tests fonctionnels et de non-régression à chaque palier, en hotfix depuis le tag de production lorsque la branche principale n'est pas livrable.
- **Confirmer.** Re-vérifier les artefacts déployés, et faire relancer le scan de sécurité pour boucler la boucle.

## Des principes transposables à n'importe quelle fleet

- **Figer les versions.** Un tag flottant est pratique et intraçable ; si l'on ne peut pas prouver ce qui est déployé, on ne peut pas le sécuriser.
- **Une montée de version vaut souvent mieux qu'un rétroportage.** Reconstruire sur un runtime de base récent qui embarque déjà le correctif est généralement plus simple — et plus durable — que patcher l'ancien sur place.
- **Le manifeste est l'intention, pas la réalité.** Vérifier l'artefact déployé, depuis le registry.
- **« Scanné comme affecté » et « exploitable dans le contexte » sont deux questions différentes.** Répondre à la seconde, délibérément, avant de paniquer ou de rejeter.
- **Corriger d'abord les services exposés et atteignables.** Un rapport de scan est un point de départ, pas une liste de priorités.

Il n'y a pas de repo à partager ici — c'est un exercice d'exploitation et de sécurité, pas une librairie. Mais la méthode est la partie transposable : transformer le rapport en services, vérifier ce qui est réellement déployé, cerner l'exploitabilité réelle, mitiger d'abord les services exposés, puis patcher avec des versions figées et le prouver.

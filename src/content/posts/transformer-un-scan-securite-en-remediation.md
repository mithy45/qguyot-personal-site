---
title: "Transformer un scan de sécurité en vraie remédiation — sur une fleet de microservices cloud"
summary: "Un scan signale des dizaines de tes services comme potentiellement affectés par une vulnérabilité critique. Patcher à l'aveugle n'est pas le travail ; savoir lesquels sont réellement affectés, lesquels sont réellement exploitables, et dans quel ordre les corriger sans casser la prod — ça, c'est le travail."
date: 2026-12-04
lang: "fr"
tag: "Security"
---

Tôt ou tard, un rapport de sécurité atterrit sur une équipe plateforme : des dizaines de services, sur tes projets cloud, signalés comme potentiellement affectés par une vulnérabilité critique — un runtime obsolète, une image de base vulnérable, une dépendance flaguée. Le rapport est une liste plate sans verdict. Patcher tout à l'aveugle est lent, risqué, et passe souvent à côté. Les vraies questions sont : **lesquels de nos services sont réellement affectés, lesquels sont réellement exploitables, et dans quel ordre les corriger sans casser la production ?**

Voici la méthode que j'utilise, sur une fleet de microservices conteneurisés sur cloud managé. Elle se transpose à n'importe quelle fleet, n'importe quel cloud, n'importe quel CVE.

## D'un rapport brut à un inventaire actionnable

La sortie du scan est en général un CSV plat : des identifiants d'assets, un champ de périmètre, une colonne `Status` vide. Inexploitable tel quel. Première passe :

- filtrer les assets qui sont réellement les miens, et mettre le reste de côté pour le transmettre aux équipes responsables ;
- regrouper les instances déployées individuelles en **services** — un scanner rapporte des instances, mais on remédie des services.

On a alors de quoi raisonner : *N services, sur tels environnements.*

## Ne crois pas le manifeste — vérifie ce qui est vraiment déployé

Le raccourci tentant : ouvrir le Dockerfile (ou le lockfile) de chaque repo et lire la version. **Ne t'y fie pas.**

Un **tag flottant** d'image de base ou de dépendance veut dire que le manifeste dit une chose alors que l'artefact déployé peut être n'importe quoi, construit n'importe quand. La console cloud n'aide pas non plus : elle montre l'image et son digest, pas les versions à l'intérieur.

La seule vérité terrain, c'est **l'artefact déployé lui-même**. Lis la config de chaque image directement depuis le registry et extrais les versions qui vont réellement s'exécuter. Fais-le pour **chaque révision déployée, dans chaque environnement**, pour obtenir des verdicts vérifiés — pas des verdicts déduits d'un manifeste qui ne reflète peut-être pas ce qui a été livré. Ça fait remonter les pièges immédiatement : des artefacts dont la version déclarée diffère de ce qui tourne vraiment, et des métadonnées de release qui ne correspondent pas à l'image déployée. Le registry, lui, ne ment pas.

## « Flagué » n'est pas « exploitable »

Un scanner compare des versions ; il ne connaît pas ton contexte. Paniquer et balayer d'un revers de main sont deux erreurs. Pour chaque finding, vérifie les **conditions réelles** :

- le code vulnérable est-il réellement atteignable dans ton usage du composant ;
- le service est-il **exposé** (ingress public) ou interne uniquement ;
- qu'y a-t-il devant (authentification, passerelle, contrôles réseau) ;
- l'environnement d'exécution remplit-il les prérequis de l'exploit.

Là où une condition ne peut pas être écartée, retiens le **pire cas**. Le résultat n'est ni « tout brûle » ni « rien à signaler » — c'est un verdict d'applicabilité précis, service par service.

## Ordre de correction : arrêter l'hémorragie, puis patcher

- **Mitigation provisoire, quand elle existe.** Un réglage de config, un feature flag, une règle de passerelle — quelque chose qui neutralise vite le risque, idéalement sans rebuild. Appliqué **d'abord aux services de production exposés sur Internet**.
- **Le vrai correctif — deux voies.** Soit **reconstruire sur un runtime de base à jour** (une montée de version majeure qui embarque *déjà* le correctif), soit **figer une version patchée bien précise**. Prends la moins disruptive — idéalement sans changement de code applicatif — mais finis sur un résultat **figé** dans les deux cas : un tag flottant, c'est *justement pourquoi* personne ne pouvait prouver ce qui tournait au départ.
- **Déploiement par vagues.** dev → intégration → pré-prod → prod, avec tests fonctionnels et de non-régression à chaque palier, en hotfix depuis le tag de prod quand la branche principale n'est pas livrable.
- **Confirmer.** Re-vérifier les artefacts déployés, et faire relancer le scan de sécurité pour boucler la boucle.

## Ce que je dirais à n'importe quelle équipe

- **Figez les versions.** Un tag flottant est pratique et intraçable ; si tu ne peux pas prouver ce qui est déployé, tu ne peux pas le sécuriser.
- **Monter de version vaut souvent mieux que rétroporter.** Reconstruire sur un runtime de base récent qui embarque déjà le correctif est en général plus simple — et plus durable — que patcher l'ancien sur place.
- **Le manifeste, c'est l'intention, pas la réalité.** Vérifie l'artefact déployé, depuis le registry.
- **« Scanné affecté » et « exploitable dans ton contexte » sont deux questions différentes.** Réponds à la seconde, délibérément, avant de paniquer ou de balayer.
- **Corrige d'abord les exposés et atteignables.** Un rapport de scan est un point de départ, pas une liste de priorités.

Pas de repo à partager ici — c'est un exercice d'ops et de sécurité, pas une librairie. Mais la méthode est la partie transposable : transformer le rapport en services, vérifier ce qui est réellement déployé, cerner l'exploitabilité réelle, mitiger les exposés d'abord, puis patcher avec des versions figées et le prouver.

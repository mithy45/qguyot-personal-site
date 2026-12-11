---
title: "Une CI/CD centrale pour une fleet de repos — pour que les devs n'écrivent que le use case"
summary: "Dans une plateforme data multi-repo, voir chaque repo copier sa propre CI/CD est un échec lent : dérive, divergence, des pipelines auxquels plus personne n'ose toucher. La solution : un unique repo de CI/CD centrale qui porte le vrai code du pipeline, et des repos qui héritent automatiquement du bon pipeline selon leur type. Un dev sur un repo d'ingestion n'écrit alors qu'une chose : son use case."
date: 2026-12-08
lang: "fr"
tag: "Platform engineering"
tech: ["CI/CD", "GitHub Actions", "Cloud Composer"]
translationKey: "central-cicd"
---

Une plateforme data vit rarement dans un seul repo. Chaque flux, chaque ingestion, chaque service a le sien — c'est plus propre, cela cadre la responsabilité, cela limite le rayon d'impact. Le coût apparaît plus tard : **chaque repo porte aussi sa propre CI/CD**, copiée-collée d'un voisin, dérivant un peu plus à chaque fois. Un correctif sur l'étape de déploiement doit atterrir dans quarante endroits, et les pipelines les plus anciens deviennent ceux auxquels personne ne veut toucher. L'isolation par repo recherchée a transformé le pipeline en quarante pipelines légèrement différents.

La réponse n'est pas « être plus discipliné dans le copier-coller ». C'est d'**arrêter de copier** — un unique repo de CI/CD centrale porte le vrai code du pipeline, et tous les autres repos héritent automatiquement du bon pipeline, selon leur type.

## Un repo central qui porte la vraie CI/CD

Un repository — appelons-le `data-cicd` — porte la logique réelle du pipeline : les étapes de test, le build, le déploiement vers Composer, la promotion entre environnements. Pas un wiki qui le décrit ; le code exécutable. Tout le reste y fait référence.

Avec GitHub Actions, c'est un **reusable workflow** ; GitLab a `include:`, Cloud Build a sa config partagée — la forme est la même. Le repo central expose un pipeline par *type de repo* :

```yaml
# data-cicd/.github/workflows/ingestion.yml  — le vrai pipeline, possédé centralement
on:
  workflow_call: {}         # appelable par tout repo de type "ingestion"

jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install -r requirements.txt
      - run: python -m unittest discover        # tests unitaires
      - run: python ci/validate_flow.py         # flow.json valide ET le DAG parse
  cd:
    needs: ci
    strategy:
      matrix:
        env: [dev, staging, prod]               # promotion par paliers
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: ./cd/deploy_to_composer.sh "${{ matrix.env }}"   # sync du flux vers l'env
```

## Chaque repo tient son pipeline de son type

Le **type d'un repo est encodé dans son nom** — un préfixe ou un suffixe mot-clé. Tout repo d'ingestion est `*-ingestion` (`customers-ingestion`, `orders-ingestion`, …). Cette seule convention suffit à le router vers le bon pipeline central.

Un repo feuille ne porte alors aucune logique de pipeline — seulement une ligne pointant vers le pipeline central de son type :

```yaml
# customers-ingestion/.github/workflows/pipeline.yml  — toute la CI/CD de ce repo
name: pipeline
on: [push]
jobs:
  run:
    uses: my-org/data-cicd/.github/workflows/ingestion.yml@v1   # type = ingestion
    secrets: inherit
```

Comment cela arrive-t-il *automatiquement* ? Deux options propres : un **template de repo** par type (créer un repo `*-ingestion` depuis le template dépose ce seul fichier), ou un petit **bootstrap** qui, à la création du repo, lit le suffixe du nom et écrit le bon `uses:`. Dans les deux cas, le développeur n'écrit jamais de CI/CD — le type la décide, et passer `@v1` → `@v2` dans le repo central la déploie sur toute la fleet d'un coup.

## CI : tests et build, pour qu'un flux cassé ne parte jamais

Le volet CI est identique pour chaque repo d'ingestion puisque le pipeline central le possède : **tests unitaires** et — l'étape qui attrape le plus — **valider le flux**. La validation n'est pas réimplémentée dans le repo CI/CD : le pipeline lit le flux et **envoie son texte de config brut au repo qui possède le builder**, qui **rend d'abord le template `flow.json`** — en résolvant `{{ env }}` en `dev` — puis valide l'objet *rendu*. La CI valide donc exactement la config que Composer construira, pas le template brut, et renvoie les éventuelles erreurs. Les règles (champs requis, format de fichier supporté, fichiers SQL présents) vivent en un seul endroit, et un flux cassé échoue en CI — pas dans l'UI Composer trois jours plus tard.

## CD : déployer le DAG dans Cloud Composer, un environnement à la fois

Le volet CD livre le flux vers le bucket Cloud Composer de l'environnement — le dossier du flux dans `dags/<flux>/`, la librairie partagée restant dans `plugins/` centralement — puis promeut `dev → staging → prod`, chaque palier gardé par les tests :

```bash
# cd/deploy_to_composer.sh — possédé par data-cicd, identique pour chaque repo d'ingestion
gcloud storage rsync -r ./flow "gs://composer-$1-bucket/dags/${FLOW_NAME}/"
```

Le repo feuille ne contribue que son dossier de flux ; où il atterrit, comment il est promu et comment on le rollback sont l'affaire de la plateforme, écrite une seule fois.

## Ce que le développeur écrit vraiment

C'est tout l'intérêt de l'approche. Sur un repo d'ingestion, le développeur ne touche jamais à la CI, la CD, l'orchestration ni le déploiement. Il décrit **son use case**, rien d'autre — une config courte et un fichier SQL.

```json
{
  "name": "customers_daily_ingest",
  "ingestion": {
    "bucket": "landing-zone",
    "glob": "crm/customers/dt=*/*.jsonl",
    "file_format": "NEWLINE_DELIMITED_JSON",
    "target": { "project": "data-platform-{{ env }}", "dataset": "crm", "table": "customers_raw" },
    "sql_params": {
      "target": { "project": "data-platform-{{ env }}", "dataset": "crm", "table": "customers" },
      "source": { "project": "data-platform-{{ env }}", "dataset": "crm", "table": "customers_raw_*" }
    }
  }
}
```

Le contrat d'un repo d'ingestion, c'est exactement :

1. **Où lire** — un `bucket` et un motif. Utiliser un **glob** (wildcards `*`), pas une regex : Cloud Storage et BigQuery matchent *nativement* un wildcard dans l'URI source, donc le listing et le chargement se font côté Google. Une regex obligerait à lister un préfixe puis filtrer chaque objet en code — plus lent, et plus à maintenir. La regex seulement quand un wildcard ne peut vraiment pas exprimer le match.
2. **Ce que sont les fichiers** — le `file_format` (JSONL, CSV, Avro…), dans la config, pour que le chargement soit typé correctement.
3. **Atterrir en raw, shardé par date** — les fichiers matchés sont chargés tels quels dans `target`, la destination propre de la tâche de chargement ; la plateforme ne fait qu'y ajouter la date du run. Rien d'autre n'est dérivé : le flux nomme `target` lui-même.
4. **Transformer vers la cible** — un `INSERT INTO` qui lit le(s) shard(s) raw et écrit la table cible modélisée, transformations comprises. Aucun des deux côtés de cette requête n'est codé en dur : tout le dict `sql_params` (son propre `target` et `source`, distincts du `target` de la tâche de chargement ci-dessus) est injecté dans le SQL tel quel, exactement comme le flux l'a écrit — la plateforme ne le valide ni ne le retouche :

```sql
-- transform.sql — la seule vraie logique que le dev possède
INSERT INTO `{{ params.target.project }}.{{ params.target.dataset }}.{{ params.target.table }}` (id, email, country, ingested_date)
SELECT
  id,
  LOWER(email)                          AS email,
  UPPER(country_code)                   AS country,
  PARSE_DATE('%Y%m%d', _TABLE_SUFFIX)   AS ingested_date
FROM `{{ params.source.project }}.{{ params.source.dataset }}.{{ params.source.table }}`
WHERE _TABLE_SUFFIX = @run_date         -- juste le shard du jour
```

flow.json est lui-même un template Jinja — `{{ env }}` est utilisable n'importe où dedans, comme ci-dessus. Il n'y a pas encore de pipeline multi-environnement derrière : cela résout toujours à `"dev"`.

C'est tout le travail : un glob, un format, une cible, une requête de transformation. Le DAG qui orchestre *load → transform*, les tests, le build, le déploiement Composer et la promotion sont tous fournis — générés depuis le type, exécutés par la CI/CD centrale.

## D'où vient le DAG

Le repo feuille n'a aucun Python — alors d'où vient le DAG ? **C'est la CD qui le génère.** La plateforme possède un template de DAG générique par type ; au déploiement, le pipeline le dépose dans le dossier du flux sous le nom `<nom du flux>_ingestion.py` (le nom du DAG suffixé par le pattern) et l'envoie dans `dags/<flux>/`. Ce template est identique pour chaque flux d'ingestion : au parse, il lit le `flow.json` et le `transform.sql` de *son propre dossier* et câble `load_raw → transform` — charger les fichiers globés dans une table raw shardée par date, puis exécuter l'`INSERT INTO` cible du flux. Le développeur ne l'écrit ni ne le voit jamais ; le type décide le DAG comme il décide le pipeline. (Comment une config *devient* un DAG est un sujet à part : voir [industrialiser Airflow avec des builders pilotés par config](https://mithy45.github.io/qguyot-personal-site/fr/blog/industrialiser-ses-dags-airflow/).)

## Pourquoi ça paie

- **Le développeur se concentre sur le use case.** Son modèle mental, c'est « quels fichiers, quel format, quelle transformation » — pas du YAML, pas du `gcloud`, pas des buckets Composer.
- **Un correctif, partout.** Un changement sur l'étape de déploiement, un nouveau test, un bump de sécurité — cela atterrit dans `data-cicd` et toute la fleet en hérite au run suivant.
- **Standardisation par construction.** Chaque repo d'ingestion teste, builde et déploie *à l'identique*, parce qu'ils exécutent tous le même pipeline central. Il n'y a pas de « les vieux repos font autrement » — il y a une seule façon, et c'est celle du type.

Une CI/CD centrale plus une convention de nommage retransforme « quarante pipelines légèrement différents » en un seul. Les repos restent petits et indépendants ; le pipeline reste unique et possédé.

## Le code

Deux petits repos publics, écrits de zéro pour illustrer l'approche :

- **[qguyot-data-cicd](https://github.com/mithy45/qguyot-data-cicd)** — la CI/CD centrale : le pipeline d'ingestion réutilisable, avec les scripts de chaque type sous `types/<type>/{ci,cd}` pour ne rien mélanger.
- **[qguyot-customers-ingestion](https://github.com/mithy45/qguyot-customers-ingestion)** — un repo feuille d'ingestion : seulement un `flow.json` et un `transform.sql`, toute sa CI/CD héritée du repo central via la convention `*-ingestion`.

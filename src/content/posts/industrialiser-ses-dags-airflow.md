---
title: "Industrialiser Airflow : générez vos DAGs depuis une config, ne les écrivez plus à la main"
summary: "Écrire un DAG Airflow à la main pour chaque flux ne passe pas à l'échelle. Une classe mère DagBuilder + un IngestionBuilder transforment une config courte et validée en DAG complet — avec les Assets Airflow pour le chaînage et des operators de provider lancés directement dans chaque tâche."
date: 2026-12-03
lang: "fr"
tag: "Platform engineering"
---

Toutes les équipes data butent sur le même mur. Les premiers DAGs Airflow sont agréables à écrire. Au trentième, on copie-colle le même scheduling, le même câblage de dépendances, la même supervision — un peu différemment à chaque fois. Une petite erreur dans cette plomberie casse un pipeline en production en silence, et personne ne le voit tant qu'une table aval n'est pas périmée.

La solution n'est pas « écrire les DAGs plus soigneusement ». C'est d'**arrêter de les écrire à la main**.

## Une config, un flux, un DAG

Une équipe décrit *ce dont* son flux a besoin dans une config courte, et la plateforme génère le *comment* — tout le DAG — à l'identique pour tout le monde.

```json
{
  "name": "customers_daily_ingest",
  "output_assets": ["bq://crm/raw/customers"],
  "ingestion": {
    "project": "data-platform-prod",
    "dataset": "crm_raw",
    "table": "customers",
    "source_bucket": "data-platform-landing",
    "source_objects": ["crm/customers/*.json"],
    "source_format": "NEWLINE_DELIMITED_JSON",
    "enable_check": true
  }
}
```

La config est une **dataclass auto-validante** par type de flux : on construit un `IngestionConfig` et il vérifie ses propres exigences immédiatement — un dataset ou un bucket source manquant échoue tout de suite, pas à mi-chemin de la construction du DAG.

```python
@dataclass
class IngestionConfig(DagConfig):          # DagConfig porte name, schedule, assets...
    project: str = ""
    dataset: str = ""
    table: str = ""
    source_bucket: str = ""

    def __post_init__(self):
        super().__post_init__()           # valide d'abord les champs communs
        missing = [k for k in ("project", "dataset", "table", "source_bucket") if not getattr(self, k)]
        if missing:
            raise ValueError(f"un flux d'ingestion exige {', '.join(missing)}")
```

## Une classe mère, puis une classe par type de flux

```python
class DagBuilder:                                    # la mère
    def build(self):
        task_id = get_parsing_context().task_id      # défini sur le worker
        with self._dag:                              # le DAG, instancié une seule fois
            tasks = {}
            if task_id is not None:
                tasks[task_id] = self._build_task(task_id)  # seulement cette tâche
            else:
                tasks["start"] = self._build_task("start")
                tasks["end"] = self._build_task("end")
                for tid in self.task_ids:
                    tasks[tid] = self._build_task(tid)
                self.set_dependencies(tasks)               # la mère câble les arêtes
        return self._dag

    def _build_task(self, task_id):
        # start/end sont à la mère — EmptyOperator ici, mais rien ne l'impose.
        if task_id == "start":
            return EmptyOperator(task_id="start")
        if task_id == "end":
            return EmptyOperator(task_id="end")
        return self.make_task(task_id)
```

La **classe mère `DagBuilder`** porte tout ce qui est identique entre types de flux : le DAG (instancié une seule fois), le scheduling orienté données, les tâches `start`/`end`, et surtout le câblage réel (`set_dependencies` applique les arêtes, y compris celles vers `start` et `end`).

Une **classe fille `IngestionBuilder`** déclare ses tâches et ses arêtes comme de la donnée, ce qui les rend **conditionnelles à la config** :

```python
class IngestionBuilder(DagBuilder):
    @property
    def task_ids(self):
        ids = ["extract", "load"]
        if self.config.enable_check:
            ids.append("check")          # une tâche en plus, seulement si activée
        return ids

    def make_task(self, task_id):
        ...  # dispatch vers make_extract_task / make_load_task / make_check_task

    def get_dependencies(self):              # uniquement les arêtes entre ses tâches
        if self.config.enable_check:
            return [("extract", "load"), ("load", "check")]
        return [("extract", "load")]
```

La sous-classe ne nomme jamais `start` ni `end`. La mère câble les arêtes internes du type, puis **connecte automatiquement** `start` aux tâches d'entrée (sans amont interne) et les tâches de sortie (sans aval interne) vers `end` — ce boilerplate est écrit une fois, pas dans chaque type.

**Chaque type de flux implémente exactement trois méthodes** — rien de plus :

- une propriété **`task_ids`** — les tâches qu'il apporte (peut dépendre de la config) ;
- **`make_task(task_id)`** — renvoie l'unique operator d'une tâche ;
- **`get_dependencies()`** — les arêtes `(amont, aval)` **entre ses propres tâches** (jamais `start`/`end`).

…plus sa propre **dataclass de config**. Tout le reste est dans la mère : le DAG, les tâches `start`/`end`, et `set_dependencies()` qui applique les arêtes internes puis connecte automatiquement `start`/`end`. `self.make_task(...)` appelle la méthode de la sous-classe (polymorphisme), donc un nouveau type est une petite classe ciblée — pas un nouveau DAG complet.

Et `build()` ne prend aucun argument : il lit toujours `get_parsing_context().task_id`. Sur le scheduler il vaut `None` → tout le DAG. Sur le worker, Composer parse le fichier une fois par tâche et renseigne `task_id` → seule cette tâche est construite, ce qui garde le parsing léger.

## Chaîner les flux avec les Assets Airflow

Au lieu d'un bus de messages séparé, on s'appuie sur les **Assets natifs d'Airflow** (le scheduling orienté données, mûri avec Airflow 3) :

- Les **Assets d'entrée** (optionnels) pilotent le scheduling : un flux démarre quand ses entrées sont *rafraîchies*, pas à l'horloge.
- Les **Assets de sortie** sont émis par la **tâche terminale** : terminer le flux les met à jour, ce qui **déclenche automatiquement tout flux aval** schedulé sur ces assets.

Ainsi `customers_daily_ingest` produit `bq://crm/raw/customers`, et n'importe quel flux aval qui le liste en Asset d'entrée démarre tout seul, dès que la donnée est prête. Pas de cron à deviner, pas de glu.

Un détail à voler : l'Asset de sortie est émis par la tâche **terminale**. Avec un contrôle qualité activé, c'est la tâche `check` — donc les flux aval ne se déclenchent qu'une fois la donnée **chargée *et* validée**, jamais sur de la donnée brute non vérifiée.

## Un operator par tâche — sans launcher maison au milieu

La tentation courante : emballer la logique d'ingestion dans un conteneur, le déployer sur un service (Cloud Run ou autre), et faire appeler ce service par le DAG. Ça marche, mais c'est un service de plus à construire, déployer, superviser et faire échouer. À la place, chaque tâche est un unique **operator managé de provider** : `extract` stage la source dans GCS, `load` est un `GCSToBigQueryOperator`, `check` est un `BigQueryCheckOperator`. Une tâche = un operator, la tâche `load` *est* le chargement, et la tâche terminale émet les Assets de sortie. Une pièce mobile en moins.

```
start → extract → load → [check] → end
                           └ la tâche terminale émet les Assets de sortie en cas de succès

[check] n'apparaît que si enable_check est activé
```

## Faire tourner sur Cloud Composer

Deux dossiers, une règle chacun :

- La **librairie partagée** va dans le dossier **`plugins/`** de l'environnement — Composer met `plugins/` sur le PYTHONPATH, donc `from dagbuilders import ...` fonctionne directement.
- Le **fichier DAG de chaque flux** (avec sa config) va dans **`dags/`** — quatre lignes qui construisent le DAG.

Sur **GCP Composer**, les deux sont synchronisés via le **bucket GCS** de l'environnement (`gs://<composer-bucket>/plugins/` et `gs://<composer-bucket>/dags/`), typiquement par la CI/CD. **En local**, le CLI `composer-dev` te donne les mêmes dossiers `plugins/` et `dags/` où déposer la lib et les DAGs. Même structure, même code.

Deux pièges Airflow te mordent en silence — je suis tombé sur les deux en testant sur un Composer local (Airflow 3) :

- **Imports absolus dans la librairie.** Composer importe chaque fichier de `plugins/` individuellement, pas comme un package : un import relatif (`from ..builder import ...`) lève *attempted relative import with no known parent package*. Importe par le nom du package — `from dagbuilders.builder import ...` — ça se résout via le PYTHONPATH quelle que soit la façon dont le fichier est chargé.
- **Le mot « airflow » dans chaque fichier DAG.** Le `safe_mode` d'Airflow ne parse un fichier de `dags/` que s'il contient **à la fois** `"airflow"` et `"dag"`. Un fichier qui se contente d'importer ta lib et d'appeler `.build()` peut ne contenir ni l'un ni l'autre — et Airflow le saute **sans erreur et sans DAG**. Un commentaire d'une ligne (`# Airflow DAG`) suffit.

Tout ce qui précède a été **vérifié sur un vrai environnement Airflow 3** — le build complet du DAG, la tâche de contrôle conditionnelle, et le parse mono-tâche côté worker.

## Le code

Deux petits repos publics, écrits de zéro pour illustrer l'approche :

- **[qguyot-airflow-dag-builders](https://github.com/mithy45/qguyot-airflow-dag-builders)** — la librairie : `DagBuilder`, `IngestionBuilder`, la config auto-validante, un demo exécutable et des tests.
- **[qguyot-airflow-flow-example](https://github.com/mithy45/qguyot-airflow-flow-example)** — un repo de flux exemple : un `flow.json`, un fichier DAG de quatre lignes, le reste généré par la librairie.

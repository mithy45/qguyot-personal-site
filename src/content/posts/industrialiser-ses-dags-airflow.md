---
title: "Industrialiser Airflow : générez vos DAGs depuis une config, ne les écrivez plus à la main"
summary: "Écrire un DAG Airflow à la main pour chaque flux ne passe pas à l'échelle. Une classe mère DagBuilder + un IngestionBuilder transforment une config courte et validée en DAG complet — charger en raw dans une table shardée par date, transformer vers la cible, un unique Asset de sortie nommé d'après le flux, et le SQL gardé dans les transform.sql / check.sql du flux."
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
  "ingestion": {
    "bucket": "landing-zone",
    "glob": "crm/customers/dt=*/*.jsonl",
    "file_format": "NEWLINE_DELIMITED_JSON",
    "target": { "project": "data-platform-{{ env }}", "dataset": "crm", "table": "customers_raw" },
    "sql_params": {
      "target": { "project": "data-platform-{{ env }}", "dataset": "crm", "table": "customers" },
      "source": { "project": "data-platform-{{ env }}", "dataset": "crm", "table": "customers_raw_*" }
    },
    "enable_check": true
  }
}
```

La config est une **dataclass auto-validante** par type de flux : on construit un `IngestionConfig` et il vérifie ses propres exigences immédiatement — un bucket ou une cible de chargement manquante échoue tout de suite, pas à mi-chemin de la construction du DAG. Remarque ce qui **n'y est pas** : aucun Asset de sortie. Un flux ne choisit pas ce qu'il produit — c'est la plateforme qui le décide (voir plus bas). Remarque aussi deux `target` différents : celui de premier niveau est la destination propre de `load_raw` (la plateforme n'y ajoute que la date du run) ; `sql_params` est un dict *séparé*, sans rapport, avec son propre `target`/`source` — injecté dans les tâches SQL **tel quel, sans validation**. Si un flux se trompe dans `sql_params`, c'est le problème du flux ; la config n'impose que ce dont elle a besoin pour construire le DAG. flow.json lui-même est rendu comme un **template Jinja** avant d'être parsé, c'est pourquoi `{{ env }}` fonctionne ci-dessus — il n'y a pas encore de vrai pipeline multi-environnement câblé derrière, donc ça résout toujours à `"dev"`.

```python
@dataclass
class IngestionConfig(DagConfig):          # DagConfig porte name, schedule, input_assets...
    bucket: str = ""                       # bucket GCS source
    glob: str = ""                         # un glob — matché nativement par GCS/BigQuery
    file_format: str = "CSV"
    target: dict = field(default_factory=dict)      # destination propre de load_raw
    sql_params: dict = field(default_factory=dict)  # injecté tel quel dans les tâches SQL
    enable_check: bool = False
    transform_sql: str | None = None       # lu une fois depuis transform.sql
    check_sql: str | None = None           # lu une fois depuis check.sql (si activé)

    def __post_init__(self):
        super().__post_init__()            # valide d'abord les champs communs (name obligatoire)
        missing = [k for k in ("bucket", "glob") if not getattr(self, k)]
        if missing:
            raise ValueError(f"un flux d'ingestion exige {', '.join(missing)}")
        if not all(self.target.get(f) for f in ("project", "dataset", "table")):
            raise ValueError("'target' exige 'project', 'dataset' et 'table'")
        # sql_params n'est pas validé — il est injecté tel quel dans le SQL.
        if not self.transform_sql:
            raise ValueError("transform.sql est obligatoire")
        if self.enable_check and not self.check_sql:
            raise ValueError("enable_check est activé mais le check.sql du flux est absent")
```

## Une classe mère, puis une classe par type de flux

```python
class DagBuilder:                                    # la mère
    @property
    def output_asset(self):
        return Asset(name=self.config.name)          # un seul par DAG, nommé d'après le flux

    @property
    def input_assets(self):
        return [Asset(name=a) for a in self.config.input_assets]  # optionnels, en amont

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
        if task_id == "start":
            # Les Assets d'entrée (optionnels) du flux sont portés par `start` en inlets.
            return EmptyOperator(task_id="start", inlets=self.input_assets)
        if task_id == "end":
            # L'unique Asset de sortie est porté par `end` en outlet — voir plus bas.
            return EmptyOperator(task_id="end", outlets=[self.output_asset])
        return self.make_task(task_id)
```

La **classe mère `DagBuilder`** porte tout ce qui est identique entre types de flux : le DAG (instancié une seule fois), le scheduling orienté données, les tâches `start`/`end`, l'unique Asset de sortie, et surtout le câblage réel (`set_dependencies` applique les arêtes, y compris celles vers `start` et `end`).

Une **classe fille `IngestionBuilder`** déclare ses tâches et ses arêtes comme de la donnée, ce qui les rend **conditionnelles à la config** :

```python
class IngestionBuilder(DagBuilder):
    @property
    def task_ids(self):
        ids = ["load_raw", "transform"]
        if self.config.enable_check:
            ids.append("check")          # une tâche en plus, seulement si activée
        return ids

    def make_task(self, task_id):
        ...  # dispatch vers make_load_raw_task / make_transform_task / make_check_task

    def get_dependencies(self):              # uniquement les arêtes entre ses tâches
        deps = [("load_raw", "transform")]
        if self.config.enable_check:
            deps.append(("transform", "check"))
        return deps
```

La sous-classe ne nomme jamais `start` ni `end`. La mère câble les arêtes internes du type, puis **connecte automatiquement** `start` aux tâches d'entrée (sans amont interne) et les tâches de sortie (sans aval interne) vers `end` — ce boilerplate est écrit une fois, pas dans chaque type.

**Chaque type de flux implémente exactement trois méthodes** — rien de plus :

- une propriété **`task_ids`** — les tâches qu'il apporte (peut dépendre de la config) ;
- **`make_task(task_id)`** — renvoie l'unique operator d'une tâche ;
- **`get_dependencies()`** — les arêtes `(amont, aval)` **entre ses propres tâches** (jamais `start`/`end`).

…plus sa propre **dataclass de config**. Tout le reste est dans la mère : le DAG, les tâches `start`/`end`, l'Asset de sortie, et `set_dependencies()`. `self.make_task(...)` appelle la méthode de la sous-classe (polymorphisme), donc un nouveau type est une petite classe ciblée — pas un nouveau DAG complet.

Et `build()` ne prend aucun argument : il lit toujours `get_parsing_context().task_id`. Sur le scheduler il vaut `None` → tout le DAG. Sur le worker, Composer parse le fichier une fois par tâche et renseigne `task_id` → seule cette tâche est construite, ce qui garde le parsing léger.

## Un seul Asset de sortie — et c'est la plateforme qui le nomme

Un flux ne déclare pas ce qu'il produit. **Chaque DAG émet exactement un Asset de sortie, nommé d'après le `name` du flux, et la mère le place sur la tâche `end`.** C'est une contrainte volontaire : un flux = un produit, identifié de façon cohérente, impossible à oublier, à mal nommer ou à émettre en double.

Il y a une subtilité dans le code ci-dessus. `end` est un `EmptyOperator` — et le scheduler d'Airflow *fast-tracke* normalement les operators vides directement en succès sans les exécuter, ce qui sauterait l'événement d'Asset. Mais ce raccourci ne s'applique qu'à un operator vide **sans outlets**. Donne un outlet à `end` et il s'exécute vraiment et émet. L'unique Asset de sortie atterrit donc exactement une fois, tout à la fin, seulement après que tout l'amont (y compris le contrôle qualité) a réussi.

## Chaîner les flux avec les Assets Airflow

Cet Asset de sortie est ce qui relie les flux — pas de bus de messages séparé, juste les **Assets natifs d'Airflow** (le scheduling orienté données, mûri avec Airflow 3) :

- Les **Assets d'entrée** (optionnels, et les seuls Assets qu'un flux configure) pilotent le scheduling : un flux démarre quand ses entrées sont *rafraîchies*, pas à l'horloge. La mère les déclare aussi comme `inlets` sur la tâche `start` — le lineage du DAG montre ainsi, symétriquement, les Assets consommés sur `start` et celui produit sur `end`.
- L'**Asset de sortie** est émis par `end` : terminer le flux le met à jour, ce qui **déclenche automatiquement tout flux aval** schedulé dessus.

Ainsi `customers_daily_ingest` produit l'Asset `customers_daily_ingest`, et n'importe quel flux aval qui le liste en Asset d'entrée démarre tout seul, une fois la donnée chargée et validée. Pas de cron à deviner, pas de glu.

## Un operator par tâche — et le SQL vit dans le repo

Chaque tâche est un unique **operator managé de provider** : `load_raw` charge les fichiers globés dans une table raw **shardée par date** avec `GCSToBigQueryOperator`, `transform` exécute le `transform.sql` du flux en `INSERT INTO` la cible avec `BigQueryInsertJobOperator`, et `check` (optionnel) vérifie le résultat avec `BigQueryCheckOperator`. Pas de conteneur maison, pas de service de plus à déployer et superviser — une tâche, un operator.

Le SQL n'est **pas** codé en dur dans le builder. Il vit dans le **`transform.sql`** du flux (et le **`check.sql`** quand le check est activé), à côté de son `flow.json`, et la config *exige que `transform.sql` existe*. Les équipes possèdent leur logique comme du SQL clair dans leur repo.

Chaque flux est un **dossier** — son `flow.json`, son `transform.sql` (et `check.sql`) et le fichier DAG voyagent ensemble — donc sur Composer ils atterrissent dans `dags/<flux>/` et les chemins se résolvent toujours. Le SQL est **lu une seule fois**, à la construction de la config, et gardé en mémoire ; le builder lui-même n'ouvre aucun fichier, donc la construction des tâches (y compris le parse mono-tâche côté worker) ne refait aucune I/O.

```
Assets d'entrée
      │
      ▼
    start
      │
      ▼
  load_raw
      │
      ▼
  transform
      │
      ▼
   [check]
      │
      ▼
     end
      │
      ▼
 Asset de sortie
```

- **Assets d'entrée** *(optionnels)* — les Assets amont que le flux consomme ; ils arrivent en `inlets` sur `start` et pilotent le scheduling data-aware.
- **load_raw** — charge les fichiers globés dans une table raw shardée par date.
- **transform** — exécute le `transform.sql` du flux (un `INSERT INTO` la cible).
- **[check]** — n'apparaît que si `enable_check` est activé ; exécute le `check.sql` du flux.
- **Asset de sortie** — l'unique Asset, nommé d'après le flux, émis par `end` en `outlet`.

## La politique de ressources, déclarée une fois par flux

Rien de ce qui précède ne dit *quelle part* de l'environnement un flux peut consommer. Ça vit dans un bloc `resources` de la même config — et la mère l'applique à tout le DAG, donc aucune tâche ne le répète :

```json
"resources": {
  "pool": "heavy_pool",
  "priority_weight": 10,
  "weight_rule": "absolute",
  "max_active_runs": 1
}
```

`pool`, `priority_weight`, `weight_rule` et `queue` passent par les `default_args` du DAG, donc chaque tâche — bookends compris — en hérite ; `max_active_tasks` et `max_active_runs` plafonnent le DAG lui-même. Tout ce qu'un flux omet garde le défaut Airflow. Boxer un flux gourmand dans un petit pool, c'est un bloc de quatre lignes, pas une modif tâche par tâche. (Le *pourquoi* de ces réglages — pools, priorités, déport — fait l'objet d'un article dédié : [Un DAG gourmand ne doit pas affamer les autres](https://mithy45.github.io/qguyot-personal-site/fr/blog/gerer-les-ressources-airflow/).)

## Faire tourner sur Cloud Composer

Deux dossiers, une règle chacun :

- La **librairie partagée** va dans le dossier **`plugins/`** de l'environnement — Composer met `plugins/` sur le PYTHONPATH, donc `from dagbuilders import ...` fonctionne directement.
- **Chaque flux est un dossier** (son fichier DAG + `flow.json` + `transform.sql`, plus `check.sql` si le check est activé) et va dans **`dags/`** sous la forme `dags/<flux>/` — les fichiers voyagent ensemble, donc la config peut lire son SQL au parse.

Sur **GCP Composer**, les deux sont synchronisés via le **bucket GCS** de l'environnement (`gs://<composer-bucket>/plugins/` et `gs://<composer-bucket>/dags/`), typiquement par la CI/CD. **En local**, le CLI `composer-dev` te donne les mêmes dossiers `plugins/` et `dags/` où déposer la lib et les DAGs. Même structure, même code.

Deux pièges Airflow te mordent en silence — je suis tombé sur les deux en testant sur un Composer local (Airflow 3) :

- **Imports absolus dans la librairie.** Composer importe chaque fichier de `plugins/` individuellement, pas comme un package : un import relatif (`from ..builder import ...`) lève *attempted relative import with no known parent package*. Importe par le nom du package — `from dagbuilders.builder import ...` — ça se résout via le PYTHONPATH quelle que soit la façon dont le fichier est chargé.
- **Le mot « airflow » dans chaque fichier DAG.** Le `safe_mode` d'Airflow ne parse un fichier de `dags/` que s'il contient **à la fois** `"airflow"` et `"dag"`. Un fichier qui se contente d'importer ta lib et d'appeler `.build()` peut ne contenir ni l'un ni l'autre — et Airflow le saute **sans erreur et sans DAG**. Un commentaire d'une ligne (`# Airflow DAG`) suffit.

Tout ce qui précède a été **vérifié sur un vrai environnement Airflow 3** — le build complet du DAG (`load_raw → transform → [check]`), l'unique Asset de sortie sur `end`, le SQL lu une seule fois en mémoire, et le parse mono-tâche côté worker.

## Le code

Deux petits repos publics, écrits de zéro pour illustrer l'approche :

- **[qguyot-airflow-dag-builders](https://github.com/mithy45/qguyot-airflow-dag-builders)** — la librairie : `DagBuilder`, `IngestionBuilder`, la config auto-validante et des tests.
- **[qguyot-orders-ingestion](https://github.com/mithy45/qguyot-orders-ingestion)** — un flux d'ingestion exemple : un `flow.json` (qui exploite les paramètres DAG supplémentaires — `max_active_tasks`, `resources`, `input_assets`…), son `transform.sql` et son `check.sql`, **aucun Python** — le DAG est généré depuis la config par la CI/CD de la plateforme.

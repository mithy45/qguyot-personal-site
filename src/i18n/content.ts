export type Lang = "en" | "fr";

export const languages: Lang[] = ["en", "fr"];

type Capability = { title: string; body: string };
type Experience = {
  company: string;
  role: string;
  contract: string;
  period: string;
  location: string;
  bullets: string[];
};
type Education = { school: string; degree: string; period: string };

type Content = {
  htmlLang: string;
  metaDescription: string;
  nav: { whatIDo: string; experience: string; blog: string; about: string; contact: string };
  hero: { kicker: string; title: string; stack: string; cta1: string; cta2: string };
  sections: {
    whatIDoTitle: string;
    whatIDoLede: string;
    capLink: string;
    certificationsTitle: string;
    experienceTitle: string;
    educationTitle: string;
    blogTitle: string;
    blogEmpty: string;
    contactTitle: string;
    contactBody: string;
  };
  capabilities: Capability[];
  certifications: string[];
  experiences: Experience[];
  education: Education[];
  about: {
    title: string;
    lede: string;
    p1: string;
    p2Html: string;
    whatTitle: string;
    whatList: string[];
    closing: string;
    linkBackground: string;
  };
  blog: { title: string; heading: string; lede: string; back: string };
  footer: string;
};

export const content: Record<Lang, Content> = {
  en: {
    htmlLang: "en",
    metaDescription: "Quentin Guyot — Data Architect & Data Engineer GCP, 3x GCP Certified.",
    nav: { whatIDo: "What I do", experience: "Experience", blog: "Blog", about: "About", contact: "Contact" },
    hero: {
      kicker: "Data Architect · Data Engineer · GCP · Paris",
      title: "Reliable, automated, maintainable data pipelines.",
      stack: "BigQuery · Airflow · Dataform · Dataflow · Terraform",
      cta1: "See my background ↓",
      cta2: "LinkedIn",
    },
    sections: {
      whatIDoTitle: "What I do",
      whatIDoLede: "Where I'm most useful.",
      capLink: "See it in practice →",
      certificationsTitle: "Certifications",
      experienceTitle: "Experience",
      educationTitle: "Education",
      blogTitle: "Blog",
      blogEmpty: "Articles coming soon.",
      contactTitle: "Contact",
      contactBody: "An opportunity, a Data/GCP question, or just want to chat? The easiest way to reach me is on LinkedIn.",
    },
    capabilities: [
      {
        title: "Self-service data patterns",
        body: "I design and architect patterns that product teams reuse on their own. Example: an Airflow library that generates a full DAG from a single configuration repository — one repo = one use of a pattern. Teams ship their data flows without rewriting the plumbing, and standardization is guaranteed by construction.",
      },
      {
        title: "Migrations & modernization",
        body: "Moving a stack or a fleet of pipelines one step at a time, tests first, old and new running side by side. From SQL run directly in BigQuery to Dataform, from Airflow pipelines to a standardized Airflow 3 architecture.",
      },
      {
        title: "Event-driven data platforms",
        body: "Continuous ingestion and processing at scale: change data capture (CDC) with Datastream, batch and streaming pipelines in Java / Apache Beam on Dataflow, history kept and replayable in BigQuery.",
      },
      {
        title: "Orchestration & reliability",
        body: "Long-running processing as code: Cloud Composer orchestrating Dataform, Cloud Run Jobs and Dataflow, with integration and non-regression tests (Cucumber), monitoring and recovery. The goal: pipelines that run unattended.",
      },
    ],
    certifications: [
      "Professional Cloud Architect",
      "Professional Data Engineer",
      "Associate Cloud Engineer",
    ],
    experiences: [
      {
        company: "SFEIR",
        role: "Data Engineer GCP",
        contract: "Permanent",
        period: "Jul. 2026 — present",
        location: "Paris · Hybrid",
        bullets: ["Data engineering on Google Cloud."],
      },
      {
        company: "Devoteam | Google Cloud Partner",
        role: "Data Engineer GCP",
        contract: "Permanent",
        period: "Mar. 2025 — Jul. 2026",
        location: "Paris · Hybrid",
        bullets: [
          "Long-term assignment at a major international retail group: modernizing and industrializing data flows on GCP.",
          "Migrated several pipelines to a Dataform architecture, replacing SQL run directly in BigQuery.",
          "Designed an Airflow library (Airflow 3 compatible) that automatically generates DAGs from configuration files.",
          "Built batch pipelines in Java / Apache Beam, deployed on Dataflow.",
          "Integration and non-regression tests with Cucumber on APIs served by Cloud Run Jobs.",
          "Cloud Composer workflows integrating Dataform, Cloud Run Jobs and Dataflow; GCP infrastructure managed with Terraform.",
        ],
      },
      {
        company: "Veolia Water Information Systems",
        role: "Data Engineer",
        contract: "Apprenticeship",
        period: "Sep. 2021 — Aug. 2024",
        location: "Île-de-France · Hybrid",
        bullets: [
          "Developed and maintained pipelines to enrich, transform and compute business indicators.",
          "Set up tracking and monitoring across the whole data chain.",
          "Built a Data Lineage visualization app to explore dependencies between tables.",
          "Automated the feeding of the Data Galaxy catalog from lineage information.",
          "Deployed and maintained GCP applications and infrastructure.",
        ],
      },
    ],
    education: [
      { school: "EPITA — Graduate School of Engineering", degree: "Master's in Computer Engineering (EXPERT degree) · Web & Multimedia Development", period: "2021 — 2024 · work-study" },
      { school: "Université du Littoral Côte d'Opale", degree: "Two-year technical degree (DUT), Computer Science", period: "2019 — 2021" },
    ],
    about: {
      title: "Quentin Guyot",
      lede: "Data Architect & Data Engineer specialized in Google Cloud, 4+ years of experience, 3× GCP certified.",
      p1: "I have a particular interest in designing data pipelines that are reliable, automated and easy to maintain. I enjoy work where technology helps simplify processing, automate tasks and improve how data is used.",
      p2Html: "An engineer by training (EPITA, after a technical degree in computer science), I come from development and have written a lot of code: that foundation lets me go from the SQL pipeline all the way to the Java / Apache Beam library or the internal tool, infrastructure included. In practice I work mostly with <strong>BigQuery</strong>, <strong>Airflow / Cloud Composer</strong>, <strong>Dataform</strong> and <strong>Dataflow</strong>, all tooled with Terraform and CI/CD.",
      whatTitle: "What I work on",
      whatList: [
        "<strong>Data Engineering</strong> — designing and building data pipelines.",
        "<strong>Orchestration</strong> — Airflow / Cloud Composer and workflow automation.",
        "<strong>Modernization</strong> — migrating and evolving data architectures.",
        "<strong>Industrialization</strong> — reusable solutions and standardized practices.",
        "<strong>Cloud & Infrastructure</strong> — GCP, Terraform and CI/CD.",
        "<strong>Quality</strong> — tests, monitoring and hardening of processing.",
        "<strong>Data & Applications</strong> — building tools around lineage and data.",
      ],
      closing: "I particularly enjoy projects where you have to understand a need, build a simple and robust solution, then make it reusable and easy to maintain.",
      linkBackground: "See my background",
    },
    blog: { title: "Blog", heading: "Articles", lede: "Field notes on data engineering, GCP and flow industrialization.", back: "← Blog" },
    footer: "Data Architect & Data Engineer GCP.",
  },

  fr: {
    htmlLang: "fr",
    metaDescription: "Quentin Guyot — Data Architect & Data Engineer GCP, 3x certifié GCP.",
    nav: { whatIDo: "Expertise", experience: "Parcours", blog: "Blog", about: "À propos", contact: "Contact" },
    hero: {
      kicker: "Data Architect · Data Engineer · GCP · Paris",
      title: "Pipelines de données fiables, automatisés, maintenables.",
      stack: "BigQuery · Airflow · Dataform · Dataflow · Terraform",
      cta1: "Voir mon parcours ↓",
      cta2: "LinkedIn",
    },
    sections: {
      whatIDoTitle: "Ce que je fais",
      whatIDoLede: "Là où je suis le plus utile.",
      capLink: "Voir en pratique →",
      certificationsTitle: "Certifications",
      experienceTitle: "Expériences",
      educationTitle: "Formation",
      blogTitle: "Blog",
      blogEmpty: "Articles à venir.",
      contactTitle: "Contact",
      contactBody: "Une opportunité, une question Data/GCP, ou juste l'envie d'échanger ? Le plus simple est de me joindre sur LinkedIn.",
    },
    capabilities: [
      {
        title: "Patterns data en self-service",
        body: "Je conçois et architecture des patterns que les équipes produit réutilisent en autonomie. Exemple : une librairie Airflow qui génère un DAG complet à partir d'un simple repository de configuration — un repo = un usage d'un pattern. Les équipes livrent leurs flux sans réécrire la plomberie, et la standardisation est garantie par construction.",
      },
      {
        title: "Migrations & modernisation",
        body: "Déplacer une stack ou une fleet de pipelines un pas à la fois, tests d'abord, l'ancien et le nouveau côte à côte. Du SQL exécuté dans BigQuery vers Dataform, de pipelines Airflow vers une architecture standardisée compatible Airflow 3.",
      },
      {
        title: "Plateformes de données orientées événements",
        body: "Ingestion continue et traitements à l'échelle : capture de changements (CDC) avec Datastream, pipelines batch et streaming en Java / Apache Beam sur Dataflow, historique conservé et rejouable dans BigQuery.",
      },
      {
        title: "Orchestration & fiabilité",
        body: "Des traitements longs comme du code : Cloud Composer orchestrant Dataform, Cloud Run Jobs et Dataflow, avec tests d'intégration et de non-régression (Cucumber), supervision et reprise. L'objectif : des chaînes qui tournent sans surveillance.",
      },
    ],
    certifications: [
      "Professional Cloud Architect",
      "Professional Data Engineer",
      "Associate Cloud Engineer",
    ],
    experiences: [
      {
        company: "SFEIR",
        role: "Data Engineer GCP",
        contract: "CDI",
        period: "juil. 2026 — aujourd'hui",
        location: "Paris · Hybride",
        bullets: ["Data Engineering sur Google Cloud."],
      },
      {
        company: "Devoteam | Google Cloud Partner",
        role: "Data Engineer GCP",
        contract: "CDI",
        period: "mars 2025 — juil. 2026",
        location: "Paris · Hybride",
        bullets: [
          "Mission longue chez un grand groupe retail international : modernisation et industrialisation des flux Data sur GCP.",
          "Migration de plusieurs pipelines vers une architecture Dataform, en remplacement de traitements SQL exécutés directement dans BigQuery.",
          "Conception d'une librairie Airflow (compatible Airflow 3) générant automatiquement des DAGs à partir de fichiers de configuration.",
          "Développement de pipelines Batch en Java / Apache Beam, déployés sur Dataflow.",
          "Tests d'intégration et de non-régression avec Cucumber sur des APIs portées par des Cloud Run Jobs.",
          "Workflows Cloud Composer intégrant Dataform, Cloud Run Jobs et Dataflow ; infrastructure GCP gérée en Terraform.",
        ],
      },
      {
        company: "Veolia Water Information Systems",
        role: "Data Engineer",
        contract: "Alternance",
        period: "sept. 2021 — août 2024",
        location: "Île-de-France · Hybride",
        bullets: [
          "Développement et maintenance de pipelines pour l'enrichissement, la transformation et le calcul d'indicateurs métiers.",
          "Suivi et supervision des traitements sur l'ensemble de la chaîne Data.",
          "Développement d'une application de visualisation du Data Lineage pour explorer les dépendances entre tables.",
          "Alimentation automatique du catalogue Data Galaxy à partir des informations de lineage.",
          "Déploiement et maintenance des applications et de l'infrastructure GCP.",
        ],
      },
    ],
    education: [
      { school: "EPITA — Grande École d'ingénieurs", degree: "Master en ingénierie informatique (titre EXPERT) · Développement Web & Multimédia", period: "2021 — 2024 · en alternance" },
      { school: "Université du Littoral Côte d'Opale", degree: "DUT Informatique", period: "2019 — 2021" },
    ],
    about: {
      title: "Quentin Guyot",
      lede: "Data Architect & Data Engineer spécialisé sur Google Cloud, 4+ ans d'expérience, 3× certifié GCP.",
      p1: "J'ai un intérêt particulier pour la conception de pipelines de données fiables, automatisés et faciles à maintenir. J'aime travailler sur des sujets où la technique permet de simplifier les traitements, d'automatiser les tâches et d'améliorer la façon dont les données sont exploitées.",
      p2Html: "Ingénieur de formation (EPITA, après un DUT Informatique), je viens du développement et j'ai beaucoup codé : c'est ce socle qui me permet d'aller du pipeline SQL jusqu'à la librairie Java / Apache Beam ou l'outil interne, en passant par l'infrastructure. Concrètement, je travaille surtout avec <strong>BigQuery</strong>, <strong>Airflow / Cloud Composer</strong>, <strong>Dataform</strong> et <strong>Dataflow</strong>, le tout outillé en Terraform et CI/CD.",
      whatTitle: "Ce sur quoi je travaille",
      whatList: [
        "<strong>Data Engineering</strong> — conception et développement de pipelines de données.",
        "<strong>Orchestration</strong> — Airflow / Cloud Composer et automatisation des workflows.",
        "<strong>Modernisation</strong> — migration et évolution d'architectures Data.",
        "<strong>Industrialisation</strong> — solutions réutilisables et standardisation des pratiques.",
        "<strong>Cloud & Infrastructure</strong> — GCP, Terraform et CI/CD.",
        "<strong>Qualité</strong> — tests, supervision et fiabilisation des traitements.",
        "<strong>Data & Applications</strong> — développement d'outils autour du lineage et des données.",
      ],
      closing: "J'apprécie particulièrement les projets où il faut comprendre un besoin, construire une solution simple et robuste, puis la rendre réutilisable et facile à maintenir.",
      linkBackground: "Voir mon parcours",
    },
    blog: { title: "Blog", heading: "Articles", lede: "Notes de terrain sur la data engineering, GCP et l'industrialisation des flux.", back: "← Blog" },
    footer: "Data Architect & Data Engineer GCP.",
  },
};

/** Build a URL under the site base for a given language and logical path (no leading slash). */
export function localizedUrl(base: string, lang: Lang, path = ""): string {
  const prefix = lang === "en" ? base : `${base}fr/`;
  return `${prefix}${path}`;
}

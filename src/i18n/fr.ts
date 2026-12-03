import type { Content } from "./types";

export const fr: Content = {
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
    whatIDoTitle: "Mon expertise",
    whatIDoLede: "Le travail que je fais le mieux.",
    capLink: "Concrètement →",
    certificationsTitle: "Certifications",
    experienceTitle: "Où j'ai travaillé",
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
    { badge: "certs/professional-cloud-architect.png", alt: "Google Cloud — Professional Cloud Architect" },
    { badge: "certs/professional-data-engineer.png", alt: "Google Cloud — Professional Data Engineer" },
    { badge: "certs/associate-cloud-engineer.png", alt: "Google Cloud — Associate Cloud Engineer" },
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
};

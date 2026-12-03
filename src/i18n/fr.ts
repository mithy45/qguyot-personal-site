import type { Content } from "./types";

export const fr: Content = {
  htmlLang: "fr",
  metaDescription: "Quentin Guyot — Data Architect & Data Engineer GCP, 3x certifié GCP.",
  nav: { whatIDo: "Expertise", blog: "Blog", about: "À propos", contact: "Contact" },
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
    contactBody: "Une opportunité, une question Data/GCP, ou juste l'envie d'échanger ? Joignez-moi via l'un des liens ci-dessous.",
    caseStudyLink: "Lire l'étude de cas →",
  },
  caseStudies: {
    title: "Études de cas",
    heading: "Études de cas",
    lede: "Le contexte, les décisions d'architecture, le résultat.",
    back: "← Études de cas",
    empty: "Études de cas à venir.",
  },
  capabilities: [
    {
      title: "Patterns data en self-service",
      body: "Je conçois et architecture des patterns que les équipes produit réutilisent en autonomie. Exemple : une librairie Airflow qui génère un DAG complet à partir d'un simple repository de configuration — un repo = un usage d'un pattern. Les équipes livrent leurs flux sans réécrire la plomberie, et la standardisation est garantie par construction.",
      href: "case-studies/dataform-pattern",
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
    title: "À propos",
    tagline: "Des pipelines de données fiables, du prototype à la production.",
    p1: "Je suis Data Architect & Data Engineer spécialisé sur Google Cloud, avec 4+ ans d'expérience et trois certifications GCP. Je conçois des pipelines de données fiables, automatisés et faciles à maintenir.",
    p2Html: "Ingénieur de formation (EPITA, après un DUT Informatique), je viens du développement et j'ai beaucoup codé : c'est ce socle qui me permet d'aller du pipeline SQL jusqu'à la librairie Java / Apache Beam ou l'outil interne, en passant par l'infrastructure. Je travaille surtout avec <strong>BigQuery</strong>, <strong>Airflow / Cloud Composer</strong>, <strong>Dataform</strong> et <strong>Dataflow</strong>, outillés en Terraform et CI/CD.",
    closing: "J'aime les projets où il faut comprendre un besoin, construire une solution simple et robuste, puis la rendre réutilisable et facile à maintenir.",
  },
  timeline: [
    {
      period: "2026 — aujourd'hui",
      company: "SFEIR",
      role: "Data Engineer GCP",
      description: "Data engineering sur Google Cloud.",
    },
    {
      period: "2025 — 2026",
      company: "Devoteam",
      role: "Data Engineer GCP",
      description: "Mission chez Sephora : modernisation et industrialisation des flux Data sur GCP — migration vers Dataform, librairie Airflow de génération de DAGs, pipelines batch en Java / Apache Beam sur Dataflow.",
      clientLogo: "logos/sephora.svg",
      clientName: "Sephora",
      caseStudyUrl: "case-studies/dataform-pattern",
    },
    {
      period: "2021 — 2024",
      company: "Veolia Water Information Systems",
      role: "Data Engineer",
      description: "Pipelines de données, supervision de la chaîne et outil de Data Lineage alimentant le catalogue — sur GCP, en alternance pendant 3 ans.",
    },
  ],
  blog: { title: "Blog", heading: "Articles", lede: "Notes de terrain sur la data engineering, GCP et l'industrialisation des flux.", back: "← Blog", seeAll: "Voir tous les articles →" },
  footer: "Data Architect & Data Engineer GCP.",
};

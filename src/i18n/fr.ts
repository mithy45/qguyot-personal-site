import type { Content } from "./types";

export const fr: Content = {
  htmlLang: "fr",
  metaDescription: "Data Architect & Data Engineer spécialisé sur Google Cloud — des pipelines de données fiables et automatisés sur BigQuery, Airflow, Dataform et Dataflow. 3× certifié GCP, à Paris.",
  nav: { whatIDo: "Expertise", blog: "Blog", about: "À propos", contact: "Contact" },
  hero: {
    kicker: "Data Architect · Data Engineer · GCP · Paris",
    title: "Des plateformes data fiables jusqu'en production.",
    pitch: "Des pipelines fiables et automatisés — du modèle SQL au job Beam, infrastructure comprise.",
    stackLabel: "Stack principale",
    stack: "BigQuery · Airflow · Dataform · Dataflow · Terraform",
    cta1: "Voir mon parcours",
    cta2: "LinkedIn",
    ctaContact: "Me contacter",
  },
  sections: {
    whatIDoTitle: "Mon expertise",
    whatIDoLede: "Là où j'apporte le plus de valeur.",
    trustedBy: "Expérience chez",
    capLink: "Concrètement →",
    certificationsTitle: "Certifications",
    experienceTitle: "Où j'ai travaillé",
    educationTitle: "Formation",
    blogTitle: "Blog",
    blogEmpty: "Articles à venir.",
    contactTitle: "Contact",
    contactBody: "Ouvert aux opportunités et aux missions de conseil autour des plateformes data. Une question Data/GCP, ou juste l'envie d'échanger ? Parlons-en.",
    writeupLink: "Lire l'article →",
  },
  capabilities: [
    {
      title: "Industrialisation",
      body: "Des fondations partagées que les équipes produit réutilisent en autonomie : une équipe décrit son flux dans une simple config et obtient un pipeline complet, prêt pour la production — construit une fois, maintenu pour tous. Standardisation par construction, aucune plomberie à réécrire.",
      href: "blog/industrialiser-ses-dags-airflow",
    },
    {
      title: "Migrations & modernisation",
      body: "Déplacer une stack, un entrepôt ou une fleet de pipelines un pas à la fois — tests d'abord, l'ancien et le nouveau côte à côte, pour que rien ne casse en production.",
    },
    {
      title: "Plateformes de données orientées événements",
      body: "Des flux qui démarrent quand leurs entrées sont réellement prêtes et annoncent ce qu'ils produisent — les pipelines s'enchaînent d'eux-mêmes, l'aval travaille sur de la donnée fraîche, et l'historique peut être rejoué.",
    },
    {
      title: "Orchestration & fiabilité",
      body: "Des traitements longs comme du code : planifiés, supervisés, avec reprise sur erreur, et des tests qui attrapent une régression avant la production. L'objectif : des chaînes qui tournent sans surveillance.",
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
    },
    {
      period: "2021 — 2024",
      company: "Veolia Water Information Systems",
      role: "Data Engineer",
      description: "Pipelines de données, supervision de la chaîne et outil de Data Lineage alimentant le catalogue — sur GCP, en alternance pendant 3 ans.",
    },
  ],
  blog: { title: "Blog", heading: "Articles", lede: "Notes de terrain sur la data engineering, GCP et l'industrialisation des flux.", back: "← Blog", seeAll: "Voir tous les articles →", readMore: "Lire l'article →" },
  footer: "Data Architect & Data Engineer GCP.",
};

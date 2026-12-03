import type { Content } from "./types";

export const en: Content = {
  htmlLang: "en",
  metaDescription: "Quentin Guyot — Data Architect & Data Engineer GCP, 3x GCP Certified.",
  nav: { whatIDo: "Expertise", blog: "Blog", about: "About", contact: "Contact" },
  hero: {
    kicker: "Data Architect · Data Engineer · GCP · Paris",
    title: "Reliable, automated, maintainable data pipelines.",
    stack: "BigQuery · Airflow · Dataform · Dataflow · Terraform",
    cta1: "See my background ↓",
    cta2: "LinkedIn",
  },
  sections: {
    whatIDoTitle: "My focus",
    whatIDoLede: "The work I do best.",
    capLink: "Concretely →",
    certificationsTitle: "Certifications",
    experienceTitle: "Where I've worked",
    educationTitle: "Education",
    blogTitle: "Blog",
    blogEmpty: "Articles coming soon.",
    contactTitle: "Contact",
    contactBody: "An opportunity, a Data/GCP question, or just want to chat? Reach me through any of the links below.",
    caseStudyLink: "Read the case study →",
  },
  caseStudies: {
    title: "Case studies",
    heading: "Case studies",
    lede: "The context, the design decisions, the outcome.",
    back: "← Case studies",
    empty: "Case studies coming soon.",
  },
  capabilities: [
    {
      title: "Self-service data patterns",
      body: "I design and architect patterns that product teams reuse on their own. Example: an Airflow library that generates a full DAG from a single configuration repository — one repo = one use of a pattern. Teams ship their data flows without rewriting the plumbing, and standardization is guaranteed by construction.",
      href: "case-studies/dataform-pattern",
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
    { badge: "certs/professional-cloud-architect.png", alt: "Google Cloud — Professional Cloud Architect" },
    { badge: "certs/professional-data-engineer.png", alt: "Google Cloud — Professional Data Engineer" },
    { badge: "certs/associate-cloud-engineer.png", alt: "Google Cloud — Associate Cloud Engineer" },
  ],
  about: {
    title: "About",
    tagline: "Reliable data pipelines, from prototype to production.",
    p1: "I'm a Data Architect & Data Engineer specialized in Google Cloud, with 4+ years of experience and three GCP certifications. I design data pipelines that are reliable, automated and easy to maintain.",
    p2Html: "An engineer by training (EPITA, after a technical degree in computer science), I come from development and have written a lot of code: that foundation lets me go from the SQL pipeline all the way to the Java / Apache Beam library or the internal tool, infrastructure included. I work mostly with <strong>BigQuery</strong>, <strong>Airflow / Cloud Composer</strong>, <strong>Dataform</strong> and <strong>Dataflow</strong>, tooled with Terraform and CI/CD.",
    closing: "I enjoy projects where you understand a need, build a simple and robust solution, then make it reusable and easy to maintain.",
  },
  timeline: [
    {
      period: "2026 — present",
      company: "SFEIR",
      role: "Data Engineer GCP",
      description: "Data engineering on Google Cloud.",
    },
    {
      period: "2025 — 2026",
      company: "Devoteam",
      role: "Data Engineer GCP",
      description: "Assignment at Sephora: modernizing and industrializing data flows on GCP — a migration to Dataform, an Airflow DAG-factory library, and batch pipelines in Java / Apache Beam on Dataflow.",
      clientLogo: "logos/sephora.svg",
      clientName: "Sephora",
      caseStudyUrl: "case-studies/dataform-pattern",
    },
    {
      period: "2021 — 2024",
      company: "Veolia Water Information Systems",
      role: "Data Engineer",
      description: "Data pipelines, monitoring across the chain, and a Data Lineage tool feeding the data catalog — on GCP, in a 3-year apprenticeship.",
    },
  ],
  blog: { title: "Blog", heading: "Articles", lede: "Field notes on data engineering, GCP and flow industrialization.", back: "← Blog", seeAll: "See all articles →" },
  footer: "Data Architect & Data Engineer GCP.",
};

import type { Content } from "./types";

export const en: Content = {
  htmlLang: "en",
  metaDescription: "Quentin Guyot — Data Architect & Data Engineer GCP, 3x GCP Certified.",
  nav: { whatIDo: "Expertise", experience: "Experience", blog: "Blog", about: "About", contact: "Contact" },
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
    { badge: "certs/professional-cloud-architect.png", alt: "Google Cloud — Professional Cloud Architect" },
    { badge: "certs/professional-data-engineer.png", alt: "Google Cloud — Professional Data Engineer" },
    { badge: "certs/associate-cloud-engineer.png", alt: "Google Cloud — Associate Cloud Engineer" },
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
};

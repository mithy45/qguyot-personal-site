import type { Content } from "./types";

export const en: Content = {
  htmlLang: "en",
  metaDescription: "Data Architect & Data Engineer specialized in Google Cloud — reliable, automated data pipelines on BigQuery, Airflow, Dataform and Dataflow. 3× GCP certified, based in Paris.",
  nav: { whatIDo: "Expertise", blog: "Blog", about: "About", contact: "Contact" },
  hero: {
    kicker: "Data Architect · Data Engineer · GCP · Paris",
    title: "Data platforms your team can trust in production.",
    pitch: "Reliable, automated pipelines — from the SQL model to the Beam job, infrastructure included.",
    stackLabel: "Core stack",
    stack: "BigQuery · Airflow · Dataform · Dataflow · Terraform",
    cta1: "See my background",
    cta2: "LinkedIn",
    ctaContact: "Get in touch",
  },
  sections: {
    whatIDoTitle: "My focus",
    whatIDoLede: "Where I create the most value.",
    trustedBy: "Experience with",
    capLink: "Concretely →",
    certificationsTitle: "Certifications",
    experienceTitle: "Where I've worked",
    educationTitle: "Education",
    blogTitle: "Blog",
    blogEmpty: "Articles coming soon.",
    contactTitle: "Contact",
    contactBody: "Open to new opportunities and consulting work on data platforms. A Data/GCP question, or just want to chat? Let's talk.",
    writeupLink: "Read the write-up →",
  },
  capabilities: [
    {
      title: "Industrialization",
      body: "Shared foundations that product teams reuse on their own: a team describes its data flow in a simple config and gets a full, production-grade pipeline — built once, kept up to date for everyone. Standardization by construction, no plumbing to rewrite.",
      href: "blog/industrializing-airflow-dag-builders",
    },
    {
      title: "Migrations & modernization",
      body: "Moving a stack, a warehouse or a fleet of pipelines one step at a time — tests first, the old and the new running side by side, so nothing breaks in production.",
    },
    {
      title: "Event-driven data platforms",
      body: "Data flows that start when their inputs are actually ready and announce what they produce — so pipelines chain themselves, downstream work runs on fresh data, and history can be replayed.",
    },
    {
      title: "Orchestration & reliability",
      body: "Long-running data processing as code: scheduled, monitored, with retries and recovery, and tests that catch a regression before production. The goal: pipelines that run unattended.",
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
    },
    {
      period: "2021 — 2024",
      company: "Veolia Water Information Systems",
      role: "Data Engineer",
      description: "Data pipelines, monitoring across the chain, and a Data Lineage tool feeding the data catalog — on GCP, in a 3-year apprenticeship.",
    },
  ],
  blog: { title: "Blog", heading: "Articles", lede: "Field notes on data engineering, GCP and flow industrialization.", back: "← Blog", seeAll: "See all articles →", readMore: "Read article →" },
  footer: "Data Architect & Data Engineer GCP.",
};

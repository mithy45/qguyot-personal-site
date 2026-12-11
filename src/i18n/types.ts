export type Lang = "en" | "fr";

export type Capability = { title: string; body: string; href?: string };

export type Certification = { badge: string; alt: string };

export type TimelineEntry = {
  period: string;
  company: string;
  role: string;
  description: string;
  clientLogo?: string;
  clientName?: string;
};

export type Content = {
  htmlLang: string;
  metaDescription: string;
  nav: { whatIDo: string; blog: string; about: string; contact: string };
  hero: { kicker: string; title: string; pitch: string; stackLabel: string; stack: string; cta1: string; cta2: string; ctaContact: string; yearsValue: string; yearsLabel: string; certsValue: string; certsLabel: string; articlesLabel: string };
  sections: {
    whatIDoTitle: string;
    whatIDoLede: string;
    trustedBy: string;
    capLink: string;
    certificationsTitle: string;
    experienceTitle: string;
    educationTitle: string;
    blogTitle: string;
    blogEmpty: string;
    contactTitle: string;
    contactBody: string;
    writeupLink: string;
  };
  capabilities: Capability[];
  certifications: Certification[];
  about: {
    title: string;
    tagline: string;
    p1: string;
    p2Html: string;
    closing: string;
  };
  timeline: TimelineEntry[];
  blog: { title: string; heading: string; lede: string; back: string; seeAll: string; readMore: string };
  footer: string;
};

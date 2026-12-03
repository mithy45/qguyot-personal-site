export type Lang = "en" | "fr";

export type Capability = { title: string; body: string };

export type Experience = {
  company: string;
  role: string;
  contract: string;
  period: string;
  location: string;
  bullets: string[];
};

export type Education = { school: string; degree: string; period: string };

export type Certification = { badge: string; alt: string };

export type Content = {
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
  certifications: Certification[];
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

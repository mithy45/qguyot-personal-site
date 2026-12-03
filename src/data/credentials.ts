// Language-neutral data: company and school logos shown on the site.
// To add/replace a logo: drop the image in public/logos/ and update the `logo` path here.
export type LogoItem = { name: string; logo: string; url?: string };

export const companies: LogoItem[] = [
  { name: "SFEIR", logo: "logos/sfeir.webp", url: "https://www.sfeir.com/" },
  { name: "Devoteam", logo: "logos/devoteam.png", url: "https://www.devoteam.com/" },
  { name: "Veolia", logo: "logos/veolia.jpg", url: "https://www.veolia.com/" },
];

export const school: LogoItem = { name: "EPITA", logo: "logos/epita.png", url: "https://www.epita.fr/" };

// Language-neutral data: company logos shown in the site's marquee.
// To add/replace a logo: drop the image in public/logos/ and update the `logo` path here.
export type LogoItem = { name: string; logo: string; url?: string };

export const companies: LogoItem[] = [
  { name: "SFEIR", logo: "logos/sfeir.webp", url: "https://www.sfeir.com/" },
  { name: "Devoteam", logo: "logos/devoteam.png", url: "https://www.devoteam.com/" },
  { name: "Sephora", logo: "logos/sephora.png", url: "https://www.sephora.com/" },
  { name: "Veolia", logo: "logos/veolia.png", url: "https://www.veolia.com/" },
];

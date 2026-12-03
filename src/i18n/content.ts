import type { Content, Lang } from "./types";
import { en } from "./en";
import { fr } from "./fr";

export type { Content, Lang, Capability, Experience, Education } from "./types";

export const languages: Lang[] = ["en", "fr"];

export const content: Record<Lang, Content> = { en, fr };

/** Build a URL under the site base for a given language and logical path (no leading slash). */
export function localizedUrl(base: string, lang: Lang, path = ""): string {
  const prefix = lang === "en" ? base : `${base}fr/`;
  return `${prefix}${path}`;
}

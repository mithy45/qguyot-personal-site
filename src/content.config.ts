import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const posts = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/posts" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    date: z.coerce.date(),
    lang: z.enum(["en", "fr"]),
    tag: z.string().optional(),
    tech: z.array(z.string()).optional(),
    // shared id across an EN/FR pair, so each article links to its exact translation
    translationKey: z.string().optional(),
  }),
});

export const collections = { posts };

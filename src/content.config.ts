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
  }),
});

const caseStudies = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/case-studies" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    urlKey: z.string(),
    client: z.string().optional(),
    role: z.string().optional(),
    period: z.string().optional(),
    date: z.coerce.date(),
    lang: z.enum(["en", "fr"]),
    tags: z.array(z.string()).default([]),
  }),
});

export const collections = { posts, caseStudies };

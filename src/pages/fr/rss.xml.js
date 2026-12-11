import rss from "@astrojs/rss";
import { getCollection } from "astro:content";

const base = import.meta.env.BASE_URL;

export async function GET(context) {
  const posts = (await getCollection("posts"))
    .filter((p) => p.data.lang === "fr")
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  return rss({
    title: "Quentin Guyot — Blog",
    description: "Notes de terrain sur la data engineering, GCP et l'industrialisation des flux.",
    site: context.site,
    items: posts.map((p) => ({
      title: p.data.title,
      description: p.data.summary,
      pubDate: p.data.date,
      categories: p.data.tech ?? [],
      link: `${base}fr/blog/${p.id}/`,
    })),
    customData: `<language>fr</language>`,
  });
}

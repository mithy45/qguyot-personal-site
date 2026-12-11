import rss from "@astrojs/rss";
import { getCollection } from "astro:content";

const base = import.meta.env.BASE_URL;

export async function GET(context) {
  const posts = (await getCollection("posts"))
    .filter((p) => p.data.lang === "en")
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  return rss({
    title: "Quentin GUYOT — Blog",
    description: "Field notes on data engineering, GCP and flow industrialization.",
    site: context.site,
    items: posts.map((p) => ({
      title: p.data.title,
      description: p.data.summary,
      pubDate: p.data.date,
      categories: p.data.tech ?? [],
      link: `${base}blog/${p.id}/`,
    })),
    customData: `<language>en</language>`,
  });
}

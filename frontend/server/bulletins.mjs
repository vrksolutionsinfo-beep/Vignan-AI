import { feed } from "./providers.mjs";

const cache = new Map();
export function headlines(xml, now = Date.now()) {
  // Accept only the dated headline and HTTPS article link from this fixed feed.
  // Descriptions, HTML and third-party images never enter the portal.
  const articles = [];
  for (const item of xml.slice(0, 600000).split("<item>").slice(1)) {
    const link = item.match(
      /<link>(https:\/\/news\.google\.com\/rss\/articles\/[A-Za-z0-9._?=&-]+)<\/link>/,
    )?.[1];
    const published = Date.parse(
      item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1],
    );
    const title = item
      .match(/<title>([^<]{1,450})<\/title>/)?.[1]
      ?.replaceAll("&amp;", "&")
      .replaceAll("&quot;", '"')
      .replaceAll("&#39;", "'");
    if (
      !title ||
      !link ||
      !(published <= now && published > now - 7 * 86400000) ||
      articles.some((a) => a.title === title)
    )
      continue;
    articles.push({ title, link, published });
  }
  return articles.sort((a, b) => b.published - a.published).slice(0, 4);
}

export async function bulletins(params) {
  const lang = params.get("lang") === "te" ? "te" : "en";
  const prior = cache.get(lang);
  if (prior && Date.now() < prior.until) return prior.result;
  const result = feed(
    "Agriculture news",
    "https://news.google.com/rss/search",
    {
      q:
        lang === "te"
          ? "ఆంధ్రప్రదేశ్ వ్యవసాయం when:7d"
          : "Andhra Pradesh agriculture when:7d",
      hl: lang + "-IN",
      gl: "IN",
      ceid: "IN:" + lang,
    },
    "text",
  )
    .then((xml) => headlines(xml))
    .catch(() => []);
  cache.set(lang, { until: Date.now() + 900000, result });
  return result;
}

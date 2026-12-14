import Parser from "rss-parser";
import { TOPICS, type TopicId } from "./topics";

export type Article = {
  topic: TopicId;
  title: string;
  url: string;
  source: string;
  publishedAt: number | null;
};

const parser = new Parser({
  timeout: 12_000,
  headers: {
    "User-Agent":
      "Mozilla/5.0 (compatible; TrackerAiNews/1.0; +https://github.com/mmigur/TrackerAiNews)",
    Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
  },
});

const FRESH_MS = 48 * 60 * 60 * 1000;

function clean(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeUrl(url: string) {
  try {
    const parsed = new URL(url.trim());
    parsed.hash = "";
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.startsWith("utm_") || key === "ref" || key === "ref_src") {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return url.trim();
  }
}

async function readFeed(topic: TopicId, source: string, url: string): Promise<Article[]> {
  const feed = await parser.parseURL(url);
  return (feed.items ?? []).flatMap((item) => {
    const link = item.link ?? item.guid;
    const title = item.title ? clean(item.title) : "";
    if (!link || !title) return [];
    const published = item.isoDate ?? item.pubDate;
    const publishedAt = published ? Date.parse(published) : null;
    return [
      {
        topic,
        title,
        url: normalizeUrl(link),
        source: feed.title?.trim() || source,
        publishedAt: Number.isNaN(publishedAt) ? null : publishedAt,
      },
    ];
  });
}

export async function fetchTopics(topics: TopicId[]): Promise<Record<TopicId, Article[]>> {
  const grouped = Object.fromEntries(topics.map((topic) => [topic, [] as Article[]])) as Record<
    TopicId,
    Article[]
  >;

  const jobs = topics.flatMap((topic) =>
    TOPICS[topic].feeds.map(async (feed) => {
      try {
        const articles = await readFeed(topic, feed.source, feed.url);
        grouped[topic].push(...articles);
      } catch (error) {
        console.error(`feed failed: ${feed.source}`, error);
      }
    }),
  );

  await Promise.all(jobs);

  for (const topic of topics) {
    const seen = new Set<string>();
    grouped[topic] = grouped[topic]
      .filter((article) => {
        if (seen.has(article.url)) return false;
        seen.add(article.url);
        return true;
      })
      .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));
  }

  return grouped;
}

export function pickArticles(
  articles: Article[],
  seen: Set<string>,
  allowStale: boolean,
): Article[] {
  const unseen = articles.filter((article) => !seen.has(article.url));
  const cutoff = Date.now() - FRESH_MS;
  const fresh = unseen.filter((article) => article.publishedAt == null || article.publishedAt >= cutoff);
  if (fresh.length > 0) return fresh.slice(0, 4);
  if (!allowStale) return [];
  return unseen.slice(0, 3);
}

export function formatTopic(topic: TopicId, articles: Article[]) {
  const lines = [`${TOPICS[topic].title}`, ""];
  for (const article of articles) {
    lines.push(`• ${article.title}`);
    lines.push(article.url);
    lines.push(article.source);
    lines.push("");
  }
  return lines.join("\n").trim();
}

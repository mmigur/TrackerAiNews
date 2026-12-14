import { fetchTopics, formatTopic, pickArticles } from "./news";
import { remember, saveSubscriber, type Subscriber } from "./store";
import { TOPIC_IDS, type TopicId } from "./topics";

export type DigestBlock = {
  topic: TopicId;
  text: string;
  urls: string[];
};

export async function buildDigest(subscriber: Subscriber, requested?: TopicId[], allowStale = false) {
  const topics = (requested?.length ? requested : subscriber.topics).filter((topic) =>
    subscriber.topics.includes(topic),
  );
  const selected = topics.length > 0 ? topics : requested?.length ? [] : [...TOPIC_IDS];
  if (selected.length === 0) return [];

  const grouped = await fetchTopics(selected);
  const seen = new Set(subscriber.seen);
  const blocks: DigestBlock[] = [];

  for (const topic of selected) {
    const articles = pickArticles(grouped[topic] ?? [], seen, allowStale);
    if (articles.length === 0) continue;
    blocks.push({
      topic,
      text: formatTopic(topic, articles),
      urls: articles.map((article) => article.url),
    });
  }

  return blocks;
}

export async function deliverDigest(
  subscriber: Subscriber,
  post: (text: string) => Promise<unknown>,
  options?: { topics?: TopicId[]; allowStale?: boolean; emptyText?: string },
) {
  const blocks = await buildDigest(subscriber, options?.topics, options?.allowStale ?? false);
  if (blocks.length === 0) {
    if (options?.emptyText) await post(options.emptyText);
    return { subscriber, sent: false };
  }

  for (let index = 0; index < blocks.length; index += 1) {
    if (index > 0) await wait(1100);
    await post(blocks[index].text);
  }

  return {
    subscriber: await saveSubscriber(remember(subscriber, blocks.flatMap((block) => block.urls))),
    sent: true,
  };
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

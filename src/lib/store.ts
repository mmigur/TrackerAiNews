import { get, put } from "@vercel/blob";
import { createClient } from "redis";
import { TOPIC_IDS, type TopicId } from "./topics";

export type Subscriber = {
  threadId: string;
  name: string;
  topics: TopicId[];
  seen: string[];
  updatedAt: string;
};

const INDEX_KEY = "tracker:subscribers";
const BLOB_PATH = "tracker/subscribers.json";
const SEEN_LIMIT = 400;

type Database = Record<string, Subscriber>;

let redisClient: ReturnType<typeof createClient> | null = null;
let connecting: Promise<unknown> | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function parse(raw: string | null): Subscriber | null {
  if (!raw) return null;
  const value = JSON.parse(raw) as Subscriber;
  value.topics = value.topics.filter((topic): topic is TopicId =>
    (TOPIC_IDS as readonly string[]).includes(topic),
  );
  value.seen ??= [];
  return value;
}

function trim(subscriber: Subscriber): Subscriber {
  return {
    ...subscriber,
    seen: subscriber.seen.slice(-SEEN_LIMIT),
    updatedAt: new Date().toISOString(),
  };
}

async function redis() {
  const url = process.env.REDIS_URL;
  if (!url) throw new Error("REDIS_URL is not set");
  if (!redisClient) {
    redisClient = createClient({ url });
    redisClient.on("error", (error) => {
      console.error("redis error", error);
    });
  }
  if (!redisClient.isOpen) {
    try {
      connecting ??= redisClient.connect();
      await connecting;
    } finally {
      connecting = null;
    }
  }
  return redisClient;
}

function redisKey(threadId: string) {
  return `tracker:sub:${threadId}`;
}

async function readBlob(): Promise<Database> {
  const result = await get(BLOB_PATH, { access: "private" });
  if (!result || result.statusCode !== 200) return {};
  const payload = JSON.parse(await new Response(result.stream).text()) as { subscribers?: Database };
  return payload.subscribers ?? {};
}

async function writeBlob(subscribers: Database) {
  await put(BLOB_PATH, JSON.stringify({ subscribers }), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

function locked<T>(task: () => Promise<T>) {
  const run = writeQueue.then(task, task);
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function getSubscriber(threadId: string) {
  if (process.env.REDIS_URL) {
    const db = await redis();
    return parse(await db.get(redisKey(threadId)));
  }
  const subscribers = await readBlob();
  return subscribers[threadId] ?? null;
}

export async function saveSubscriber(subscriber: Subscriber) {
  const next = trim(subscriber);
  if (process.env.REDIS_URL) {
    const db = await redis();
    await db.set(redisKey(next.threadId), JSON.stringify(next));
    await db.sAdd(INDEX_KEY, next.threadId);
    return next;
  }

  return locked(async () => {
    const subscribers = await readBlob();
    subscribers[next.threadId] = next;
    await writeBlob(subscribers);
    return next;
  });
}

export async function listSubscribers() {
  if (process.env.REDIS_URL) {
    const db = await redis();
    const ids = await db.sMembers(INDEX_KEY);
    if (ids.length === 0) return [];
    const rows = await db.mGet(ids.map(redisKey));
    return rows.flatMap((row) => {
      const subscriber = parse(row);
      return subscriber ? [subscriber] : [];
    });
  }

  return Object.values(await readBlob());
}

export function remember(subscriber: Subscriber, urls: string[]): Subscriber {
  const seen = [...subscriber.seen];
  for (const url of urls) {
    if (!seen.includes(url)) seen.push(url);
  }
  return { ...subscriber, seen };
}

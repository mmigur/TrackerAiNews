export const TOPIC_IDS = [
  "ai",
  "startups",
  "biotech",
  "cybersec",
  "igaming",
  "vc",
] as const;

export type TopicId = (typeof TOPIC_IDS)[number];

export type Topic = {
  id: TopicId;
  title: string;
  aliases: string[];
  feeds: { source: string; url: string }[];
};

export const TOPICS: Record<TopicId, Topic> = {
  ai: {
    id: "ai",
    title: "AI",
    aliases: ["ai", "ии", "ml", "llm"],
    feeds: [
      {
        source: "TechCrunch",
        url: "https://techcrunch.com/category/artificial-intelligence/feed/",
      },
      {
        source: "The Verge",
        url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
      },
      {
        source: "Hacker News",
        url: "https://hnrss.org/newest?q=AI+OR+LLM&points=40",
      },
    ],
  },
  startups: {
    id: "startups",
    title: "Startups",
    aliases: ["startups", "startup", "стартап", "стартапы"],
    feeds: [
      {
        source: "TechCrunch",
        url: "https://techcrunch.com/category/startups/feed/",
      },
      {
        source: "BetaKit",
        url: "https://betakit.com/feed/",
      },
    ],
  },
  biotech: {
    id: "biotech",
    title: "Biotech",
    aliases: ["biotech", "bio", "биотех", "биотехнологии"],
    feeds: [
      { source: "Endpoints", url: "https://endpoints.news/feed/" },
      { source: "BioSpace", url: "https://www.biospace.com/all-news.rss" },
      { source: "BioPharma Dive", url: "https://www.biopharmadive.com/feeds/news/" },
      { source: "GEN", url: "https://www.genengnews.com/feed/" },
    ],
  },
  cybersec: {
    id: "cybersec",
    title: "Cybersec",
    aliases: ["cybersec", "cyber", "security", "infosec", "кибер", "кибербез"],
    feeds: [
      {
        source: "The Hacker News",
        url: "https://feeds.feedburner.com/TheHackersNews",
      },
      {
        source: "BleepingComputer",
        url: "https://www.bleepingcomputer.com/feed/",
      },
      { source: "Krebs on Security", url: "https://krebsonsecurity.com/feed/" },
    ],
  },
  igaming: {
    id: "igaming",
    title: "iGaming",
    aliases: ["igaming", "gaming", "гемблинг", "айгейминг"],
    feeds: [
      { source: "iGaming Business", url: "https://igamingbusiness.com/feed/" },
      { source: "SBC News", url: "https://sbcnews.co.uk/feed/" },
      { source: "CalvinAyre", url: "https://calvinayre.com/feed/" },
    ],
  },
  vc: {
    id: "vc",
    title: "VC",
    aliases: ["vc", "venture", "венчур", "инвестиции"],
    feeds: [
      {
        source: "TechCrunch",
        url: "https://techcrunch.com/category/venture/feed/",
      },
      { source: "Crunchbase News", url: "https://news.crunchbase.com/feed/" },
    ],
  },
};

export function isTopicId(value: string): value is TopicId {
  return (TOPIC_IDS as readonly string[]).includes(value);
}

export function parseTopics(input: string): {
  topics: TopicId[];
  unknown: string[];
  all: boolean;
} {
  const tokens = input
    .toLowerCase()
    .split(/[\s,]+/)
    .map((token) => token.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return { topics: [], unknown: [], all: false };
  }

  if (tokens.some((token) => token === "all" || token === "все")) {
    return { topics: [...TOPIC_IDS], unknown: [], all: true };
  }

  const topics: TopicId[] = [];
  const unknown: string[] = [];

  for (const token of tokens) {
    const match = TOPIC_IDS.find((id) => TOPICS[id].aliases.includes(token));
    if (!match) {
      unknown.push(token);
      continue;
    }
    if (!topics.includes(match)) topics.push(match);
  }

  return { topics, unknown, all: false };
}

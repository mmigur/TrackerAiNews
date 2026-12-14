import { deliverDigest } from "./digest";
import { getSubscriber, saveSubscriber, type Subscriber } from "./store";
import { parseTopics, TOPIC_IDS, TOPICS, type TopicId } from "./topics";

type Poster = {
  id: string;
  post: (text: string) => Promise<unknown>;
};

const HELP = [
  "Команды:",
  "/topics — какие темы включены",
  "/on ai startups — включить темы",
  "/off igaming — выключить темы",
  "/on all или /off all — все сразу",
  "/digest — свежая подборка сейчас",
  "/digest ai — подборка по одной теме",
  "",
  "Темы: ai, startups, biotech, cybersec, igaming, vc",
  "Дайджест приходит сам каждый день в 09:00 (UTC+6).",
].join("\n");

function welcome(name: string) {
  return [
    `Привет${name ? `, ${name}` : ""}. Я собираю новости по AI, стартапам, biotech, cybersec, iGaming и VC.`,
    "",
    "Сейчас включены все темы. Утренний дайджест приходит в 09:00 (UTC+6). Свежую подборку можно запросить сразу: /digest",
    "",
    HELP,
  ].join("\n");
}

function listTopics(subscriber: Subscriber) {
  return TOPIC_IDS.map((id) => {
    const mark = subscriber.topics.includes(id) ? "вкл" : "выкл";
    return `${TOPICS[id].title} — ${mark}  (/on ${id}, /off ${id})`;
  }).join("\n");
}

async function ensure(poster: Poster, name: string) {
  const existing = await getSubscriber(poster.id);
  if (existing) return existing;
  return saveSubscriber({
    threadId: poster.id,
    name,
    topics: [...TOPIC_IDS],
    seen: [],
    updatedAt: new Date().toISOString(),
  });
}

export async function handleCommand(poster: Poster, command: string, args: string, name: string) {
  const normalized = command.split("@")[0].toLowerCase();

  try {
    if (normalized === "/start") {
      const subscriber = await ensure(poster, name);
      await poster.post(subscriber.seen.length === 0 && subscriber.topics.length === TOPIC_IDS.length
        ? welcome(name)
        : `С возвращением. Темы на месте.\n\n${listTopics(subscriber)}\n\n${HELP}`);
      return;
    }

    if (normalized === "/help") {
      await poster.post(HELP);
      return;
    }

    const subscriber = await ensure(poster, name);

    if (normalized === "/topics") {
      await poster.post(listTopics(subscriber));
      return;
    }

    if (normalized === "/on" || normalized === "/off") {
      const parsed = parseTopics(args);
      if (parsed.topics.length === 0) {
        await poster.post(
          parsed.unknown.length
            ? `Не знаю такие темы: ${parsed.unknown.join(", ")}.\n\n${HELP}`
            : `Напишите темы после команды. Например: ${normalized} ai biotech\n\n${HELP}`,
        );
        return;
      }

      const next = new Set(subscriber.topics);
      for (const topic of parsed.topics) {
        if (normalized === "/on") next.add(topic);
        else next.delete(topic);
      }
      const saved = await saveSubscriber({ ...subscriber, name, topics: TOPIC_IDS.filter((id) => next.has(id)) });
      const unknown = parsed.unknown.length ? `\nПропустил: ${parsed.unknown.join(", ")}.` : "";
      await poster.post(`${listTopics(saved)}${unknown}`);
      return;
    }

    if (normalized === "/digest" || normalized === "/news") {
      const parsed = parseTopics(args);
      if (parsed.unknown.length > 0 && parsed.topics.length === 0) {
        await poster.post(`Не знаю такие темы: ${parsed.unknown.join(", ")}.\n\n${HELP}`);
        return;
      }
      const requested = parsed.topics.length > 0 ? parsed.topics : undefined;
      if (requested?.some((topic) => !subscriber.topics.includes(topic))) {
        await poster.post("Эта тема выключена. Включите её через /on и повторите /digest.");
        return;
      }
      await poster.post("Собираю свежие материалы…");
      await deliverDigest(subscriber, poster.post.bind(poster), {
        topics: requested,
        allowStale: true,
        emptyText: "Новых материалов по выбранным темам нет.",
      });
      return;
    }

    await poster.post(HELP);
  } catch (error) {
    console.error("command failed", error);
    await poster.post("Не получилось выполнить команду. Если это первый запуск, проверьте, что к проекту подключен Redis.");
  }
}

export async function handlePlainText(poster: Poster, text: string, name: string) {
  const parsed = parseTopics(text);
  if (parsed.topics.length === 1 && parsed.unknown.length === 0 && text.trim().split(/\s+/).length === 1) {
    await handleCommand(poster, "/digest", parsed.topics[0], name);
    return;
  }
  await poster.post("Напишите /help, чтобы увидеть команды, или /digest, чтобы получить подборку.");
}

import { createTelegramAdapter } from "@chat-adapter/telegram";
import { createMemoryState } from "@chat-adapter/state-memory";
import { createRedisState } from "@chat-adapter/state-redis";
import { Chat } from "chat";
import { handleCommand, handlePlainText } from "./commands";

const COMMANDS = ["/start", "/help", "/topics", "/on", "/off", "/digest", "/news"];

let bot: Chat | null = null;

export function getBot() {
  if (bot) return bot;

  bot = new Chat({
    userName: process.env.BOT_USERNAME ?? "trackerainews_bot",
    adapters: {
      telegram: createTelegramAdapter({
        longMessages: "split",
      }),
    },
    state: process.env.REDIS_URL ? createRedisState() : createMemoryState(),
  });

  bot.onSlashCommand(COMMANDS, async (event) => {
    await ensureTelegramCommands();
    await handleCommand(
      { id: event.channel.id, post: (text) => event.channel.post(text) },
      event.command,
      event.text,
      event.user.fullName,
    );
  });

  bot.onDirectMessage(async (thread, message) => {
    const text = message.text.trim();
    if (!text || text.startsWith("/")) return;
    await handlePlainText(
      { id: thread.id, post: (value) => thread.post(value) },
      text,
      message.author.fullName,
    );
  });

  return bot;
}

let commandsReady: Promise<void> | null = null;

export function ensureTelegramCommands() {
  commandsReady ??= registerCommands();
  return commandsReady;
}

async function registerCommands() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  const response = await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      commands: [
        { command: "digest", description: "Свежая подборка новостей" },
        { command: "topics", description: "Какие темы включены" },
        { command: "on", description: "Включить темы" },
        { command: "off", description: "Выключить темы" },
        { command: "help", description: "Справка" },
      ],
    }),
  });
  if (!response.ok) {
    console.error("setMyCommands failed", response.status);
  }
}

# TrackerAiNews

Telegram-бот, который следит за новостями в шести темах и присылает дайджест.

Темы: **AI**, **Startups**, **Biotech**, **Cybersec**, **iGaming**, **VC**.

Источники — публичные RSS. Бот работает на Vercel: вебхук Telegram принимает команды, Cron раз в сутки рассылает новые материалы подписчикам. Подписки хранятся в Vercel Blob. Если задан `REDIS_URL`, подписки и состояние чата переезжают в Redis.

## Команды

- `/start` — включить все темы
- `/topics` — что сейчас включено
- `/on ai biotech` — включить темы
- `/off igaming` — выключить тему
- `/on all` и `/off all` — все темы сразу
- `/digest` — свежая подборка сейчас
- `/digest ai` — подборка по одной теме

Утренняя рассылка идёт в 09:00 по времени UTC+6.

## Локально

```bash
npm install
cp .env.example .env.local
npm run dev
```

В `.env.local` нужны `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET_TOKEN` и `CRON_SECRET`. `REDIS_URL` необязателен. Токен бота в репозиторий не коммитится.

## Деплой

Проект рассчитан на Vercel. Приватное Blob-хранилище подключается к проекту и хранит подписки. Секреты задаются через переменные окружения Vercel и не попадают в git.

Общее состояние чата между инстансами можно включить Redis из Marketplace:

```bash
vercel link
vercel integration add upstash/upstash-kv
```

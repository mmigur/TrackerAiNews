const TOPICS = ["AI", "Startups", "Biotech", "Cybersec", "iGaming", "VC"];

async function telegramUsername() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      next: { revalidate: 3600 },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { ok?: boolean; result?: { username?: string } };
    return payload.ok ? payload.result?.username ?? null : null;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const username = await telegramUsername();

  return (
    <main>
      <h1>TrackerAiNews</h1>
      <p className="lead">
        Telegram-бот собирает новости по шести темам и присылает дайджест каждое утро в 09:00
        (UTC+6). Свежую подборку можно запросить в любой момент.
      </p>
      <ul>
        {TOPICS.map((topic) => (
          <li key={topic}>{topic}</li>
        ))}
      </ul>
      {username ? (
        <p>
          Откройте <a href={`https://t.me/${username}`}>@{username}</a> и отправьте <code>/start</code>.
        </p>
      ) : (
        <p>
          Откройте бота в Telegram и отправьте <code>/start</code>.
        </p>
      )}
    </main>
  );
}

import { ensureTelegramCommands, getBot } from "@/lib/bot";
import { deliverDigest } from "@/lib/digest";
import { listSubscribers } from "@/lib/store";

export const maxDuration = 120;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  await ensureTelegramCommands();
  const subscribers = await listSubscribers();
  let sent = 0;

  for (const subscriber of subscribers) {
    if (subscriber.topics.length === 0) continue;
    const channel = getBot().channel(subscriber.threadId);
    const result = await deliverDigest(subscriber, (text) => channel.post(text));
    if (result.sent) sent += 1;
  }

  return Response.json({ ok: true, subscribers: subscribers.length, sent });
}

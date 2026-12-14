import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TrackerAiNews",
  description: "Telegram-дайджест новостей: AI, стартапы, biotech, cybersec, iGaming и VC.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}

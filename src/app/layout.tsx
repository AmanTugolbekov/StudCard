import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Student Card",
  description: "Цифровая платформа студенческих скидок. Минималистичный дизайн.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}

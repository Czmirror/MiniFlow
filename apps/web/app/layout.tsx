import type { Metadata } from "next";
import "./globals.css";
import "./request-detail.css";
import "./request-conflict.css";

export const metadata: Metadata = {
  title: "MiniFlow",
  description: "MiniFlow approval workflow"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}

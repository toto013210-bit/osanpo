import type { Metadata } from "next";
import { DotGothic16 } from "next/font/google";
import "./globals.css";

const dotGothic16 = DotGothic16({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-dotgothic16",
});

export const metadata: Metadata = {
  title: "おさんぽ",
  description: "スマホ幅のホーム画面",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={dotGothic16.variable}>
      <body className="font-dot">{children}</body>
    </html>
  );
}
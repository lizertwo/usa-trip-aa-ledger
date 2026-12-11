import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "🇺🇸 USA Trip — AA 实时账本",
  description: "美国旅行五人共享 AA 账本",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hans">
      <body className="antialiased">{children}</body>
    </html>
  );
}

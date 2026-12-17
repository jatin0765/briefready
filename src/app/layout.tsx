import type { Metadata, Viewport } from "next";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource-variable/noto-sans-devanagari";
import "./globals.css";
import { THEME_SCRIPT } from "@/lib/theme-script";

export const metadata: Metadata = {
  title: "BriefReady: know what the client actually asked for",
  description:
    "Paste a client's request for a website, an app or an online store. BriefReady separates what the client confirmed from what is unclear or missing, checks every requirement against their exact words, and drafts the brief and the questions to send back.",
  openGraph: {
    title: "BriefReady: know what the client actually asked for",
    description: "Turn a vague client request into a verified brief and the questions to send back. English, Hinglish and Hindi.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edf1ee" },
    { media: "(prefers-color-scheme: dark)", color: "#101614" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}

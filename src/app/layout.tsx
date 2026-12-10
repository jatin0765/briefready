import type { Metadata, Viewport } from "next";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/hanken-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady: turn a vague client request into a brief",
  description:
    "Paste a client's website request. BriefReady separates what the client confirmed from what is unclear or missing, checks every requirement against their exact words, and drafts the brief and the questions to send back.",
};

export const viewport: Viewport = {
  themeColor: "#f1f2ef",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}

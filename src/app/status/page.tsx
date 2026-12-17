import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Header";
import { StatusLive } from "@/components/StatusLive";

export const metadata: Metadata = {
  title: "Service status · BriefReady",
  description: "Which AI path answers reviews right now, how long reviews take, and how often the verifier removes an AI quote. Counts only, no request text.",
};

export default function StatusPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-rule/70 bg-desk/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1100px] items-center gap-4 px-5 sm:px-8">
          <Link href="/" aria-label="BriefReady home">
            <Wordmark />
          </Link>
          <span className="hidden text-[14px] text-ink-3 sm:inline">
            Service status
          </span>
          <Link
            href="/evaluation"
            className="ml-auto hidden text-[14px] font-medium text-ink-2 hover:text-ink sm:inline"
          >
            Evaluation
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-on-ink hover:bg-ink/90 max-sm:ml-auto"
          >
            Open the app
          </Link>
        </div>
      </header>
      <StatusLive />
    </div>
  );
}

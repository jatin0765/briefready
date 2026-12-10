"use client";

import { useEffect } from "react";

const STORE_KEY = "briefready:v1";

/** Shown if a screen crashes. The saved review can be cleared, since a damaged save is the most likely cause. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-[560px] flex-col justify-center px-6 py-16">
      <h1 className="font-serif text-[32px] leading-tight font-semibold text-ink">This screen stopped working</h1>
      <p className="mt-3 text-[15.5px] leading-relaxed text-ink-2">
        Nothing was sent anywhere. Try again first. If it happens again, clear the saved review on this device and start a new one; your text is not lost if you copied it.
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <button onClick={() => retry()} className="h-11 rounded-[10px] bg-ink px-5 text-[15px] font-semibold text-on-ink hover:bg-ink/90">
          Try again
        </button>
        <button
          onClick={() => {
            try {
              localStorage.removeItem(STORE_KEY);
            } catch {
              /* ignore */
            }
            window.location.href = "/";
          }}
          className="h-11 rounded-[10px] px-5 text-[15px] font-semibold text-ink ring-1 ring-rule hover:bg-paper"
        >
          Clear the saved review
        </button>
      </div>
      {digest && <p className="mt-6 text-[12.5px] text-ink-3">Reference: {digest}</p>}
    </main>
  );
}

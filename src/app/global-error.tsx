"use client";

/** Last-resort screen if the root layout itself fails. It has its own document, so styles are inline. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#edf1ee", color: "#1c2b2a" }}>
        <title>BriefReady: something went wrong</title>
        <main style={{ maxWidth: 520, margin: "0 auto", padding: "18vh 24px" }}>
          <h1 style={{ fontSize: 28, margin: 0 }}>BriefReady could not load</h1>
          <p style={{ fontSize: 16, lineHeight: 1.6, color: "#43514f" }}>Please try again. If it keeps happening, reload the page.</p>
          <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
            <button onClick={() => retry()} style={{ height: 44, padding: "0 20px", borderRadius: 10, border: 0, background: "#1c2b2a", color: "#fff", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
              Try again
            </button>
            <button
              onClick={() => {
                try {
                  localStorage.removeItem("briefready:v1");
                } catch {
                  /* ignore */
                }
                window.location.href = "/";
              }}
              style={{ height: 44, padding: "0 20px", borderRadius: 10, border: "1px solid #c9d2ce", background: "transparent", color: "#1c2b2a", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
            >
              Reload
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}

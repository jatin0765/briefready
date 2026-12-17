import { itemState } from "./status";
import { PROJECT_LABEL } from "./projects";
import type { Item, OutOfScope, ProjectType, Review, SlotId, VagueHit } from "./types";

export interface BriefLine {
  id: string;
  text: string;
  slot: SlotId;
  quote?: string;
  edited?: boolean;
  userConfirmed?: boolean;
}

export interface Brief {
  title: string;
  summary: string | null;
  confirmed: { slot: SlotId; label: string; lines: BriefLine[] }[];
  excluded: BriefLine[];
  optional: BriefLine[];
  toConfirm: { slot: SlotId; label: string; reason: string }[];
  /** Slots where the client said something, but not clearly enough to act on. */
  unclear: { slot: SlotId; label: string; reason: string; quote?: string }[];
  /** Decisions the client has not mentioned at all. */
  missing: { slot: SlotId; label: string }[];
  /** The client's request exactly as pasted. */
  request: string;
  checklist: { text: string; confirmed: boolean }[];
  questions: string[];
  questionsHinglish: string[];
  questionsHindi: string[];
  status: string;
  /** "Website", "Mobile app", "Website + Mobile app"... */
  project: string;
  /** Work the client asked for that is not part of this product, so it is not priced by accident. */
  outOfScope: { what: string; quote: string }[];
}

/** The client's words behind an Unclear slot: the sentence with the vague word if that is the reason, else the item's quote. */
function unclearQuote(s: Review["slots"][number], request: string): string | undefined {
  const v = s.vague.find((h) => (s.reasons[0] ?? "").includes(`“${h.term}”`)) ?? (s.items.length ? undefined : s.vague[0]);
  if (v && request) {
    const isEnd = (c: string) => c === "." || c === "!" || c === "?" || c === "\n" || c === "।";
    let a = v.start;
    while (a > 0 && !isEnd(request[a - 1])) a--;
    let b = v.end;
    while (b < request.length && !isEnd(request[b])) b++;
    const sentence = request.slice(a, b).trim();
    if (sentence) return sentence.length > 140 ? `…${request.slice(Math.max(a, v.start - 60), Math.min(b, v.end + 60)).trim()}…` : sentence;
  }
  if (v) return v.term;
  if (/^(?:Online orders|Bookings) need/.test(s.reasons[0] ?? "")) {
    const trigger = s.items.find((i) => i.polarity === "include" && (i.values.booking || i.values.commerce));
    if (trigger) return trigger.quote;
  }
  return s.items.find((i) => i.quote)?.quote;
}

/** Built by templates from Confirmed items only. Nothing the client did not say is added. */
export function composeBrief(items: Item[], vague: VagueHit[], review: Review, request = "", projects: ProjectType[] = ["website"], outOfScope: OutOfScope[] = []): Brief {
  const conf = (i: Item) => itemState(i, vague).status === "confirmed";
  const line = (i: Item): BriefLine => ({
    id: i.id,
    text: i.statement,
    slot: i.slot,
    quote: i.quote,
    edited: i.edited,
    userConfirmed: i.userConfirmed,
  });

  const goalItem = items.find((i) => i.slot === "goal" && i.polarity === "include" && conf(i));
  const confirmed = review.slots
    .filter((s) => s.id !== "goal")
    .map((s) => ({
      slot: s.id,
      label: s.label,
      lines: items
        .filter((i) => i.slot === s.id && i.polarity === "include" && conf(i))
        .map(line)
        .filter((l, k, all) => all.findIndex((x) => x.text.toLowerCase() === l.text.toLowerCase()) === k),
    }))
    .filter((g) => g.lines.length > 0);

  const excluded = items.filter((i) => i.polarity === "exclude" && conf(i)).map(line);
  const optional = items.filter((i) => i.condition !== "none" && i.polarity === "include").map(line);

  const toConfirm = review.slots
    .filter((s) => s.status === "unclear" || s.status === "missing")
    .map((s) => ({ slot: s.id, label: s.label, reason: s.status === "missing" ? "Not mentioned" : s.reasons[0] ?? "Needs confirmation" }));

  const unclear: Brief["unclear"] = review.slots
    .filter((s) => s.status === "unclear")
    .map((s) => ({
      slot: s.id,
      label: s.label,
      reason: s.reasons[0] ?? "Needs confirmation",
      quote: unclearQuote(s, request),
    }));
  const missing: Brief["missing"] = review.slots.filter((s) => s.status === "missing").map((s) => ({ slot: s.id, label: s.label }));

  const checklist: Brief["checklist"] = [];
  for (const s of review.slots) {
    if (s.status === "na") continue;
    const ok = s.status === "confirmed";
    const its = s.items.filter((i) => i.polarity === "include" && conf(i));
    if (s.id === "pages") {
      const names = [...new Set(its.flatMap((i) => i.values.pageNames))];
      if (names.length) names.forEach((n) => checklist.push({ text: `${n.charAt(0).toUpperCase() + n.slice(1)} page`, confirmed: ok }));
      else checklist.push({ text: its[0]?.statement ?? "Pages (to be confirmed)", confirmed: ok });
      continue;
    }
    if (s.id === "features") {
      if (its.length) its.forEach((i) => checklist.push({ text: i.statement, confirmed: ok }));
      else checklist.push({ text: "Core features (to be confirmed)", confirmed: false });
      continue;
    }
    const DELIVERABLE: Partial<Record<SlotId, string>> = {
      devices: "Responsive layout tested on phones and computers",
      content: "Content (text and photos) collected from the client",
      design: "Design direction approved by the client",
      hosting: "Domain and hosting set up",
      languages: "Content in the agreed languages",
      done: "Client sign-off against the acceptance list",
    };
    const d = DELIVERABLE[s.id];
    if (d) checklist.push({ text: ok ? d : `${d} (to be confirmed)`, confirmed: ok });
  }

  const p1 = review.readiness.openP1.length;
  const status = `Coverage ${review.coverage.percent}% (${review.coverage.confirmed} of ${review.coverage.applicable} decisions confirmed). Quote readiness: ${
    review.readiness.ready ? "Ready for human review" : `Blocked, ${p1} must-have decision${p1 === 1 ? "" : "s"} open${review.readiness.conflicts ? ` and ${review.readiness.conflicts} conflict${review.readiness.conflicts === 1 ? "" : "s"}` : ""}`
  }.`;

  return {
    title: `Project brief: ${projects.map((p) => PROJECT_LABEL[p].toLowerCase()).join(" + ")}`,
    summary: goalItem?.statement ?? null,
    confirmed,
    excluded,
    optional,
    toConfirm,
    unclear,
    missing,
    request: request.trim(),
    checklist,
    questions: review.questions.map((q) => q.text),
    questionsHinglish: review.questions.map((q) => q.hinglish),
    questionsHindi: review.questions.map((q) => q.hindi ?? q.hinglish),
    status,
    project: projects.map((p) => PROJECT_LABEL[p]).join(" + "),
    // One line per sentence of the client's, with every kind of outside work it asks for.
    outOfScope: [...new Set(outOfScope.map((o) => o.start))].map((start) => {
      const g = outOfScope.filter((o) => o.start === start);
      return { what: g.map((o) => o.what).join(", "), quote: g[0].text };
    }),
  };
}

/** Plain text for copying into email, WhatsApp or a doc. */
export function briefToText(b: Brief, questions: string[] = b.questions): string {
  const out: string[] = [];
  out.push(b.title.toUpperCase(), "");
  out.push(`Goal: ${b.summary ?? "To be confirmed"}`, "");
  if (b.confirmed.length) {
    out.push("CONFIRMED REQUIREMENTS");
    for (const g of b.confirmed) for (const l of g.lines) out.push(`- ${g.label}: ${l.text}${l.quote ? `  (client: "${l.quote}")` : ""}`);
    out.push("");
  }
  if (b.excluded.length) {
    out.push("EXPLICITLY EXCLUDED");
    for (const l of b.excluded) out.push(`- ${l.text}`);
    out.push("");
  }
  if (b.outOfScope?.length) {
    out.push("OUT OF SCOPE (NOT IN THIS QUOTE)");
    for (const o of b.outOfScope) out.push(`- ${o.what}  (client: "${o.quote}")`);
    out.push("");
  }
  if (b.optional.length) {
    out.push("OPTIONAL OR CONDITIONAL");
    for (const l of b.optional) out.push(`- ${l.text}`);
    out.push("");
  }
  if (b.unclear.length) {
    out.push("UNCLEAR WORDING (CLIENT MUST CLARIFY)");
    for (const u of b.unclear) out.push(`- ${u.label}: ${u.reason}${u.quote && !u.reason.includes(u.quote) ? `  (client: "${u.quote}")` : ""}`);
    out.push("");
  }
  if (b.missing.length) {
    out.push("DECISIONS STILL MISSING");
    for (const m of b.missing) out.push(`- ${m.label}: not mentioned`);
    out.push("");
  }
  out.push("DELIVERABLES CHECKLIST");
  for (const c of b.checklist) out.push(`[${c.confirmed ? "x" : " "}] ${c.text}`);
  out.push("");
  if (questions.length) {
    out.push("QUESTIONS FOR THE CLIENT");
    questions.forEach((q, i) => out.push(`${i + 1}. ${q}`));
    out.push("");
  }
  if (b.request) {
    out.push("ORIGINAL REQUEST (AS WRITTEN BY THE CLIENT)");
    for (const l of b.request.split("\n")) out.push(`> ${l}`);
    out.push("");
  }
  out.push(b.status);
  out.push("Prepared with BriefReady. Every confirmed line is backed by the client's own words.");
  return out.join("\n");
}

/** Markdown for saving as a file or pasting into Notion, GitHub or a doc. */
export function briefToMarkdown(b: Brief, questions: string[] = b.questions, date = new Date()): string {
  const esc = (s: string) => s.replace(/([\\`*_[\]<>|])/g, "\\$1");
  const out: string[] = [];
  out.push(`# ${esc(b.summary ?? b.title ?? "Project brief: website")}`, "");
  out.push(`_Project brief · ${date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} · prepared with BriefReady_`, "");
  out.push(`> ${b.status}`, "");
  if (b.confirmed.length) {
    out.push("## Confirmed requirements", "");
    for (const g of b.confirmed) {
      out.push(`### ${g.label}`, "");
      for (const l of g.lines) out.push(`- ${esc(l.text)}${l.quote ? `  \n  _Client: “${esc(l.quote)}”_` : ""}`);
      out.push("");
    }
  }
  if (b.excluded.length) {
    out.push("## Explicitly excluded", "");
    for (const l of b.excluded) out.push(`- ${esc(l.text)}`);
    out.push("");
  }
  if (b.outOfScope?.length) {
    out.push("## Out of scope (not in this quote)", "");
    for (const o of b.outOfScope) out.push(`- **${esc(o.what)}** (client: “${esc(o.quote)}”)`);
    out.push("");
  }
  if (b.optional.length) {
    out.push("## Optional or later", "");
    for (const l of b.optional) out.push(`- ${esc(l.text)}`);
    out.push("");
  }
  if (b.unclear.length) {
    out.push("## Unclear wording", "");
    for (const u of b.unclear) out.push(`- **${u.label}:** ${esc(u.reason)}${u.quote && !u.reason.includes(u.quote) ? ` (client: “${esc(u.quote)}”)` : ""}`);
    out.push("");
  }
  if (b.missing.length) {
    out.push("## Decisions still missing", "");
    for (const m of b.missing) out.push(`- ${m.label}`);
    out.push("");
  }
  out.push("## Deliverables checklist", "");
  for (const c of b.checklist) out.push(`- [${c.confirmed ? "x" : " "}] ${esc(c.text)}`);
  out.push("");
  if (questions.length) {
    out.push("## Questions for the client", "");
    questions.forEach((q, i) => out.push(`${i + 1}. ${esc(q)}`));
    out.push("");
  }
  if (b.request) {
    out.push("## Original request, as written", "");
    for (const l of b.request.split("\n")) out.push(`> ${esc(l)}`);
    out.push("");
  }
  out.push("---", "", "_Every confirmed line is backed by the client's own words._", "");
  return out.join("\n");
}

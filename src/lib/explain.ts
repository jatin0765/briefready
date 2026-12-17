import { INJECTION_CHECK } from "./injection";
import { itemState } from "./status";
import type { Item, VagueHit } from "./types";
import { isSupportReason, supportCheck, SUPPORT_RATIO } from "./verify";

export type CheckResult = "pass" | "fail" | "info";

export interface CheckLine {
  result: CheckResult;
  /** What was checked, in plain words. */
  label: string;
  /** Extra detail: the numbers or words involved. */
  detail?: string;
}

const SOURCE: Record<Item["source"], string> = {
  model: "Proposed by the AI model",
  rules: "Found by the rule check (no AI)",
  user: "Added by you",
};

/**
 * The audit trail behind one item's status: every rule the code applied, in order.
 * Mirrors itemState() so what is shown is exactly what decided the status.
 */
export function explainItem(item: Item, vague: VagueHit[]): { lines: CheckLine[]; status: "confirmed" | "unclear" } {
  const st = itemState(item, vague);
  const lines: CheckLine[] = [];

  lines.push({ result: "info", label: SOURCE[item.source], detail: item.edited ? "Wording edited by you" : undefined });
  lines.push({ result: "pass", label: "Quote found word for word in the client's own lines", detail: `characters ${item.start}–${item.end}` });

  if (item.localized && !item.edited) lines.push({ result: "info", label: "Statement shown in the client's language", detail: "rebuilt from values in the quote" });
  if (item.source === "rules" && !item.edited) {
    lines.push({ result: "pass", label: "Statement written by a rule template from values in the quote", detail: "no AI wording to check" });
  } else {
    // The support check ran on the AI's own words, so those are what the lines below explain.
    supportLines(item.aiStatement && !item.edited ? { ...item, statement: item.aiStatement } : item, lines);
  }

  if (item.checks.includes(INJECTION_CHECK)) lines.push({ result: "fail", label: "The line reads like an instruction to an AI", detail: "never confirmed automatically" });
  for (const c of item.checks) {
    if (c === INJECTION_CHECK || isSupportReason(c)) continue;
    lines.push({ result: "fail", label: c });
  }

  if (st.vague.length) lines.push({ result: "fail", label: "Vague wording inside the quote", detail: st.vague.map((v) => `“${v.term}”`).join(", ") });
  else lines.push({ result: "pass", label: "No vague wording inside the quote" });

  if (item.condition !== "none") lines.push({ result: "fail", label: `Stated as ${item.condition}`, detail: "kept out of the confirmed list" });

  if (item.slot === "deadline" && item.values.dates.length) {
    const year = item.values.dates.some((d) => d.hasYear) || item.values.durations.length > 0;
    lines.push({ result: year ? "pass" : "fail", label: year ? "The date includes a year" : "The date has no year", detail: item.values.dates.map((d) => d.text).join(", ") });
  }
  if (item.polarity === "exclude") lines.push({ result: "info", label: "Something the client ruled out" });
  if (item.userConfirmed) lines.push({ result: "pass", label: "Confirmed by you after checking with the client", detail: "overrides the checks above" });

  return { lines, status: st.status };
}

function supportLines(item: Item, lines: CheckLine[]) {
  const sup = supportCheck(item.statement, item.quote, item.slot);
  if (sup.numbers.checked.length) {
    lines.push({
      result: sup.numbers.missing.length ? "fail" : "pass",
      label: sup.numbers.missing.length ? "A number in the statement is not in the quote" : "Every number in the statement is in the quote",
      detail: (sup.numbers.missing.length ? sup.numbers.missing : sup.numbers.checked).map((n) => n.toLocaleString("en-IN")).join(", "),
    });
  }
  if (sup.concepts.checked.length) {
    lines.push({
      result: sup.concepts.missing.length ? "fail" : "pass",
      label: sup.concepts.missing.length ? "The statement names a feature the quote never mentions" : "Every feature named in the statement is in the quote",
      detail: (sup.concepts.missing.length ? sup.concepts.missing : sup.concepts.checked).join(", "),
    });
  }
  if (sup.words.required) {
    const pct = Math.round((sup.words.found / sup.words.required) * 100);
    const pass = sup.words.found / sup.words.required >= SUPPORT_RATIO;
    lines.push({
      result: pass ? "pass" : "fail",
      label: `${sup.words.found} of ${sup.words.required} key words of the statement are in the quote (${pct}%, needs ${Math.round(SUPPORT_RATIO * 100)}%)`,
      detail: sup.words.missing.length ? `not in the quote: ${sup.words.missing.slice(0, 4).join(", ")}` : undefined,
    });
  } else {
    lines.push({ result: "pass", label: "Statement uses only the quote's words or general words for this decision" });
  }

}

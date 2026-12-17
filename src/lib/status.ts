import { formatDate, formatDayMonth, formatINR } from "./format";
import { buildQuestions, slotQuestion } from "./questions";
import { projectNoun, slotsFor } from "./projects";
import type { Item, Overrides, ProjectType, Review, SlotId, SlotState, SlotTag, VagueHit } from "./types";

export type ItemTag = "check" | "optional" | "vague" | "year" | "excluded";

export interface ItemState {
  status: "confirmed" | "unclear";
  tags: ItemTag[];
  vague: VagueHit[];
}

/** Status of one item: Confirmed only if verified, supported, unconditional and not vague. */
export function itemState(item: Item, vague: VagueHit[]): ItemState {
  // A vague word inside the item only makes it unclear if the item itself does not supply what the word needs
  // ("premium and modern ... logo and brand colours (maroon and gold)" answers its own vague words).
  const inside = vague.filter(
    (v) => v.slot === item.slot && v.start >= item.start && v.end <= item.end && (v.needs === "decision" || !satisfies(v.needs, [item], v)),
  );
  if (item.userConfirmed) return { status: "confirmed", tags: item.polarity === "exclude" ? ["excluded"] : [], vague: inside };
  const tags: ItemTag[] = [];
  if (item.checks.length) tags.push("check");
  if (item.condition !== "none") tags.push("optional");
  if (inside.length) tags.push("vague");
  if (item.slot === "deadline" && item.values.dates.length && !item.values.dates.some((d) => d.hasYear) && !item.values.durations.length) {
    tags.push("year");
  }
  const status = tags.length ? "unclear" : "confirmed";
  if (item.polarity === "exclude") tags.push("excluded");
  return { status, tags, vague: inside };
}

function satisfies(needs: VagueHit["needs"], items: Item[], hit: VagueHit): boolean {
  switch (needs) {
    case "date":
      return items.some((i) => i.values.dates.some((d) => d.hasYear) || i.values.durations.length > 0);
    case "count":
      return items.some((i) => i.values.counts.length > 0);
    case "reference":
      return items.some((i) => i.values.reference);
    case "amount":
      return items.some((i) => i.values.amounts.length > 0);
    case "decision":
      return items.some((i) => !(hit.start >= i.start && hit.end <= i.end));
  }
}

const VAGUE_REASON: Record<VagueHit["needs"], string> = {
  date: "needs a date",
  count: "needs a page count",
  reference: "needs a design reference",
  amount: "needs an amount",
  decision: "needs a specific decision",
};

interface SlotEval {
  status: "confirmed" | "unclear" | "missing";
  tags: SlotTag[];
  reasons: string[];
}

/** "5-6 pages", "6 to 8 screens" */
const PAGE_RANGE = /(\d+)\s*(?:-|–|to)\s*(\d+)\s*(?:pages?|screens?)/i;

function conflicts(slot: SlotId, items: Item[]): string | null {
  const inc = items.filter((i) => i.polarity === "include");
  if (slot === "pages") {
    // "6-8 pages" in one sentence is a range (asked about as Unclear), not two clients' answers that disagree.
    const counts = [...new Set(inc.filter((i) => !PAGE_RANGE.test(i.quote)).flatMap((i) => i.values.counts))];
    if (counts.length > 1) return `Different page counts: ${counts.join(" and ")}`;
  }
  if (slot === "deadline") {
    const days = [...new Set(inc.flatMap((i) => i.values.dates.map((d) => d.iso.slice(5))))];
    if (days.length > 1) {
      const labels = [...new Set(inc.flatMap((i) => i.values.dates.map((d) => formatDayMonth(d.iso))))];
      return `Different dates: ${labels.join(" and ")}`;
    }
    // Same day and month, but the client wrote two different years ("15 February 2026" and "15 February 2027").
    const dated = inc.flatMap((i) => i.values.dates.filter((d) => d.hasYear && d.hasDay !== false));
    const years = [...new Set(dated.map((d) => d.iso))];
    if (years.length > 1) return `Different dates: ${years.map((iso) => formatDate(iso)).join(" and ")}`;
  }
  if (slot === "budget") {
    const singles = inc.filter((i) => i.values.amounts.length === 1).map((i) => i.values.amounts[0]);
    const uniq = [...new Set(singles)];
    if (uniq.length > 1) return `Different amounts: ${uniq.map(formatINR).join(" and ")}`;
  }
  if (slot === "features") {
    // "Patients pay at the clinic" is a payment, but not an online one: it agrees with "no online payment".
    const offline = (q: string) =>
      /cash|offline|in person|at the (?:clinic|shop|store|venue|counter|gym|centre|center)|(?:clinic|shop|dukaan|dukan|venue|counter) (?:pe|par|me|mein)|पर ही|पर देंगे|पर दे|नकद|कैश/iu.test(q);
    const payYes = items.some((i) => i.polarity === "include" && i.values.payment && !i.values.commerce && !offline(i.quote));
    const payNo = items.some((i) => i.polarity === "exclude" && i.values.payment);
    if (payYes && payNo) return "Online payment is both asked for and ruled out";
  }
  return null;
}

function evalSlot(slot: SlotId, items: Item[], vague: VagueHit[], has: Set<SlotId> = new Set()): SlotEval {
  const states = items.map((i) => ({ item: i, st: itemState(i, vague) }));
  const confirmed = states.filter((s) => s.st.status === "confirmed").map((s) => s.item);
  const tags = new Set<SlotTag>();
  const reasons: string[] = [];

  if (items.length === 0 && vague.length === 0) return { status: "missing", tags: [], reasons: ["Not mentioned"] };

  const conflict = conflicts(slot, items);
  if (conflict) {
    tags.add("conflict");
    reasons.push(conflict);
  }

  for (const v of vague) {
    if (!satisfies(v.needs, confirmed, v)) {
      tags.add("vague");
      reasons.push(`“${v.term}” ${VAGUE_REASON[v.needs]}`);
    }
  }

  let requirement = confirmed.length > 0;
  switch (slot) {
    case "budget":
      requirement = confirmed.some((i) => i.values.amounts.length > 0);
      if (!requirement && !tags.has("vague"))
        reasons.push(items.some((i) => i.values.amounts.length > 0) ? "Amount given, needs your confirmation" : "No amount given");
      break;
    case "deadline":
      requirement = confirmed.some((i) => i.values.dates.some((d) => d.hasYear) || i.values.durations.length > 0);
      if (!requirement && states.some((s) => s.st.tags.includes("year"))) {
        tags.add("year");
        reasons.push("Year not stated");
      } else if (!requirement && !tags.has("vague")) reasons.push("No date given");
      break;
    case "pages":
      requirement = confirmed.some((i) => i.values.counts.length > 0 || i.values.pageNames.length > 0);
      // "5-6 pages" is not decided yet: ask for the exact number.
      if (!tags.has("conflict")) {
        const range = confirmed.map((i) => PAGE_RANGE.exec(i.quote)).find(Boolean);
        if (range) {
          tags.add("range");
          reasons.push(`A range: ${range[1]}–${range[2]} pages`);
          requirement = false;
        }
      }
      break;
    case "payments":
      requirement = confirmed.some((i) => i.values.payment);
      if (!requirement) reasons.push("No payment method named");
      break;
    case "shipping":
      requirement = confirmed.some((i) => i.values.fulfilment);
      if (!requirement) reasons.push("No delivery or pickup decided");
      break;
    case "features": {
      const inc = confirmed.filter((i) => i.polarity === "include");
      requirement = inc.length > 0 || confirmed.some((i) => i.polarity === "exclude");
      const commerce = items.some((i) => i.polarity === "include" && i.values.commerce);
      const booking = items.some((i) => i.polarity === "include" && i.values.booking);
      // An online store has its own Payment and Shipping decisions, so features does not repeat them.
      if ((commerce || booking) && !has.has("payments")) {
        const pay = confirmed.some((i) => i.values.payment);
        const fulfil = !commerce || confirmed.some((i) => i.values.fulfilment);
        if (!pay || !fulfil) {
          requirement = false;
          tags.add("check");
          const missing = [!pay && "payment", !fulfil && "delivery or pickup"].filter(Boolean).join(" and ");
          reasons.push(`${commerce ? "Online orders" : "Bookings"} need ${missing} decided`);
        }
      }
      break;
    }
  }

  const unclearItems = states.filter((s) => s.st.status === "unclear");
  if (!requirement) {
    for (const s of unclearItems) {
      // A vague word or conflict already explains the slot; the guard note would only repeat it.
      if (s.st.tags.includes("check") && s.item.checks.length && reasons.length === 0) {
        tags.add("check");
        reasons.push(s.item.checks[0]);
      }
      if (s.st.tags.includes("optional")) {
        tags.add("optional");
        reasons.push(`“${s.item.statement}” is ${s.item.condition}`);
      }
    }
  }

  const ok = requirement && !tags.has("conflict") && !tags.has("vague");
  return {
    status: ok ? "confirmed" : "unclear",
    tags: [...tags],
    reasons: ok ? [] : [...new Set(reasons)],
  };
}

/** Recompute every slot, the two indicators and the client questions. Pure: runs on server and client. */
export function computeReview(items: Item[], vague: VagueHit[], overrides: Overrides = { na: {} }, types?: ProjectType[]): Review {
  const defs = slotsFor(types);
  const has = new Set(defs.map((d) => d.id));
  const noun = projectNoun(types);
  const slots: SlotState[] = defs.map((def) => {
    const its = items.filter((i) => i.slot === def.id);
    const vg = vague.filter((v) => v.slot === def.id);
    const naReason = overrides.na[def.id];
    if (naReason !== undefined) {
      return { id: def.id, label: def.label, priority: def.priority, status: "na", tags: [], reasons: [], items: its, vague: vg, naReason };
    }
    const ev = evalSlot(def.id, its, vg, has);
    const state: SlotState = { id: def.id, label: def.label, priority: def.priority, ...ev, items: its, vague: vg };
    if (state.status !== "confirmed") state.question = slotQuestion(state, noun);
    return state;
  });

  const applicable = slots.filter((s) => s.status !== "na");
  const confirmed = applicable.filter((s) => s.status === "confirmed").length;
  const openP1 = slots.filter((s) => s.priority === 1 && s.status !== "confirmed" && s.status !== "na").map((s) => s.id);
  const conflictCount = slots.filter((s) => s.tags.includes("conflict")).length;

  return {
    slots,
    coverage: {
      confirmed,
      applicable: applicable.length,
      percent: applicable.length ? Math.round((confirmed / applicable.length) * 100) : 0,
    },
    readiness: { ready: openP1.length === 0 && conflictCount === 0, openP1, conflicts: conflictCount },
    questions: buildQuestions(slots),
  };
}

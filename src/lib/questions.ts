import { formatDayMonth } from "./format";
import type { Question, SlotState } from "./types";

const MAX_QUESTIONS = 7;

function nextYearFor(iso: string): string {
  return iso.slice(0, 4);
}

/** One plain question that would settle this slot, written for the client. */
export function slotQuestion(s: SlotState): Question {
  const q = (text: string, why: string): Question => ({ id: `q-${s.id}`, slot: s.id, priority: s.priority, text, why });
  const vagueTerms = s.vague.map((v) => `“${v.term}”`);
  const conflict = s.reasons.find((r) => /^Different|both asked/.test(r));

  switch (s.id) {
    case "goal":
      return q("What should this website achieve for your business, and who is it mainly for?", "The goal decides which pages and features matter most.");
    case "pages": {
      if (conflict) return q(`${conflict}. How many pages should the site have, and which ones?`, "The page count drives effort and price.");
      const names = [...new Set(s.items.flatMap((i) => i.values.pageNames))];
      if (names.length) {
        const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
        return q(`You mentioned the ${list}. Which pages should the site have, and how many in total?`, vagueTerms.length ? `${vagueTerms.join(", ")} needs a page count to price the work.` : "The page count drives effort and price.");
      }
      return q("How many pages do you need, and which ones (for example Home, Menu, Gallery, Contact)?", "The page count drives effort and price.");
    }
    case "features": {
      if (conflict) return q("Should the website take online payments or not?", conflict + ".");
      if (s.reasons.some((r) => r.startsWith("Bookings need"))) {
        return q("Should customers pay online when they book, or pay at the venue?", "Online payment adds a payment gateway and testing.");
      }
      if (s.reasons.some((r) => r.startsWith("Online orders need"))) {
        return q("For online orders, how will customers pay (UPI, card or cash) and how will they get their order (delivery or pickup)?", "Payment and delivery change the build a lot.");
      }
      return q("What should visitors be able to do on the website (for example order, book, contact you)?", "Features drive most of the effort.");
    }
    case "budget":
      if (conflict) return q(`${conflict}. Which budget should we plan for?`, "Two different amounts were mentioned.");
      return q("Could you share a budget range so we can suggest the right scope?", vagueTerms.length ? `${vagueTerms.join(", ")} does not give an amount.` : "A range lets us match scope to budget.");
    case "deadline": {
      if (conflict) return q(`${conflict}. Which date is the real deadline?`, "Two different dates were mentioned.");
      const noYear = s.items.flatMap((i) => i.values.dates).find((d) => !d.hasYear);
      if (noYear) {
        return q(`Is the launch on ${formatDayMonth(noYear.iso)} ${nextYearFor(noYear.iso)}?`, "The year was not stated, so the deadline cannot be planned yet.");
      }
      return q("By what date must the website be live?", vagueTerms.length ? `${vagueTerms.join(", ")} is not a date.` : "No deadline was given.");
    }
    case "content":
      return q("Who will provide the text and photos for the website?", "Writing content can double the timeline if nobody owns it.");
    case "design":
      if (vagueTerms.length) return q(`You asked for a ${s.vague[0].term} look. Could you share two or three websites you like?`, `${vagueTerms.join(", ")} means different things to different people.`);
      return q("Do you have brand colours, a logo or websites you like that we should follow?", "References prevent redesign rounds.");
    case "done":
      return q("What must be working for you to approve the website as finished?", "A clear finish line avoids endless changes.");
    case "hosting":
      return q("Do you already own a domain and hosting, or should we arrange them?", "Domain and hosting are a separate cost and setup task.");
    case "devices":
      return q("Should the site work equally well on phones and computers?", "Most customers will visit on a phone.");
    case "languages":
      return q("Which languages should the website be in?", "Each extra language adds content and testing work.");
    case "revisions":
      return q("How many rounds of changes should the price include?", "Revision limits keep the project on budget.");
  }
}

/** Conflicts first, then P1, P2, P3. At most seven questions. */
export function buildQuestions(slots: SlotState[]): Question[] {
  const open = slots.filter((s) => s.question && s.status !== "confirmed" && s.status !== "na");
  open.sort((a, b) => {
    const ca = a.tags.includes("conflict") ? 0 : 1;
    const cb = b.tags.includes("conflict") ? 0 : 1;
    return ca - cb || a.priority - b.priority;
  });
  return open.slice(0, MAX_QUESTIONS).map((s) => s.question!);
}

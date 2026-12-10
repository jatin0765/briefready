import type { Priority, SlotId } from "./types";

export interface SlotDef {
  id: SlotId;
  label: string;
  short: string;
  priority: Priority;
  /** What a Confirmed value looks like, shown in the slot tooltip. */
  needs: string;
  /** Words that may appear in a statement for this slot without being in the quote. */
  vocab: string[];
}

/** The 12 decisions a website quote depends on, in priority order. */
export const SLOTS: SlotDef[] = [
  {
    id: "goal",
    label: "Project goal",
    short: "Goal",
    priority: 1,
    needs: "What the website is for",
    vocab: ["website", "site", "web", "business", "goal", "purpose", "new", "build", "need", "create", "launch", "online", "presence"],
  },
  {
    id: "pages",
    label: "Pages or screens",
    short: "Pages",
    priority: 1,
    needs: "Which pages, or how many",
    vocab: ["page", "pages", "screen", "section", "site", "website", "show", "display", "include", "list", "gallery", "home", "contact", "about"],
  },
  {
    id: "features",
    label: "Core features",
    short: "Features",
    priority: 1,
    needs: "What users can do, including payment and delivery for orders",
    vocab: ["feature", "online", "ordering", "order", "customer", "user", "allow", "enable", "can", "able", "booking", "payment", "integration", "form", "system", "function"],
  },
  {
    id: "budget",
    label: "Budget range",
    short: "Budget",
    priority: 1,
    needs: "An amount or range",
    vocab: ["budget", "cost", "price", "amount", "range", "total", "around", "rupee", "inr"],
  },
  {
    id: "deadline",
    label: "Deadline",
    short: "Deadline",
    priority: 1,
    needs: "A full date (with year) or a duration",
    vocab: ["deadline", "live", "launch", "date", "by", "before", "ready", "deliver", "delivery", "go", "complete", "finish", "due"],
  },
  {
    id: "content",
    label: "Content owner",
    short: "Content",
    priority: 2,
    needs: "Who provides text and photos",
    vocab: ["content", "client", "provide", "provided", "supply", "text", "photo", "image", "copy", "material", "will", "send", "write"],
  },
  {
    id: "design",
    label: "Design references",
    short: "Design",
    priority: 2,
    needs: "Example sites, colours or brand assets",
    vocab: ["design", "style", "look", "brand", "reference", "existing", "logo", "colour", "color", "theme", "similar", "like", "asset", "use", "has", "have"],
  },
  {
    id: "done",
    label: "Definition of done",
    short: "Done",
    priority: 2,
    needs: "How the client will accept the work",
    vocab: ["done", "complete", "accept", "acceptance", "finished", "approval", "approve", "sign", "off", "criteria", "launch"],
  },
  {
    id: "hosting",
    label: "Hosting and domain",
    short: "Hosting",
    priority: 2,
    needs: "Who owns or buys the domain and hosting",
    vocab: ["hosting", "domain", "server", "host", "own", "existing", "buy", "purchase", "setup", "already"],
  },
  {
    id: "devices",
    label: "Devices and browsers",
    short: "Devices",
    priority: 3,
    needs: "Phones, tablets, computers",
    vocab: ["device", "devices", "mobile", "responsive", "friendly", "phone", "desktop", "tablet", "browser", "design", "work", "support", "optimised", "optimized", "screen"],
  },
  {
    id: "languages",
    label: "Languages",
    short: "Languages",
    priority: 3,
    needs: "Which languages the site uses",
    vocab: ["language", "languages", "site", "content", "available", "support", "version", "bilingual"],
  },
  {
    id: "revisions",
    label: "Revisions",
    short: "Revisions",
    priority: 3,
    needs: "How many rounds of changes",
    vocab: ["revision", "revisions", "change", "changes", "round", "rounds", "feedback", "edit", "include", "included"],
  },
];

export const SLOT_BY_ID: Record<SlotId, SlotDef> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
) as Record<SlotId, SlotDef>;

export const SLOT_IDS = SLOTS.map((s) => s.id);

export function isSlotId(x: unknown): x is SlotId {
  return typeof x === "string" && (SLOT_IDS as string[]).includes(x);
}

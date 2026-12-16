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

/**
 * Decisions that only some project types need. The model is never asked about these:
 * it proposes website decisions as before, and code moves each quote to the project's
 * own decision (projects.ts). So the website path is exactly what it was in Round 2.
 */
export const EXTRA_SLOTS: SlotDef[] = [
  {
    id: "platforms",
    label: "Platforms",
    short: "Platforms",
    priority: 1,
    needs: "Android, iPhone (iOS) or both",
    vocab: ["platform", "platforms", "android", "ios", "iphone", "both", "app", "mobile", "phone", "device", "devices", "support", "work"],
  },
  {
    id: "accounts",
    label: "Log-in and accounts",
    short: "Log-in",
    priority: 2,
    needs: "Whether users sign up, and how (phone OTP, e-mail, Google)",
    vocab: ["login", "log", "sign", "signup", "account", "accounts", "user", "users", "register", "registration", "otp", "profile", "member"],
  },
  {
    id: "storeListing",
    label: "Store listing",
    short: "Listing",
    priority: 2,
    needs: "Who publishes the app on Play Store / App Store, and under whose account",
    vocab: ["store", "play", "app", "publish", "listing", "upload", "account", "developer", "release", "live"],
  },
  {
    id: "backend",
    label: "Data and admin",
    short: "Admin",
    priority: 2,
    needs: "Where data is kept and who manages it (admin panel, server)",
    vocab: ["admin", "panel", "dashboard", "server", "backend", "data", "database", "manage", "hosting", "cloud", "api"],
  },
  {
    id: "products",
    label: "Products",
    short: "Products",
    priority: 1,
    needs: "What is sold, and roughly how many products",
    vocab: ["product", "products", "item", "items", "sell", "selling", "catalog", "catalogue", "category", "categories", "range", "stock"],
  },
  {
    id: "payments",
    label: "Payment methods",
    short: "Payments",
    priority: 1,
    needs: "How customers pay (UPI, card, cash on delivery)",
    vocab: ["payment", "payments", "pay", "paid", "method", "methods", "online", "accept", "customer", "customers", "checkout", "gateway"],
  },
  {
    id: "shipping",
    label: "Delivery and shipping",
    short: "Shipping",
    priority: 1,
    needs: "Delivery, shipping or pickup, and where to",
    vocab: ["delivery", "deliver", "shipping", "ship", "courier", "pickup", "pick", "area", "areas", "city", "india", "order", "orders", "customer", "customers"],
  },
  {
    id: "policies",
    label: "Returns and policies",
    short: "Policies",
    priority: 3,
    needs: "Return, refund and exchange rules",
    vocab: ["return", "returns", "refund", "refunds", "exchange", "policy", "policies", "cancel", "cancellation", "days"],
  },
  {
    id: "cta",
    label: "Main action",
    short: "Action",
    priority: 1,
    needs: "The one thing a visitor should do (sign up, book a call, download)",
    vocab: ["action", "visitor", "visitors", "people", "user", "users", "click", "button", "lead", "leads", "page", "goal", "get", "want"],
  },
];

export const ALL_SLOTS: SlotDef[] = [...SLOTS, ...EXTRA_SLOTS];

export const SLOT_BY_ID: Record<SlotId, SlotDef> = Object.fromEntries(
  ALL_SLOTS.map((s) => [s.id, s]),
) as Record<SlotId, SlotDef>;

/** Website decisions: the only slots the model is asked about. */
export const SLOT_IDS = SLOTS.map((s) => s.id);

export function isSlotId(x: unknown): x is SlotId {
  return typeof x === "string" && ALL_SLOTS.some((s) => s.id === x);
}

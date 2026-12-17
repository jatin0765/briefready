export type SlotId =
  | "goal"
  | "pages"
  | "features"
  | "budget"
  | "deadline"
  | "content"
  | "design"
  | "done"
  | "hosting"
  | "devices"
  | "languages"
  | "revisions"
  // Mobile apps
  | "platforms"
  | "accounts"
  | "storeListing"
  | "backend"
  // Online stores
  | "products"
  | "payments"
  | "shipping"
  | "policies"
  // Landing pages
  | "cta";

/** The kind of project a request asks for. A request can name more than one. */
export type ProjectType = "website" | "app" | "store" | "landing";

/** Work the client asked for that is not part of building the product (a logo, social media posts...). */
export interface OutOfScope {
  what: string;
  start: number;
  end: number;
  text: string;
}

export type Priority = 1 | 2 | 3;
export type Polarity = "include" | "exclude";
export type Condition = "none" | "conditional" | "optional";
export type Source = "model" | "rules" | "user";

/** What kind of concrete value settles a vague word. */
export type ValueKind = "date" | "count" | "reference" | "amount" | "decision";

export interface DateValue {
  text: string;
  hasYear: boolean;
  /** False for "January 2027": no day was given, so none is shown. */
  hasDay?: boolean;
  /** ISO date (yyyy-mm-dd) as chrono resolved it, forward from today. */
  iso: string;
}

export interface Values {
  amounts: number[];
  counts: number[];
  dates: DateValue[];
  durations: string[];
  /** Page or screen names found in the quote (Home, Menu, Contact...). */
  pageNames: string[];
  /** True if the quote names a design reference (a URL, "like X", colours). */
  reference: boolean;
  /** Payment / fulfilment decisions found in the quote. */
  payment: boolean;
  fulfilment: boolean;
  /** Ordering goods: needs payment and delivery or pickup decided. */
  commerce: boolean;
  /** Booking a service or slot: needs payment decided. */
  booking: boolean;
}

/** A requirement whose quote was found in the client's own words. */
export interface Item {
  id: string;
  slot: SlotId;
  statement: string;
  quote: string;
  start: number;
  end: number;
  polarity: Polarity;
  condition: Condition;
  source: Source;
  values: Values;
  /** Reasons the verifier could not confirm it: "support", "year". */
  checks: string[];
  edited?: boolean;
  /** The statement is shown in the client's language (Hinglish or Hindi), rebuilt from the quote's values. */
  localized?: boolean;
  /** The AI's English statement, kept when the statement is shown in the client's language: it is the one the support check ran on. */
  aiStatement?: string;
  userConfirmed?: boolean;
}

export interface VagueHit {
  id: string;
  term: string;
  start: number;
  end: number;
  slot: SlotId;
  needs: ValueKind;
}

export interface Rejected {
  statement: string;
  quote: string;
  reason: string;
}

export interface Speaker {
  name: string;
  lines: number;
  words: number;
}

/** One step of the review pipeline, streamed to the loading screen as it happens. */
export type StepId = "read" | "rules" | "model" | "verify" | "decide";
export interface Progress {
  step: StepId;
  state: "active" | "done" | "warn" | "skip";
  detail: string;
}

export interface Analysis {
  text: string;
  mode: "model" | "rules";
  model?: string;
  items: Item[];
  vague: VagueHit[];
  rejected: Rejected[];
  speakers: Speaker[];
  clientSpeaker: string | null;
  /** True when no deliverable (website, app...) is named at all. */
  insufficient: boolean;
  notices: string[];
  /** Sentences that read like instructions to an AI (prompt-injection guard). */
  injection?: { start: number; end: number; text: string }[];
  /** Project types found in the request (website when none is named). Missing in reviews saved before Round 3. */
  projects?: ProjectType[];
  /** True when the user chose the project type instead of letting the code detect it. */
  projectsChosen?: boolean;
  /** The language the client wrote in. Missing in reviews saved before Round 3. */
  lang?: "en" | "hinglish" | "hi";
  /** Requests outside the product (logo design, social media posts...), listed so they are not priced by accident. */
  outOfScope?: OutOfScope[];
  /** Why the model call failed, if it did (for the setup check; never shown to judges). */
  modelError?: string;
  ms: number;
}

export type SlotStatus = "confirmed" | "unclear" | "missing" | "na";
export type SlotTag = "conflict" | "check" | "optional" | "vague" | "year" | "range";

export interface Question {
  id: string;
  slot: SlotId;
  priority: Priority;
  text: string;
  /** The same question in Hinglish, for clients who write that way. */
  hinglish: string;
  /** The same question in Hindi (Devanagari). Missing in reviews saved before Round 3. */
  hindi?: string;
  why: string;
}

export interface SlotState {
  id: SlotId;
  label: string;
  priority: Priority;
  status: SlotStatus;
  tags: SlotTag[];
  /** Plain-language reasons the slot is not Confirmed. */
  reasons: string[];
  items: Item[];
  vague: VagueHit[];
  naReason?: string;
  question?: Question;
}

export interface Review {
  slots: SlotState[];
  coverage: { confirmed: number; applicable: number; percent: number };
  readiness: { ready: boolean; openP1: SlotId[]; conflicts: number };
  questions: Question[];
}

export interface Overrides {
  /** Slots the user marked Not applicable, with the reason. */
  na: Partial<Record<SlotId, string>>;
}

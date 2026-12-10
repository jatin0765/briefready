import type { SlotId, SlotStatus } from "../types";

export type P1 = "goal" | "pages" | "features" | "budget" | "deadline";

export interface EvalCase {
  id: string;
  text: string;
  /** Our own labels for the five must-have slots, set by hand before running anything. */
  gold: Record<P1, Exclude<SlotStatus, "na">>;
}

/**
 * Ten illustrative requests written by the team (not real client messages),
 * covering English, Hinglish, chats, conflicts, missing years and long emails.
 */
export const CASES: EvalCase[] = [
  {
    id: "bakery",
    text: "Hi, we’re opening a second outlet of our bakery in Dehradun and need a modern website quickly. It should show our menu and photos, and customers should be able to order cakes online. We already have a logo. Keep it simple and mobile friendly. We want it live before the launch on 20 January. Budget is flexible, let’s discuss.",
    gold: { goal: "confirmed", pages: "unclear", features: "unclear", budget: "unclear", deadline: "unclear" },
  },
  {
    id: "one-line",
    text: "Build a modern website quickly.",
    gold: { goal: "missing", pages: "missing", features: "missing", budget: "missing", deadline: "unclear" },
  },
  {
    id: "hinglish",
    text: "Ek simple sa one-page site chahiye, plus blog with 5 pages. Online payment nahi chahiye. Deadline jaldi.",
    gold: { goal: "missing", pages: "unclear", features: "confirmed", budget: "missing", deadline: "unclear" },
  },
  {
    id: "chat",
    text: "[10:02] Priya: Hi! We run a yoga studio in Pune and want a website so people can book trial classes.\n[10:03] Rahul (agency): Sure. Should we add online payments and a blog?\n[10:05] Priya: Booking is enough for now, no payments. Maybe a blog later.\n[10:06] Rahul (agency): Budget around ₹60k?\n[10:08] Priya: Our budget is ₹35,000–45,000. We need it in 3 weeks. It must be in English and Hindi.",
    gold: { goal: "confirmed", pages: "unclear", features: "confirmed", budget: "confirmed", deadline: "confirmed" },
  },
  {
    id: "clinic",
    text: "We run a dental clinic in Lucknow and need a 5-page website: Home, Services, Doctors, Gallery and Contact. Patients should be able to book appointments online and pay at the clinic. Budget is ₹30,000–40,000. It must go live by 15 February 2027. Content will be in English and Hindi. We already own our domain on GoDaddy.",
    gold: { goal: "confirmed", pages: "confirmed", features: "confirmed", budget: "confirmed", deadline: "confirmed" },
  },
  {
    id: "photographer",
    text: "I'm a wedding photographer in Jaipur. I want a premium portfolio website, something like the sites on Behance. Maybe a blog later. I'll send all the photos myself. Can you finish it in 2 weeks? Budget around 20k.",
    gold: { goal: "confirmed", pages: "unclear", features: "missing", budget: "confirmed", deadline: "confirmed" },
  },
  {
    id: "coaching",
    text: "Hamari coaching institute ke liye website chahiye, Dehradun mein. Students ko course details dekhni hai aur online fees pay karni hai UPI se. 6 pages chahiye. Budget 50k tak. Deadline 1 March 2027.",
    gold: { goal: "confirmed", pages: "confirmed", features: "confirmed", budget: "confirmed", deadline: "confirmed" },
  },
  {
    id: "restaurant",
    text: "Need a website for our restaurant in Pune. Budget is 25k. Actually my partner says we can go up to 40k. Customers should be able to order food online with home delivery and cash on delivery. Launch on 1 January.",
    gold: { goal: "confirmed", pages: "missing", features: "confirmed", budget: "unclear", deadline: "unclear" },
  },
  {
    id: "saree-email",
    text: "Dear Sir,\nHope you are doing well. I run an online saree store on Instagram and now want a proper website. It should list around 200 products with prices and let customers add to cart and checkout with Razorpay. We ship across India by courier. Please make it simple and fast.\nRegards,\nMeena",
    gold: { goal: "confirmed", pages: "unclear", features: "confirmed", budget: "missing", deadline: "missing" },
  },
  {
    id: "agency-chat",
    text: "[11:00] Arjun (agency): Hi, what do you need?\n[11:02] Kavya: A website for my yoga retreat in Rishikesh.\n[11:03] Arjun (agency): We usually build 5 pages for ₹50,000 and deliver in a month. OK?\n[11:05] Kavya: Let me think about the budget. We need it before March.",
    gold: { goal: "confirmed", pages: "missing", features: "missing", budget: "unclear", deadline: "unclear" },
  },
];

export const P1_SLOTS: P1[] = ["goal", "pages", "features", "budget", "deadline"];

/** Words that show a question is about a slot (for the plain-prompt baseline). */
export const QUESTION_HINTS: Record<P1, RegExp> = {
  goal: /\b(goal|purpose|aim|objective|audience|what (?:is|will) the (?:website|site) for|business)\b/i,
  pages: /\b(pages?|sections?|screens?)\b/i,
  features: /\b(features?|functional|order|ordering|book|booking|pay|payment|checkout|cart|form)\b/i,
  budget: /\b(budget|cost|price|pricing|spend|investment)\b/i,
  deadline: /\b(deadline|date|when|launch|go live|timeline|time ?frame|year)\b/i,
};

export type { SlotId };

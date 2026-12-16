import { formatDayMonth } from "./format";
import type { Question, SlotState } from "./types";

const MAX_QUESTIONS = 7;

/** One plain question that would settle this slot, written for the client, in English and Hinglish. */
export function slotQuestion(s: SlotState, noun = "website"): Question {
  // Questions are written for a website; for an app or a store the noun changes ("What should this app achieve...").
  const n = (t: string) =>
    noun === "website"
      ? t
      : t.replace(/(?<![\p{L}])(?:[Ww]ebsite|site)(s?)(?![\p{L}])/gu, (m, plural: string) => {
          const w = noun + plural;
          return m[0] === "W" ? w.charAt(0).toUpperCase() + w.slice(1) : w;
        });
  const q = (text: string, hinglish: string, why: string): Question => ({ id: `q-${s.id}`, slot: s.id, priority: s.priority, text: n(text), hinglish: n(hinglish), why: n(why) });
  const vagueTerms = s.vague.map((v) => `“${v.term}”`);
  const conflict = s.reasons.find((r) => /^Different|both asked/.test(r));

  switch (s.id) {
    case "goal":
      return q(
        "What should this website achieve for your business, and who is it mainly for?",
        "Is website se aapke business ko kya fayda chahiye, aur ye mainly kiske liye hai?",
        "The goal decides which pages and features matter most.",
      );
    case "pages": {
      if (conflict)
        return q(
          `${conflict}. How many pages should the site have, and which ones?`,
          `${conflict.replace("Different page counts:", "Aapne do alag page count bataye:")}. Site mein kitne pages chahiye, aur kaun se?`,
          "The page count drives effort and price.",
        );
      const names = [...new Set(s.items.flatMap((i) => i.values.pageNames))];
      if (names.length) {
        const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
        const listHi = names.length > 1 ? `${names.slice(0, -1).join(", ")} aur ${names[names.length - 1]}` : names[0];
        return q(
          `You mentioned the ${list}. Which pages should the site have, and how many in total?`,
          `Aapne ${listHi} bataya. Site mein kaun se pages chahiye, aur total kitne?`,
          vagueTerms.length ? `${vagueTerms.join(", ")} needs a page count to price the work.` : "The page count drives effort and price.",
        );
      }
      return q(
        "How many pages do you need, and which ones (for example Home, Menu, Gallery, Contact)?",
        "Kitne pages chahiye, aur kaun se (jaise Home, Menu, Gallery, Contact)?",
        "The page count drives effort and price.",
      );
    }
    case "features": {
      if (conflict) return q("Should the website take online payments or not?", "Website pe online payment chahiye ya nahi?", conflict + ".");
      if (s.reasons.some((r) => r.startsWith("Bookings need"))) {
        return q(
          "Should customers pay online when they book, or pay at the venue?",
          "Booking ke time customer online pay karega, ya venue pe aake?",
          "Online payment adds a payment gateway and testing.",
        );
      }
      if (s.reasons.some((r) => r.startsWith("Online orders need"))) {
        return q(
          "For online orders, how will customers pay (UPI, card or cash) and how will they get their order (delivery or pickup)?",
          "Online order mein customer pay kaise karega (UPI, card ya cash), aur order kaise milega (delivery ya pickup)?",
          "Payment and delivery change the build a lot.",
        );
      }
      return q(
        "What should visitors be able to do on the website (for example order, book, contact you)?",
        "Website pe visitors kya kar paayein (jaise order, booking, aapse contact)?",
        "Features drive most of the effort.",
      );
    }
    case "budget":
      if (conflict)
        return q(`${conflict}. Which budget should we plan for?`, "Aapne do alag budget bataye. Hum kaunse budget ke hisaab se plan karein?", "Two different amounts were mentioned.");
      return q(
        "Could you share a budget range so we can suggest the right scope?",
        "Kya aap ek budget range bata sakte hain, taaki hum sahi scope suggest kar sakein?",
        vagueTerms.length ? `${vagueTerms.join(", ")} does not give an amount.` : "A range lets us match scope to budget.",
      );
    case "deadline": {
      if (conflict)
        return q(`${conflict}. Which date is the real deadline?`, "Aapne do alag dates batayi. Asli deadline kaunsi hai?", "Two different dates were mentioned.");
      const noYear = s.items.flatMap((i) => i.values.dates).find((d) => !d.hasYear);
      if (noYear) {
        const d = `${formatDayMonth(noYear.iso)} ${noYear.iso.slice(0, 4)}`;
        return q(`Is the launch on ${d}?`, `Kya launch ${d} ko hai?`, "The year was not stated, so the deadline cannot be planned yet.");
      }
      return q(
        "By what date must the website be live?",
        "Website kis date tak live honi chahiye?",
        vagueTerms.length ? `${vagueTerms.join(", ")} is not a date.` : "No deadline was given.",
      );
    }
    case "content":
      return q(
        "Who will provide the text and photos for the website?",
        "Website ka text aur photos kaun dega?",
        "Writing content can double the timeline if nobody owns it.",
      );
    case "design":
      if (vagueTerms.length)
        return q(
          `You asked for a ${s.vague[0].term} look. Could you share two or three websites you like?`,
          `Aapne ${s.vague[0].term} look bola. Kya aap 2-3 websites share kar sakte hain jo aapko pasand hain?`,
          `${vagueTerms.join(", ")} means different things to different people.`,
        );
      return q(
        "Do you have brand colours, a logo or websites you like that we should follow?",
        "Kya aapke paas brand colours, logo ya pasand ki websites hain jinko follow karein?",
        "References prevent redesign rounds.",
      );
    case "done":
      return q(
        "What must be working for you to approve the website as finished?",
        "Website ko final approve karne ke liye kya-kya kaam karna chahiye?",
        "A clear finish line avoids endless changes.",
      );
    case "hosting":
      return q(
        "Do you already own a domain and hosting, or should we arrange them?",
        "Kya aapke paas domain aur hosting pehle se hai, ya hum arrange karein?",
        "Domain and hosting are a separate cost and setup task.",
      );
    case "devices":
      return q("Should the site work equally well on phones and computers?", "Kya site phone aur computer dono pe achhe se chalni chahiye?", "Most customers will visit on a phone.");
    case "languages":
      return q("Which languages should the website be in?", "Website kin languages mein honi chahiye?", "Each extra language adds content and testing work.");
    case "revisions":
      return q("How many rounds of changes should the price include?", "Price mein changes ke kitne rounds include hone chahiye?", "Revision limits keep the project on budget.");
    case "platforms":
      return q(
        "Should the app be for Android, iPhone (iOS) or both?",
        "App Android ke liye chahiye, iPhone (iOS) ke liye, ya dono?",
        vagueTerms.length ? `${vagueTerms.join(", ")} does not name the platforms.` : "Each platform is a separate build, test and store listing.",
      );
    case "accounts":
      return q(
        "Will users need to sign up or log in? If yes, how (phone OTP, e-mail or Google)?",
        "Kya users ko sign up ya login karna hoga? Agar haan, to kaise (phone OTP, e-mail ya Google)?",
        "Log-in adds accounts, security and password-reset work.",
      );
    case "storeListing":
      return q(
        "Who will publish the app on the Play Store / App Store, and under whose developer account?",
        "App ko Play Store / App Store pe kaun publish karega, aur kiske developer account se?",
        "Store accounts have their own fees and review times.",
      );
    case "backend":
      return q(
        "Where should the app's data be kept, and do you need an admin panel to manage it?",
        "App ka data kahan rakha jaye, aur kya use manage karne ke liye admin panel chahiye?",
        "An admin panel and server are a large part of the work.",
      );
    case "products":
      return q(
        "What will you sell, and roughly how many products at launch?",
        "Aap kya bechenge, aur launch pe lagbhag kitne products honge?",
        "The number of products sets the catalogue and upload work.",
      );
    case "payments":
      return q(
        "How should customers pay: UPI, card, cash on delivery, or a mix?",
        "Customer kaise pay karenge: UPI, card, cash on delivery, ya sab?",
        "Each payment method needs a gateway and testing.",
      );
    case "shipping":
      return q(
        "How will orders reach customers: delivery, courier or pickup, and to which areas?",
        "Order customer tak kaise pahunchega: delivery, courier ya pickup, aur kin areas mein?",
        "Shipping rules change checkout and pricing.",
      );
    case "policies":
      return q("What is your return, refund and exchange policy?", "Aapki return, refund aur exchange policy kya hai?", "Stores need these pages, and payment gateways ask for them.");
    case "cta":
      return q(
        "What is the one thing a visitor should do on this page (sign up, book a call, download, WhatsApp you)?",
        "Is page pe visitor ko ek kaunsa kaam karna chahiye (sign up, call book, download, ya WhatsApp)?",
        "A landing page is built around one action.",
      );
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

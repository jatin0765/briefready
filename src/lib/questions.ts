import { formatINR } from "./format";
import { formatDayMonth } from "./format";
import type { Question, SlotState } from "./types";

const MAX_QUESTIONS = 7;

/** The same question in Hindi (Devanagari), for clients who write in Hindi. Keyed by the Hinglish version. */
const HINDI: Record<string, string> = {
  "Is website se aapke business ko kya fayda chahiye, aur ye mainly kiske liye hai?": "इस वेबसाइट से आपके बिज़नेस को क्या फ़ायदा चाहिए, और यह मुख्य रूप से किनके लिए है?",
  "Kitne pages chahiye, aur kaun se (jaise Home, Menu, Gallery, Contact)?": "कितने पेज चाहिए, और कौन से (जैसे होम, मेनू, गैलरी, संपर्क)?",
  "Website pe online payment chahiye ya nahi?": "वेबसाइट पर ऑनलाइन पेमेंट चाहिए या नहीं?",
  "Booking ke time customer online pay karega, ya venue pe aake?": "बुकिंग के समय ग्राहक ऑनलाइन पेमेंट करेंगे, या वहाँ आकर?",
  "Online order mein customer pay kaise karega (UPI, card ya cash), aur order kaise milega (delivery ya pickup)?":
    "ऑनलाइन ऑर्डर में ग्राहक पेमेंट कैसे करेंगे (UPI, कार्ड या कैश), और ऑर्डर कैसे मिलेगा (डिलीवरी या पिकअप)?",
  "Website pe visitors kya kar paayein (jaise order, booking, aapse contact)?": "वेबसाइट पर लोग क्या कर पाएँ (जैसे ऑर्डर, बुकिंग, आपसे संपर्क)?",
  "Aapne do alag budget bataye. Hum kaunse budget ke hisaab se plan karein?": "आपने दो अलग बजट बताए। हम किस बजट के हिसाब से प्लान करें?",
  "Kya aap ek budget range bata sakte hain, taaki hum sahi scope suggest kar sakein?": "क्या आप एक बजट रेंज बता सकते हैं, ताकि हम सही काम सुझा सकें?",
  "Aapne do alag dates batayi. Asli deadline kaunsi hai?": "आपने दो अलग तारीखें बताईं। असली डेडलाइन कौन सी है?",
  "Website kis date tak live honi chahiye?": "वेबसाइट किस तारीख तक लाइव होनी चाहिए?",
  "Website ka text aur photos kaun dega?": "वेबसाइट का टेक्स्ट और फ़ोटो कौन देगा?",
  "Kya aapke paas brand colours, logo ya pasand ki websites hain jinko follow karein?": "क्या आपके पास ब्रांड के रंग, लोगो या पसंद की वेबसाइट्स हैं जिन्हें हम फ़ॉलो करें?",
  "Website ko final approve karne ke liye kya-kya kaam karna chahiye?": "वेबसाइट को फ़ाइनल मंज़ूरी देने के लिए क्या-क्या काम करना चाहिए?",
  "Kya aapke paas domain aur hosting pehle se hai, ya hum arrange karein?": "क्या आपके पास डोमेन और होस्टिंग पहले से है, या हम इंतज़ाम करें?",
  "Kya site phone aur computer dono pe achhe se chalni chahiye?": "क्या साइट फ़ोन और कंप्यूटर दोनों पर अच्छे से चलनी चाहिए?",
  "Website kin languages mein honi chahiye?": "वेबसाइट किन भाषाओं में होनी चाहिए?",
  "Price mein changes ke kitne rounds include hone chahiye?": "कीमत में बदलाव के कितने राउंड शामिल होने चाहिए?",
  "App Android ke liye chahiye, iPhone (iOS) ke liye, ya dono?": "ऐप Android के लिए चाहिए, iPhone (iOS) के लिए, या दोनों?",
  "Kya users ko sign up ya login karna hoga? Agar haan, to kaise (phone OTP, e-mail ya Google)?": "क्या यूज़र को साइन अप या लॉगिन करना होगा? अगर हाँ, तो कैसे (फ़ोन OTP, ई-मेल या Google)?",
  "App ko Play Store / App Store pe kaun publish karega, aur kiske developer account se?": "ऐप को Play Store / App Store पर कौन पब्लिश करेगा, और किसके डेवलपर अकाउंट से?",
  "App ka data kahan rakha jaye, aur kya use manage karne ke liye admin panel chahiye?": "ऐप का डेटा कहाँ रखा जाए, और क्या उसे संभालने के लिए एडमिन पैनल चाहिए?",
  "Aap kya bechenge, aur launch pe lagbhag kitne products honge?": "आप क्या बेचेंगे, और लॉन्च पर लगभग कितने प्रोडक्ट होंगे?",
  "Customer kaise pay karenge: UPI, card, cash on delivery, ya sab?": "ग्राहक पेमेंट कैसे करेंगे: UPI, कार्ड, कैश ऑन डिलीवरी, या सब?",
  "Order customer tak kaise pahunchega: delivery, courier ya pickup, aur kin areas mein?": "ऑर्डर ग्राहक तक कैसे पहुँचेगा: डिलीवरी, कूरियर या पिकअप, और किन इलाकों में?",
  "Aapki return, refund aur exchange policy kya hai?": "आपकी रिटर्न, रिफ़ंड और एक्सचेंज पॉलिसी क्या है?",
  "Is page pe visitor ko ek kaunsa kaam karna chahiye (sign up, call book, download, ya WhatsApp)?": "इस पेज पर विज़िटर को कौन सा एक काम करना चाहिए (साइन अप, कॉल बुक, डाउनलोड, या WhatsApp)?",
};

const MONTH_HI: Record<string, string> = {
  January: "जनवरी", February: "फ़रवरी", March: "मार्च", April: "अप्रैल", May: "मई", June: "जून",
  July: "जुलाई", August: "अगस्त", September: "सितंबर", October: "अक्टूबर", November: "नवंबर", December: "दिसंबर",
};

/** Hindi for a Hinglish question, including the ones built from the client's words. Falls back to the Hinglish. */
function hindiOf(h: string): string {
  if (HINDI[h]) return HINDI[h];
  let m = /^Aapne do alag page count bataye: (.+)\. Site mein kitne pages chahiye, aur kaun se\?$/.exec(h);
  if (m) return `आपने दो अलग पेज संख्या बताईं: ${m[1].replace(" and ", " और ")}। साइट में कितने पेज चाहिए, और कौन से?`;
  m = /^Aapne (.+) bataya\. Site mein kaun se pages chahiye, aur total kitne\?$/.exec(h);
  if (m) return `आपने ${m[1].replace(/ aur /g, " और ")} बताया। साइट में कौन से पेज चाहिए, और कुल कितने?`;
  m = /^Aapne (.+) look bola\. Kya aap 2-3 websites share kar sakte hain jo aapko pasand hain\?$/.exec(h);
  if (m) return `आपने ${m[1]} लुक कहा। क्या आप 2-3 वेबसाइट्स भेज सकते हैं जो आपको पसंद हैं?`;
  m = /^Bas confirm kar dein: kya budget (.+) hai\?$/.exec(h);
  if (m) return `बस पक्का कर दें: क्या बजट ${m[1]} है?`;
  m = /^Aapne (\d+)–(\d+) pages bataye\. Exactly kitne pages chahiye, aur kaun se\?$/.exec(h);
  if (m) return `आपने ${m[1]}–${m[2]} पेज बताए। ठीक-ठीक कितने पेज चाहिए, और कौन से?`;
  m = /^Kya launch (.+) ko hai\?$/.exec(h);
  if (m) return `क्या लॉन्च ${m[1].replace(/[A-Z][a-z]+/, (mo) => MONTH_HI[mo] ?? mo)} को है?`;
  return h;
}

/** One plain question that would settle this slot, written for the client, in English and Hinglish. */
export function slotQuestion(s: SlotState, noun = "website"): Question {
  // Questions are written for a website; for an app or a store the noun changes ("What should this app achieve...").
  const n = (t: string) => {
    if (noun === "website") return t;
    const out = t.replace(/(?<![\p{L}])(?:[Ww]ebsite|site)(s?)(?![\p{L}])/gu, (m, plural: string) => {
      const w = noun + plural;
      return m[0] === "W" ? w.charAt(0).toUpperCase() + w.slice(1) : w;
    });
    // An app has screens, not pages.
    return noun === "app" ? out.replace(/(?<![\p{L}])([Pp])age(s?)(?![\p{L}])/gu, (_, p: string, pl: string) => `${p === "P" ? "S" : "s"}creen${pl}`) : out;
  };
  const NOUN_HI: Record<string, string> = { app: "ऐप", "online store": "ऑनलाइन स्टोर", "landing page": "लैंडिंग पेज" };
  const nh = (t: string) => {
    if (noun === "website") return t;
    const out = t.replace(/वेबसाइट्स|वेबसाइट|साइट/g, () => NOUN_HI[noun] ?? noun);
    return noun === "app" ? out.replace(/पेज/g, "स्क्रीन") : out;
  };
  const q = (text: string, hinglish: string, why: string): Question => ({
    id: `q-${s.id}`,
    slot: s.id,
    priority: s.priority,
    text: n(text),
    hinglish: n(hinglish),
    hindi: nh(hindiOf(hinglish)),
    why: n(why),
  });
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
      const range = s.reasons.map((r) => /^A range: (\d+)–(\d+) pages$/.exec(r)).find(Boolean);
      if (range)
        return q(
          `You mentioned ${range[1]}–${range[2]} pages. How many pages exactly, and which ones?`,
          `Aapne ${range[1]}–${range[2]} pages bataye. Exactly kitne pages chahiye, aur kaun se?`,
          "A range leaves the price open by a page or more.",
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
      {
        // An amount was written but is not confirmed (for example inside a line that reads like an instruction to an AI):
        // ask the client to confirm that amount instead of asking for a budget as if none was given.
        const amount = s.items.flatMap((i) => i.values.amounts)[0];
        if (amount && !vagueTerms.length) {
          const a = formatINR(amount);
          return q(`Just to confirm: is the budget ${a}?`, `Bas confirm kar dein: kya budget ${a} hai?`, "An amount was given, but it needs confirmation before it goes into the brief.");
        }
      }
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

/** The question in the chosen language: English, Hinglish or Hindi (Devanagari). */
export function questionIn(q: Question, lang: string): string {
  if (lang === "hinglish") return q.hinglish;
  if (lang === "hindi") return q.hindi ?? q.hinglish;
  return q.text;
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

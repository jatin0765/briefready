/**
 * Hindi (Devanagari) and Hinglish support.
 *
 * Quotes are always matched in the client's own script: nothing here changes what
 * is quoted or highlighted. This module only builds a "reading copy" of a piece of
 * text in Latin words, which the value finders (amounts, dates, page counts) and the
 * rule check read. A Devanagari word that is not in the list below is left as it is,
 * so an unknown word can never make a requirement Confirmed: it can only fail to help.
 */

/** Devanagari digits ० to ९ become 0 to 9 (one character each, so offsets do not move). */
export function asciiDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}

/**
 * Devanagari words and phrases, and the Latin words the rest of the code already understands.
 * Mostly English loanwords written in Devanagari (वेबसाइट, पेमेंट) plus core Hindi words.
 */
const DEV: [string, string][] = [
  // Deliverables and business
  ["वेबसाइट", "website"], ["वेब साइट", "website"], ["साइट", "site"], ["वेब", "web"], ["ऐप", "app"], ["एप", "app"], ["मोबाइल ऐप", "mobile app"],
  ["ऑनलाइन स्टोर", "online store"], ["ऑनलाइन दुकान", "online store"], ["लैंडिंग पेज", "landing page"], ["ब्लॉग", "blog"], ["पोर्टफोलियो", "portfolio"],
  ["दुकान", "shop"], ["शॉप", "shop"], ["स्टोर", "store"], ["बेकरी", "bakery"], ["रेस्टोरेंट", "restaurant"], ["रेस्टोरेन्ट", "restaurant"], ["होटल", "hotel"],
  ["क्लिनिक", "clinic"], ["जिम", "gym"], ["स्कूल", "school"], ["कोचिंग", "coaching"], ["सैलून", "salon"], ["कैफ़े", "cafe"], ["कैफे", "cafe"],
  ["बिज़नेस", "business"], ["बिजनेस", "business"], ["व्यापार", "business"], ["कंपनी", "company"], ["स्टूडियो", "studio"], ["ब्रांड", "brand"],
  ["के लिए", "for our"], ["ताकि", "so that"], ["लॉन्च", "launch"], ["खोल रहे", "opening"], ["शुरू कर रहे", "launching"],
  // Pages
  ["पेज", "page"], ["पेजेस", "pages"], ["पेजेज़", "pages"], ["पन्ने", "pages"], ["पन्ना", "page"], ["होम", "home"], ["होमपेज", "homepage"],
  ["मेनू", "menu"], ["मेन्यू", "menu"], ["गैलरी", "gallery"], ["संपर्क", "contact"], ["कॉन्टैक्ट", "contact"], ["अबाउट", "about"],
  ["सर्विसेज", "services"], ["सर्विसेज़", "services"], ["सेवाएं", "services"], ["सेवाएँ", "services"], ["प्रोडक्ट्स", "products"], ["प्रोडक्ट", "products"],
  ["उत्पाद", "products"], ["कोर्स", "courses"], ["क्लासेस", "classes"], ["दिखाना", "show"], ["दिखाने", "show"], ["दिखे", "show"], ["दिखाएं", "show"], ["दिखाओ", "show"],
  // Features
  ["ऑर्डर", "order"], ["आर्डर", "order"], ["ऑनलाइन", "online"], ["बुकिंग", "booking"], ["बुक", "book"], ["अपॉइंटमेंट", "appointment"],
  ["पेमेंट", "payment"], ["भुगतान", "payment"], ["यूपीआई", "upi"], ["कैश ऑन डिलीवरी", "cash on delivery"], ["कैश", "cash"],
  ["होम डिलीवरी", "home delivery"], ["डिलीवरी", "delivery"], ["पिकअप", "pickup"], ["कूरियर", "courier"], ["शिपिंग", "shipping"],
  ["लॉगिन", "login"], ["लॉग इन", "log in"], ["साइन अप", "sign up"], ["फ़ॉर्म", "form"], ["फॉर्म", "form"], ["व्हाट्सएप", "whatsapp"], ["व्हाट्सऐप", "whatsapp"],
  ["कार्ट", "cart"], ["ग्राहक", "customers"], ["कस्टमर", "customers"], ["लोग", "people"], ["चैट", "chat"], ["सर्च", "search"], ["मैप", "map"],
  // Budget
  ["बजट", "budget"], ["कीमत", "price"], ["खर्च", "cost"], ["रुपये", "rupees"], ["रुपए", "rupees"], ["रुपया", "rupees"], ["रु.", "rs"], ["रु", "rs"],
  ["लाख", "lakh"], ["हज़ार", "thousand"], ["हजार", "thousand"], ["करोड़", "crore"],
  // Dates and durations
  ["जनवरी", "january"], ["फरवरी", "february"], ["फ़रवरी", "february"], ["मार्च", "march"], ["अप्रैल", "april"], ["मई", "may"], ["जून", "june"],
  ["जुलाई", "july"], ["अगस्त", "august"], ["सितंबर", "september"], ["सितम्बर", "september"], ["अक्टूबर", "october"], ["अक्तूबर", "october"],
  ["नवंबर", "november"], ["नवम्बर", "november"], ["दिसंबर", "december"], ["दिसम्बर", "december"],
  ["दिन", "days"], ["हफ़्ते", "weeks"], ["हफ्ते", "weeks"], ["हफ़्ता", "week"], ["हफ्ता", "week"], ["सप्ताह", "weeks"], ["महीने", "months"], ["महीना", "month"],
  ["से पहले", "before"], ["तक", "by"], ["डेडलाइन", "deadline"], ["लाइव", "live"], ["तारीख", "date"], ["तारीख़", "date"],
  // Content, design, hosting, devices, languages, revisions
  ["फोटो", "photos"], ["फ़ोटो", "photos"], ["तस्वीरें", "photos"], ["तस्वीर", "photo"], ["कंटेंट", "content"], ["टेक्स्ट", "text"], ["जानकारी", "details"],
  ["लोगो", "logo"], ["रंग", "colours"], ["कलर", "colours"], ["डिज़ाइन", "design"], ["डिजाइन", "design"], ["थीम", "theme"], ["जैसी", "like"], ["जैसा", "like"],
  ["डोमेन", "domain"], ["होस्टिंग", "hosting"], ["सर्वर", "server"], ["मोबाइल", "mobile"], ["फ़ोन", "phone"], ["फोन", "phone"], ["कंप्यूटर", "desktop"],
  ["एंड्रॉइड", "android"], ["एंड्रॉयड", "android"], ["आईफोन", "iphone"], ["आईफ़ोन", "iphone"],
  ["हिंदी", "hindi"], ["हिन्दी", "hindi"], ["अंग्रेज़ी", "english"], ["अंग्रेजी", "english"], ["इंग्लिश", "english"], ["बदलाव", "changes"], ["रिवीज़न", "revisions"],
  // People and things clients often name
  ["मरीज़", "patients"], ["मरीज", "patients"], ["मरीज़ों", "patients"], ["डॉक्टर", "doctors"], ["डॉक्टर्स", "doctors"], ["डॉक्टरों", "doctors"],
  ["छात्र", "students"], ["छात्रों", "students"], ["स्टूडेंट्स", "students"], ["स्टूडेंट", "students"], ["बच्चे", "children"], ["बच्चों", "children"],
  ["शिक्षक", "teachers"], ["टीचर्स", "teachers"], ["टीचर", "teachers"], ["ट्रेनर", "trainers"], ["ट्रेनर्स", "trainers"], ["सदस्य", "members"], ["मेंबर्स", "members"],
  ["यूज़र", "users"], ["यूज़र्स", "users"], ["यूजर", "users"], ["मेहमान", "guests"], ["क्लास", "classes"], ["कोर्सेज", "courses"], ["फ़ीस", "fees"], ["फीस", "fees"],
  ["कपड़े", "clothes"], ["कपड़ों", "clothes"], ["साड़ी", "sarees"], ["साड़ियाँ", "sarees"], ["साड़ियां", "sarees"], ["गहने", "jewellery"], ["केक", "cakes"], ["मिठाई", "sweets"],
  ["खाना", "food"], ["कमरे", "rooms"], ["रूम", "rooms"], ["टेबल", "table"], ["इवेंट", "events"], ["इवेंट्स", "events"], ["रिव्यू", "reviews"], ["रिव्यूज़", "reviews"],
  ["प्रोफ़ाइल", "profile"], ["प्रोफाइल", "profile"], ["अकाउंट", "account"], ["ओटीपी", "otp"], ["रजिस्टर", "register"], ["रजिस्ट्रेशन", "registration"],
  ["नोटिफिकेशन", "notifications"], ["एडमिन", "admin"], ["डैशबोर्ड", "dashboard"], ["फ़िल्टर", "filter"], ["न्यूज़लेटर", "newsletter"], ["ट्रैक", "track"],
  ["लोकेशन", "location"], ["नक्शा", "map"], ["ईमेल", "email"], ["ई-मेल", "email"], ["वीडियो", "videos"], ["डाउनलोड", "download"], ["अपलोड", "upload"],
  ["सर्टिफिकेट", "certificate"], ["डोनेशन", "donation"], ["दान", "donation"], ["टिकट", "tickets"],
  // Grammar words the rules read
  ["हम", "we"], ["हमें", "we need"], ["मुझे", "i need"], ["चाहिए", "need"], ["चाहिये", "need"], ["देंगे", "will provide"], ["दे देंगे", "will provide"],
  ["भेज देंगे", "will send"], ["भेजेंगे", "will send"], ["नहीं", "no"], ["नही", "no"], ["मत", "do not"], ["बिना", "without"], ["शायद", "maybe"],
  ["बाद में", "later"], ["अगर", "if"], ["और", "and"], ["भी", "also"], ["सब", "all"],
  ["एक", "one"], ["दो", "two"], ["तीन", "three"], ["चार", "four"], ["पांच", "five"], ["पाँच", "five"], ["छह", "six"], ["सात", "seven"], ["आठ", "eight"],
  ["नौ", "nine"], ["दस", "ten"],
];

/** Romanised Hinglish words the value finders and rules do not know yet, and their English. */
const ROMAN: [string, string][] = [
  ["rupaye", "rupees"], ["rupaiye", "rupees"], ["rupay", "rupees"], ["rupiya", "rupees"], ["rupiye", "rupees"],
  ["hazaar", "thousand"], ["hazar", "thousand"], ["hajar", "thousand"],
  ["mahina", "month"], ["mahine", "months"], ["hafta", "week"], ["hafte", "weeks"], ["din", "days"],
  ["tareekh", "date"], ["tarikh", "date"], ["pehle", "before"], ["se pehle", "before"],
  ["panne", "pages"], ["pej", "page"], ["dukaan", "shop"], ["dukan", "shop"],
  ["bhugtan", "payment"], ["graahak", "customers"], ["grahak", "customers"],
];

const W = (src: string) => `(?<![\\p{L}\\p{N}\\p{M}])(?:${src})(?![\\p{L}\\p{N}\\p{M}])`;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function build(pairs: [string, string][]): { re: RegExp; map: Map<string, string> } {
  const map = new Map<string, string>();
  for (const [k, v] of pairs) map.set(k.normalize("NFC").toLowerCase(), v);
  const keys = [...map.keys()].sort((a, b) => b.length - a.length).map(esc);
  return { re: new RegExp(W(keys.join("|")), "giu"), map };
}

const DEV_TABLE = build(DEV);
const ROMAN_TABLE = build(ROMAN);

/** True if the text has any Devanagari letters. */
export function hasDevanagari(s: string): boolean {
  return /[ऀ-ॿ]/.test(s);
}

/**
 * A Latin "reading copy" of the text for value finders and rules. Lengths change, so it is
 * never used for offsets or quotes.
 */
export function shadow(text: string): string {
  let t = asciiDigits(text.normalize("NFC"));
  if (hasDevanagari(t)) t = t.replace(DEV_TABLE.re, (m) => ` ${DEV_TABLE.map.get(m.toLowerCase()) ?? m} `).replace(/[।॥]/g, ".");
  t = t.replace(ROMAN_TABLE.re, (m) => ROMAN_TABLE.map.get(m.toLowerCase()) ?? m);
  // "50 thousand rupees" reads as an amount; "₹ 50 thousand" too. Collapse doubled spaces from the swaps.
  return t.replace(/[ \t]{2,}/g, " ").replace(/ ([,.!?;:])/g, "$1");
}

/** English words a Devanagari word stands for (for the support check). */
export function devanagariSynonyms(word: string): string[] {
  const v = DEV_TABLE.map.get(word.normalize("NFC").toLowerCase());
  return v ? v.split(" ") : [];
}

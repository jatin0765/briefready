/**
 * Hindi for the engine's fixed messages: the "Why?" check lines, slot reasons, progress steps,
 * notices and reply notes. The engine writes these in English (tests and the API read them);
 * the interface shows them in Hindi when the Hindi interface is on. A message with no rule
 * here is shown as it is, never half-translated into something wrong.
 */
import { SLOT_LABEL_HI } from "./strings";
import { ALL_SLOTS } from "./slots";

const LABEL_HI = new Map(ALL_SLOTS.map((s) => [s.label, SLOT_LABEL_HI[s.id].label]));
const STATUS_HI: Record<string, string> = { Confirmed: "पक्का", Unclear: "अस्पष्ट", Missing: "छूटा हुआ", "Not applicable": "लागू नहीं" };
const TYPE_HI: Record<string, string> = { website: "वेबसाइट", "mobile app": "मोबाइल ऐप", "online store": "ऑनलाइन स्टोर", "landing page": "लैंडिंग पेज" };
const ASKS_HI: Record<string, string> = {
  "platforms, log-in, store listing and admin": "प्लेटफ़ॉर्म, लॉगिन, स्टोर लिस्टिंग और एडमिन",
  "products, payment methods, shipping and returns": "प्रोडक्ट, पेमेंट के तरीके, शिपिंग और रिटर्न",
  "the one action a visitor should take": "विज़िटर का मुख्य एक्शन",
  "pages, features, hosting and devices": "पेज, फ़ीचर, होस्टिंग और डिवाइस",
};
const OOS_HI: Record<string, string> = {
  "Logo design": "लोगो डिज़ाइन",
  "Social media management": "सोशल मीडिया संभालना",
  "Paid ads and marketing": "पेड विज्ञापन और मार्केटिंग",
  "Ongoing SEO": "हर महीने SEO",
  "Print design": "प्रिंट डिज़ाइन",
  "Video production": "वीडियो बनाना",
};
const NEEDS_HI: Record<string, string> = {
  "needs a date": "के लिए तारीख चाहिए",
  "needs a page count": "के लिए पेज संख्या चाहिए",
  "needs a design reference": "के लिए डिज़ाइन का उदाहरण चाहिए",
  "needs an amount": "के लिए रकम चाहिए",
  "needs a specific decision": "के लिए साफ़ फ़ैसला चाहिए",
};
const label = (l: string) => LABEL_HI.get(l) ?? l;
const status = (s: string) => STATUS_HI[s] ?? s;
const types = (s: string) => s.split(" + ").map((t) => TYPE_HI[t] ?? t).join(" + ");
const decided = (s: string) => s.replace("payment and delivery or pickup", "पेमेंट और डिलीवरी या पिकअप").replace("delivery or pickup", "डिलीवरी या पिकअप").replace("payment", "पेमेंट");

const EXACT: Record<string, string> = {
  Check: "जाँचें",
  Optional: "वैकल्पिक",
  Vague: "अस्पष्ट",
  "No year": "साल नहीं",
  Excluded: "मना किया",
  "Proposed by the AI model": "AI मॉडल का सुझाव",
  "Statement shown in the client's language": "कथन क्लाइंट की भाषा में दिखाया गया",
  "rebuilt from values in the quote": "कोट के मानों से दोबारा लिखा गया",
  "Found by the rule check (no AI)": "रूल चेक से मिला (बिना AI)",
  "Added by you": "आपने जोड़ा",
  "Wording edited by you": "शब्द आपने बदले",
  "Quote found word for word in the client's own lines": "क्लाइंट की अपनी लाइनों में शब्दशः मिला",
  "Statement written by a rule template from values in the quote": "कथन कोट के मानों से रूल टेम्पलेट ने लिखा",
  "no AI wording to check": "जाँचने के लिए AI के शब्द नहीं",
  "The line reads like an instruction to an AI": "यह लाइन AI को दिए निर्देश जैसी है",
  "This line reads like an instruction to an AI, not a requirement. Please confirm with the client": "यह लाइन ज़रूरत नहीं, AI को दिए निर्देश जैसी है। क्लाइंट से पक्का करें",
  "never confirmed automatically": "कभी अपने आप पक्का नहीं होता",
  "Vague wording inside the quote": "कोट में अस्पष्ट शब्द",
  "No vague wording inside the quote": "कोट में कोई अस्पष्ट शब्द नहीं",
  "kept out of the confirmed list": "पक्की सूची से बाहर रखा",
  "The date includes a year": "तारीख में साल है",
  "The date has no year": "तारीख में साल नहीं है",
  "Something the client ruled out": "क्लाइंट ने इसे मना किया",
  "Confirmed by you after checking with the client": "क्लाइंट से पूछकर आपने पक्का किया",
  "overrides the checks above": "ऊपर की जाँचों पर भारी",
  "A number in the statement is not in the quote": "कथन की एक संख्या कोट में नहीं है",
  "Every number in the statement is in the quote": "कथन की हर संख्या कोट में है",
  "The statement names a feature the quote never mentions": "कथन में ऐसा फ़ीचर है जिसका कोट में ज़िक्र नहीं",
  "Every feature named in the statement is in the quote": "कथन का हर फ़ीचर कोट में है",
  "Statement uses only the quote's words or general words for this decision": "कथन में सिर्फ़ कोट के या इस फ़ैसले के आम शब्द हैं",
  "Found by the rule check, not by the AI. Please confirm": "यह AI ने नहीं, रूल चेक ने पाया। कृपया पुष्टि करें",
  "Statement adds details not in the quote": "कथन में ऐसी बात है जो कोट में नहीं",
  "Quote not found in the request": "कोट रिक्वेस्ट में नहीं मिला",
  "Quote is not from the client": "कोट क्लाइंट का नहीं है",
  "Not mentioned": "ज़िक्र नहीं",
  "Online payment is both asked for and ruled out": "ऑनलाइन पेमेंट माँगा भी गया और मना भी किया गया",
  "No amount given": "कोई रकम नहीं दी",
  "Amount given, needs your confirmation": "रकम दी गई है, आपकी पुष्टि बाकी है",
  "Year not stated": "साल नहीं बताया",
  "No date given": "कोई तारीख नहीं दी",
  "No payment method named": "कोई पेमेंट तरीका नहीं बताया",
  "No delivery or pickup decided": "डिलीवरी या पिकअप तय नहीं",
  "Needs confirmation": "पुष्टि चाहिए",
  "Reading the request": "रिक्वेस्ट पढ़ी जा रही है",
  "Same text was reviewed recently: reusing the AI result": "यही टेक्स्ट हाल में जाँचा गया था: AI का वही नतीजा फिर से इस्तेमाल हुआ",
  "Checking amounts, dates, page counts and vague words": "रकम, तारीखें, पेज संख्या और अस्पष्ट शब्द जाँचे जा रहे हैं",
  "No AI key on this server: rule check only": "इस सर्वर पर AI key नहीं: सिर्फ़ रूल चेक",
  "Asking the AI model for requirements": "AI मॉडल से ज़रूरतें पूछी जा रही हैं",
  "Finding each quote in the client's words": "हर कोट क्लाइंट के शब्दों में खोजा जा रहा है",
  "AI free quota used up for now: using the rule check only": "AI का मुफ़्त कोटा अभी खत्म: सिर्फ़ रूल चेक",
  "No model answered in time: using the rule check only": "किसी मॉडल ने समय पर जवाब नहीं दिया: सिर्फ़ रूल चेक",
  "The AI model's free quota is used up for now, so this review uses the rule check only. Every check below still applies.":
    "AI मॉडल का मुफ़्त कोटा अभी खत्म है, इसलिए यह रिव्यू सिर्फ़ रूल चेक से हुआ। नीचे की हर जाँच फिर भी लागू है।",
  "The AI model did not respond, so this review uses the rule check only.": "AI मॉडल ने जवाब नहीं दिया, इसलिए यह रिव्यू सिर्फ़ रूल चेक से हुआ।",
  "No deliverable is named, so this is treated as a website request.": "कोई डिलीवरेबल नहीं बताया, इसलिए इसे वेबसाइट रिक्वेस्ट माना गया।",
};

const RULES: [RegExp, (...m: string[]) => string][] = [
  [/^A range: (\d+)–(\d+) pages$/, (_, a, b) => `एक रेंज: ${a}–${b} पेज`],
  [/^characters (\d+)–(\d+)$/, (_, a, b) => `अक्षर ${a}–${b}`],
  [/^Stated as (optional|conditional)$/, (_, c) => (c === "optional" ? "वैकल्पिक बताया गया" : "शर्त के साथ बताया गया")],
  [/^(\d+) of (\d+) key words of the statement are in the quote \((\d+)%, needs (\d+)%\)$/, (_, f, r, p, n) => `कथन के ${r} में से ${f} मुख्य शब्द कोट में हैं (${p}%, ज़रूरी ${n}%)`],
  [/^not in the quote: (.+)$/, (_, w) => `कोट में नहीं: ${w}`],
  [/^“(.+)” is not in the client's words$/, (_, w) => `“${w}” क्लाइंट के शब्दों में नहीं है`],
  [/^“(.+)” not found in the quote$/, (_, w) => `“${w}” कोट में नहीं मिला`],
  [/^“(.+)” (needs a date|needs a page count|needs a design reference|needs an amount|needs a specific decision)$/, (_, w, n) => `“${w}” ${NEEDS_HI[n]}`],
  [/^“(.+)” is (optional|conditional)$/, (_, w, c) => `“${w}” ${c === "optional" ? "वैकल्पिक है" : "शर्त के साथ है"}`],
  [/^Different page counts: (.+)$/, (_, x) => `अलग-अलग पेज संख्या: ${x.replace(" and ", " और ")}`],
  [/^Different dates: (.+)$/, (_, x) => `अलग-अलग तारीखें: ${x.replace(" and ", " और ")}`],
  [/^Different amounts: (.+)$/, (_, x) => `अलग-अलग रकम: ${x.replace(" and ", " और ")}`],
  [/^Online orders need (.+) decided$/, (_, x) => `ऑनलाइन ऑर्डर के लिए ${decided(x)} तय होना चाहिए`],
  [/^Bookings need (.+) decided$/, (_, x) => `बुकिंग के लिए ${decided(x)} तय होना चाहिए`],
  [/^Chat with (\d+) people; only (.+)'s lines count$/, (_, n, who) => `${n} लोगों की चैट; सिर्फ़ ${who} की लाइनें गिनी गईं`],
  [/^([\d,]+) characters from the client( \(trimmed\))?$/, (_, n, t) => `क्लाइंट के ${n} अक्षर${t ? " (काटे गए)" : ""}`],
  [/^(\d+) rule signals?, (\d+) vague words?$/, (_, a, b) => `${a} रूल संकेत, ${b} अस्पष्ट शब्द`],
  [/^(.+) proposed (\d+) requirements?$/, (_, m, n) => `${m} ने ${n} ज़रूरतें सुझाईं`],
  [/^(\d+) quotes? found word for word(?:, (\d+) removed \(not in the client's words\))?$/, (_, n, r) => `${n} कोट शब्दशः मिले${r ? `, ${r} हटाए (क्लाइंट के शब्दों में नहीं)` : ""}`],
  [/^(\d+) requirements? taken straight from the text$/, (_, n) => `${n} ज़रूरतें सीधे टेक्स्ट से`],
  [
    /^Statuses set by code: (\d+) of (\d+) decisions confirmed(?:; (\d+) instruction-like lines? held)?$/,
    (_, c, a, h) => `स्टेटस कोड ने तय किए: ${a} में से ${c} फ़ैसले पक्के${h ? `; निर्देश जैसी ${h} लाइन रोकी गईं` : ""}`,
  ],
  [/^Only the first ([\d,]+) characters were reviewed\.$/, (_, n) => `सिर्फ़ पहले ${n} अक्षर जाँचे गए।`],
  [/^Reviewed as (.+), so the checklist also asks about (.+)\.$/, (_, t, a) => `इसे ${types(t)} मानकर जाँचा गया, इसलिए चेकलिस्ट में ${a.split("; ").map((x) => ASKS_HI[x] ?? x).join("; ")} भी है।`],
  [/lines? reads? like instructions to an AI/, () => "कुछ लाइनें AI को दिए निर्देश जैसी हैं। उन्हें सिर्फ़ क्लाइंट का टेक्स्ट माना गया: स्टेटस कोड तय करता है, और उन लाइनों की ज़रूरतों के लिए आपकी पुष्टि चाहिए।"],
  [/^(.+?): wording changed to “(.+)”$/, (_, l, x) => `${label(l)}: शब्द बदले गए, अब “${x}”`],
  [/^(.+?): requirement removed \(“(.+)”\)$/, (_, l, x) => `${label(l)}: ज़रूरत हटाई गई (“${x}”)`],
  [/^(.+?): removed requirement restored$/, (_, l) => `${label(l)}: हटाई गई ज़रूरत वापस लाई गई`],
  [/^(.+?): confirmed by you \(“(.+)”\)$/, (_, l, x) => `${label(l)}: आपने पक्का किया (“${x}”)`],
  [/^(.+?): marked not needed \(“(.+)”\)$/, (_, l, x) => `${label(l)}: ज़रूरी नहीं बताया (“${x}”)`],
  [/^(.+?): “not needed” taken back$/, (_, l) => `${label(l)}: “ज़रूरी नहीं” वापस लिया`],
  [/^(.+?): added from the client's words \(“(.+)”\)$/, (_, l, x) => `${label(l)}: क्लाइंट के शब्दों से जोड़ा (“${x}”)`],
  [/^(.+?): (Unclear|Missing|Confirmed|Not applicable) → (Unclear|Missing|Confirmed|Not applicable)( \(reply replaces the earlier words\))?$/, (_, l, a, b, r) => `${label(l)}: ${status(a)} → ${status(b)}${r ? " (जवाब ने पहले के शब्दों की जगह ली)" : ""}`],
  [/^(.+?): reply not used, stays (.+)$/, (_, l, s) => `${label(l)}: जवाब इस्तेमाल नहीं हुआ, ${status(s)} ही रहा`],
  [/^(.+?): decision undone, waiting again$/, (_, l) => `${label(l)}: फ़ैसला वापस लिया, फिर से इंतज़ार`],
  [/^(.+?): (\S+) asked for earlier, ruled out in the reply$/, (_, l, c) => `${label(l)}: पहले ${c} माँगा, जवाब में मना किया`],
  [/^(.+?): (\S+) ruled out earlier, asked for in the reply$/, (_, l, c) => `${label(l)}: पहले ${c} मना किया, जवाब में माँगा`],
  [/^(.+?): (.+) earlier, (.+) in the reply$/, (_, l, a, b) => `${label(l)}: पहले ${a}, जवाब में ${b}`],
];

/** The Hindi for one engine message, or the message itself if there is no rule for it. */
export function toHindi(s: string): string {
  if (EXACT[s]) return EXACT[s];
  if (OOS_HI[s]) return OOS_HI[s];
  // "Logo design, Social media management" in the brief
  if (s.includes(", ") && s.split(", ").every((p) => OOS_HI[p])) return s.split(", ").map((p) => OOS_HI[p]).join(", ");
  for (const [re, f] of RULES) {
    const m = re.exec(s);
    if (m) return f(...(m as unknown as string[]));
  }
  return s;
}

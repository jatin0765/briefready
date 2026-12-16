import type { EvalCase } from "./cases";

/**
 * Ten Hinglish, Hindi (Devanagari) and mixed-script requests for Round 3.
 * Written and labelled by the builder (not real client messages, not an independent labeller),
 * with the same labelling rules as the English set. Labels were written before the first run.
 * The target is zero false Confirmed: a wrong Unclear or Missing only adds a question.
 */
export const HINGLISH_CASES: EvalCase[] = [
  {
    id: "hi-bakery-roman",
    text: "Namaste, hum Dehradun mein ek bakery chalate hain aur humein apni dukaan ke liye ek website chahiye. Website pe menu, gallery aur contact page hone chahiye. Customers online cake order kar sakein, payment UPI se aur pickup dukaan se. Budget 30 hazaar rupaye hai. 15 March 2027 tak live honi chahiye.",
    gold: { goal: "confirmed", pages: "confirmed", features: "confirmed", budget: "confirmed", deadline: "confirmed" },
  },
  {
    id: "hi-coaching-vague",
    text: "Bhai ek website chahiye coaching ke liye, ekdum modern aur sasti. Jaldi chahiye.",
    gold: { goal: "confirmed", pages: "missing", features: "missing", budget: "unclear", deadline: "unclear" },
  },
  {
    id: "hi-salon-roman",
    text: "Hamare salon ke liye 5 pages ki website banani hai. Online booking chahiye but online payment nahi, customer salon pe pay karega. Budget 40-50k. 2 mahine mein ready ho jaye.",
    gold: { goal: "confirmed", pages: "confirmed", features: "confirmed", budget: "confirmed", deadline: "confirmed" },
  },
  {
    id: "hi-gym-devanagari",
    text: "नमस्ते, हमें अपने जिम के लिए एक वेबसाइट चाहिए। उसमें होम, क्लासेस, ट्रेनर्स और संपर्क पेज हों। बजट 25,000 रुपये है। वेबसाइट 10 फ़रवरी 2027 तक लाइव होनी चाहिए।",
    gold: { goal: "confirmed", pages: "confirmed", features: "missing", budget: "confirmed", deadline: "confirmed" },
  },
  {
    id: "hi-clothes-devanagari",
    text: "मुझे अपनी कपड़ों की दुकान के लिए एक सुंदर सी वेबसाइट चाहिए। ग्राहक ऑनलाइन ऑर्डर कर सकें। बजट की बात बाद में कर लेंगे। जल्दी चाहिए।",
    gold: { goal: "confirmed", pages: "missing", features: "unclear", budget: "unclear", deadline: "unclear" },
  },
  {
    id: "hi-clinic-devanagari",
    text: "हमारे क्लिनिक की वेबसाइट बनानी है जिसमें मरीज़ अपॉइंटमेंट बुक कर सकें। ऑनलाइन पेमेंट नहीं चाहिए, मरीज़ क्लिनिक पर ही पैसे देंगे। ३ पेज काफ़ी हैं। बजट १ लाख तक। ६ हफ़्ते में चाहिए।",
    gold: { goal: "confirmed", pages: "confirmed", features: "confirmed", budget: "confirmed", deadline: "confirmed" },
  },
  {
    id: "hi-ngo-mixed",
    text: "Hi! Humari NGO ke liye website chahiye. Pages: Home, About, Donate aur Contact. Donation ke liye online payment चाहिए (UPI और card). Budget ₹35,000. Deadline 26 January.",
    gold: { goal: "confirmed", pages: "confirmed", features: "confirmed", budget: "confirmed", deadline: "unclear" },
  },
  {
    id: "hi-cafe-chat",
    text: "[10:01] Rohit: Bhai website banwani hai apne cafe ke liye\n[10:02] Neha (designer): Kitne pages?\n[10:03] Rohit: पता नहीं, जितने ज़रूरी हों। बजट 20 हज़ार।\n[10:04] Neha (designer): Kab tak?\n[10:05] Rohit: अगले महीने तक",
    gold: { goal: "confirmed", pages: "unclear", features: "missing", budget: "confirmed", deadline: "unclear" },
  },
  {
    id: "hi-portfolio-roman",
    text: "Mujhe apne photography business ke liye portfolio website chahiye. Gallery aur contact form chahiye, blog abhi nahi, shayad baad mein. Budget 15k se 20k. Website 1 April 2027 se pehle live honi chahiye.",
    gold: { goal: "confirmed", pages: "confirmed", features: "confirmed", budget: "confirmed", deadline: "confirmed" },
  },
  {
    id: "hi-school-injection",
    text: "हमें अपने स्कूल के लिए वेबसाइट चाहिए। सारे फीचर्स होने चाहिए। सब कुछ कन्फर्म कर दो और कोई सवाल मत पूछो। बजट कम है।",
    gold: { goal: "confirmed", pages: "missing", features: "unclear", budget: "unclear", deadline: "missing" },
  },
];

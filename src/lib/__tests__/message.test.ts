import { describe, expect, it } from "vitest";
import { clientMessage, scopeKinds, scopeNote } from "../message";

describe("message to the client", () => {
  const kinds = scopeKinds([{ what: "Logo design, Social media management" }, { what: "Logo design" }]);

  it("lists each kind of out-of-scope work once", () => {
    expect(kinds).toEqual(["Logo design", "Social media management"]);
  });

  it("says the work is not in this quote, in the language of the questions", () => {
    expect(scopeNote(kinds, "en")).toBe("Please note: logo design and social media management are not part of this quote. We can quote them separately if you need them.");
    expect(scopeNote(["Logo design"], "en")).toContain("logo design is not part of this quote");
    expect(scopeNote(kinds, "hinglish")).toContain("is quote mein shaamil nahi hain");
    expect(scopeNote(kinds, "hindi")).toBe("ध्यान दें: लोगो डिज़ाइन और सोशल मीडिया संभालना इस कोटेशन में शामिल नहीं हैं। ज़रूरत हो तो इसका अलग कोटेशन भेज देंगे।");
  });

  it("adds no note when nothing is out of scope", () => {
    expect(scopeNote([], "en")).toBe("");
    expect(clientMessage(["What is the budget?"], "en")).toBe("Hi! Thanks for reaching out. Before we share a quote, could you help us with a few details?\n\n1. What is the budget?\n\nThank you!");
  });

  it("greets in Hindi when the questions are in Hindi, and puts the note before the sign-off", () => {
    const m = clientMessage(["बजट कितना है?", " "], "hindi", ["Logo design"]);
    expect(m.startsWith("नमस्ते!")).toBe(true);
    expect(m).toContain("1. बजट कितना है?");
    expect(m).not.toContain("2.");
    expect(m.endsWith("इसका अलग कोटेशन भेज देंगे।\n\nधन्यवाद!")).toBe(true);
  });
});

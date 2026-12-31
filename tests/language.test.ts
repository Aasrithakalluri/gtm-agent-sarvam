import { afterEach, describe, expect, it } from "vitest";
import { ANSWERS, SUGGESTIONS } from "../components/suggestions";
import { receive, staySilent, pickLanguage } from "../lib/agent";
import { isHonestNo, translationProblems } from "../lib/checker";
import { languageOf } from "../lib/language";
import { setFakeModel } from "../lib/llm";
import { withStatedWeek } from "../lib/slots";
import { MAX_AGENT_MESSAGES, saysStop } from "../lib/state";
import { LANGUAGES, type Conversation, type Language } from "../lib/types";
import { toView } from "../lib/view";
import { fake, meter, on, started } from "./helpers";

afterEach(() => setFakeModel(null));
const last = (c: Conversation) => c.messages.at(-1)!;
const SCRIPT: Record<Language, RegExp> = { en: /^[^\u0900-\u097F\u0C00-\u0C7F]+$/u, hi: /[\u0900-\u097F]/u, mr: /[\u0900-\u097F]/u, te: /[\u0C00-\u0C7F]/u };

describe("spotting the language of a reply", () => {
  it("reads every suggested reply as its own language, or leaves the language alone", async () => {
    for (const from of LANGUAGES) for (const to of LANGUAGES) for (const text of [...Object.values(SUGGESTIONS[to]).flat(), ...Object.values(ANSWERS[to]).flat()]) {
      const c = await started("sbi-general", from);
      expect([from, to], `${from}: ${text}`).toContain(languageOf(c, to, text));
      expect(languageOf(await started("sbi-general", to), to, text), text).toBe(to);
    }
  });
  it("does not switch on a word, a job title or an offered time", async () => {
    const c = await started("sbi-general", "te");
    c.offeredSlots = [{ label: "Monday 4 January, 11:00 IST", iso: "" }, { label: "Tuesday 5 January, 15:00 IST", iso: "" }];
    for (const t of ["ok", "Try the Head of Operations", "Monday 4 January, 11:00 IST", "50%"]) expect(languageOf(c, "en", t), t).toBe("te");
  });
  it("handles Hindi typed in English letters, and works without the classifier", async () => {
    const c = await started();
    expect(languageOf(c, "hi", "yeh kitne ka padega")).toBe("hi");
    expect(languageOf(c, null, "దీని ధర ఎంత?")).toBe("te");
    expect(languageOf(c, null, "मला मेसेज पाठवणे थांबवा.")).toBe("mr");
    expect(languageOf(c, null, "मुझे मैसेज भेजना बंद करें।")).toBe("hi");
  });
});

describe("changing language mid-conversation", () => {
  it("follows the prospect from any language to any other", async () => {
    for (const from of LANGUAGES) for (const to of LANGUAGES) {
      const c = await started("idfc-first", from);
      fake({ k: { language_written: to } });
      await receive(c, { en: "What does this cost?", hi: "इसकी क़ीमत क्या है?", mr: "याची किंमत किती आहे?", te: "దీని ధర ఎంత అవుతుంది?" }[to], meter());
      expect(c.language, `${from} to ${to}`).toBe(to);
      expect(last(c)).toMatchObject({ language: to });
      expect(last(c).text).toMatch(SCRIPT[to]);
    }
  });

  it("sends the last message again when a change of language is all they ask for", async () => {
    const c = await started("mahindra-finance");
    const [first] = c.messages;
    fake({ k: { language_requested: "te", language_written: "en", questions: ["Can we continue in Telugu?"] } });
    await receive(c, "Can we continue in Telugu?", meter());
    expect(last(c)).toMatchObject({ action: "OPEN", ask: first.ask, language: "te" });
    expect(last(c).english!.draft).toEqual(first.english!.draft);
    expect(c).toMatchObject({ stage: "ENGAGED", replyIn: "te", questions: [] });
    // It stays in Telugu while they write English, and going back repeats the English word for word.
    fake({ k: { language_requested: "en", language_written: "en" } });
    await receive(c, "English please", meter());
    expect(last(c).text).toBe(first.text);
    expect(c.stage).toBe("ENGAGED");
  });

  it("keeps the offered times, and the pages sent, when the offer is repeated", async () => {
    const c = await started();
    fake({ k: { meeting_intent: "conditional", condition: "it looks right", material: "both" } });
    await receive(c, "Send a note and a sample, and if it looks right we can talk", meter());
    const offered = c.offeredSlots, links = last(c).links;
    fake({ k: { language_requested: "hi" } });
    await receive(c, "Hindi please", meter());
    expect(c.offeredSlots).toEqual(offered);
    expect(last(c).links).toEqual(links);
    for (const s of offered) expect(last(c).text).toContain(s.label);
    fake({ k: { intent: "off_topic" } });
    await receive(c, offered[1].label, meter());
    expect(c.slot).toEqual(offered[1]);
  });

  it("answers the rest of the message, and stays in the language they asked for", async () => {
    const c = await started();
    let brief = "";
    fake({ k: { language_requested: "te", language_written: "en", objection: "cost", questions: ["What does it cost?"] }, onWrite: (u) => { brief ||= u; } });
    await receive(c, "Reply in Telugu please. What does it cost?", meter());
    expect(last(c).action).toBe("HANDLE_OBJECTION");
    expect(last(c).text).toContain("2,500");
    expect(brief).toContain("do not mention language");
    fake({ k: { language_written: "en" } });
    await receive(c, "And how long does it take to set up?", meter());
    expect(last(c).language).toBe("te");
  });

  it("says which languages it can write when asked for another", async () => {
    const c = await started();
    fake({ k: { language_requested: "other" } });
    await receive(c, "Tamil please", meter());
    expect(last(c)).toMatchObject({ action: "LANGUAGES", check: "fixed", language: "en" });
    expect(last(c).text).toMatch(/Telugu/);
    // Choosing one then repeats the message that matters, not the list of languages.
    fake({ k: { language_requested: "te" } });
    await receive(c, "Telugu", meter());
    expect(last(c)).toMatchObject({ action: "OPEN", language: "te" });
    const both = await started();
    fake({ k: { language_requested: "other", objection: "cost" } });
    await receive(both, "In Tamil please, what does it cost?", meter());
    expect(last(both).text).toMatch(/English, Hindi, Marathi or Telugu[\s\S]*2,500/);
  });

  it("obeys the picker over the language they type, until they go back to matching", async () => {
    const c = await started();
    fake({ k: { language_written: "en" } });
    await receive(c, "What would it do for us?", meter(), new Date(), "te");
    expect(last(c).language).toBe("te");
    await receive(c, "And what does it need from us?", meter(), new Date(), null);
    expect(last(c).language).toBe("en");
    pickLanguage(c, "mr");
    await staySilent(c, meter());
    expect(last(c).language).toBe("mr");
  });

  it("still stops at once, in the language they used", async () => {
    const c = await started();
    setFakeModel(() => { throw new Error("down"); });
    await receive(c, "నాకు మెసేజ్‌లు పంపడం ఆపండి.", meter());
    expect(c.stage).toBe("OPTED_OUT");
    expect(last(c).text).toMatch(SCRIPT.te);
  });

  it("does not let language requests get round the message limit", async () => {
    const c = await started();
    for (let i = 0; i < 30 && c.stage !== "NURTURE"; i++) {
      fake({ k: { language_requested: i % 2 ? "en" : "te" } });
      await receive(c, i % 2 ? "English please" : "Telugu please", meter());
    }
    expect(c.messages.filter((m) => m.from === "agent").length).toBeLessThanOrEqual(MAX_AGENT_MESSAGES);
    expect(c.stage).toBe("NURTURE");
  });

  it("copes with conversations saved before this, and keeps the English copy off the page", async () => {
    const c = await started();
    delete c.messages[0].english; delete c.messages[0].language;
    fake({ k: { language_requested: "te" } });
    await receive(c, "Telugu please", meter());
    expect(last(c).language).toBe("te");
    expect(JSON.stringify(toView(c))).not.toContain('"english"');
  });
});

describe("Telugu rules", () => {
  it("knows opt-outs, next week, honest refusals and the wrong script", () => {
    for (const t of ["నాకు మెసేజ్‌లు పంపడం ఆపండి.", "ఇకపై సందేశాలు పంపవద్దు", "దయచేసి నన్ను సంప్రదించవద్దు", "మళ్లీ మెసేజ్ చేయకండి"]) expect(saysStop(t), t).toBe(true);
    for (const t of ["నాకు నోట్ పంపండి", "మెసేజ్ అర్థమైంది, ధన్యవాదాలు", "వివరాలతో సందేశం పంపండి"]) expect(saysStop(t), t).toBe(false);
    expect(withStatedWeek(on(null), "వచ్చే వారం మాట్లాడదాం")!.week).toBe("next_week");
    expect(withStatedWeek(null, "వచ్చే సోమవారం")).toBeNull();
    const no = (text: string) => isHonestNo({ text, evidence_ids: [], type: "unknown" });
    expect(no("దీనికి కొలిచిన గణాంకాలు నా దగ్గర లేవు.")).toBe(true);
    expect(no("నా దగ్గర కొలిచిన గణాంకాలు లేవు.")).toBe(true);
    expect(no("నా దగ్గర సమాధానం లేదు, కానీ 50% తగ్గింపు ఇస్తాం.")).toBe(false);
    const src = [{ text: "The deadline is 14 days.", evidence_ids: [] }];
    expect(translationProblems(src, ["గడువు 14 రోజులు."], "te")).toEqual([]);
    for (const bad of ["సంఘటనల క్రమం 14 రోజులు.", "समय-सीमा 14 दिन है।", "గడువు 15 రోజులు.", "The deadline is 14 days."]) expect(translationProblems(src, [bad], "te"), bad).not.toEqual([]);
  });
});

describe("GST in a translated price", () => {
  const src = [{ text: "It is listed at Rs 2,500 per user per month before GST.", evidence_ids: ["P3"] }];
  it.each([
    ["te", "ధర ఒక్కో యూజర్‌కు నెలకు 2,500 రూపాయలు, GST అదనం.", 0],
    ["te", "ధర ప్రతి యూజర్‌కు నెలకు 2,500 రూపాయల వద్ద GST అదనం లేకుండా పేర్కొనబడింది.", 1],
    ["hi", "क़ीमत प्रति यूज़र प्रति माह 2,500 रुपये है, GST अलग।", 0],
    ["hi", "क़ीमत GST अलग से मिलाकर प्रति यूज़र प्रति माह 2,500 रुपये है।", 1],
    ["mr", "किंमत प्रति युझर प्रति महिना 2,500 रुपये आहे, GST वेगळा.", 0],
    ["mr", "किंमत प्रति युझर प्रति महिना 2,500 रुपये आहे.", 1],
  ] as const)("%s: %s", (language, text, problems) => {
    expect(translationProblems(src, [text], language)).toHaveLength(problems);
  });
});

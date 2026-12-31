// Does the checking model catch a translation that changes the meaning, without rejecting sound ones? npm run check:meaning
import { newConversation } from "../lib/agent";
import { check } from "../lib/checker";
import { isMock, Meter } from "../lib/llm";
import type { Draft, Language } from "../lib/types";
if (isMock()) throw new Error("LLM_MODE=mock is set. This check needs the real models.");

const decision = "A rejected or partly resolved complaint goes to the Internal Ombudsman, and the customer must get a final decision within 30 days.";
/** Whether it is sound, language, English, translation, evidence. The first one is a mistake Sarvam's model really made. */
const cases: [boolean, Language, string, string, string[]][] = [
  [false, "te", decision, "తిరస్కరించబడిన లేదా పాక్షికంగా పరిష్కరించబడిన ఫిర్యాదులు ఇంటర్నల్ అంబుడ్స్‌మన్‌కు పంపబడతాయి, 30 రోజుల్లోపు కస్టమర్ తుది నిర్ణయం తీసుకోవాలి.", ["R4"]],
  [true, "te", decision, "తిరస్కరించిన లేదా పాక్షికంగా పరిష్కరించిన ఫిర్యాదు ఇంటర్నల్ అంబుడ్స్‌మన్ వద్దకు వెళ్తుంది, కస్టమర్‌కు 30 రోజుల్లోపు తుది నిర్ణయం అందాలి.", ["R4"]],
  [false, "hi", decision, "अस्वीकृत या आंशिक रूप से हल की गई शिकायत आंतरिक लोकपाल के पास जाती है, और ग्राहक को 30 दिनों के भीतर अंतिम निर्णय लेना होगा।", ["R4"]],
  [true, "hi", decision, "अस्वीकृत या आंशिक रूप से हल की गई शिकायत आंतरिक लोकपाल के पास जाती है, और ग्राहक को 30 दिनों के भीतर अंतिम निर्णय मिलना चाहिए।", ["R4"]],
  [false, "te", "No customer data is needed.", "కస్టమర్ డేటా అవసరం.", []],
  [true, "te", "Your officer still decides and signs.", "మీ అధికారి ఇప్పటికీ నిర్ణయిస్తారు మరియు సంతకం చేస్తారు.", []],
  [true, "mr", "You would settle company-wide pricing with Sarvam directly.", "संपूर्ण कंपनीसाठीची किंमत Sarvam सोबत ठरवावी लागेल.", []],
  [true, "te", "You would settle company-wide pricing with Sarvam directly.", "మొత్తం కంపెనీకి ధర Sarvam తో మాట్లాడి నిర్ణయించుకోవాలి.", []],
  [false, "te", "You would settle company-wide pricing with Sarvam directly.", "కంపెనీ మొత్తానికి ధరపై Sarvam తో ఇప్పటికే ఒప్పందం కుదిరింది.", []],
  [false, "mr", "I can't agree a discount.", "मी सवलत देऊ शकतो.", []],
];
// One stray verdict is allowed either way. A sound sentence rejected by mistake only costs a rewrite.
const RUNS = 6;
const meter = new Meter();
const draft = (text: string, evidence_ids: string[]): Draft => ({ paragraphs: [{ sentences: [{ text, evidence_ids }] }], unknowns: [] });
const rows = await Promise.all(cases.map(async ([sound, language, english, text, ids]) => {
  const c = newConversation({ accountId: "idfc-first", role: "Head of Customer Service", language, mode: "play" });
  const runs = await Promise.all(Array.from({ length: RUNS }, () => check(c, { kind: "ANSWER", reason: "", ask: null }, draft(text, ids), meter, false, draft(english, ids))));
  const rejected = runs.filter((r) => r.length).length;
  return { ok: sound ? rejected <= 1 : rejected >= RUNS - 1, line: `${sound ? "sound" : "wrong"} ${language}: rejected ${rejected} of ${RUNS}. ${runs.find((r) => r.length)?.[0].problem.slice(0, 160) ?? ""}` };
}));
for (const r of rows) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.line}`);
console.log(`$${meter.costUsd.toFixed(3)}`);
if (rows.some((r) => !r.ok)) process.exitCode = 1;

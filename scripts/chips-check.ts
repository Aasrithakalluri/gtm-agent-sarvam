// Does the real classifier read each suggested reply the way a visitor would mean it? npm run check:chips
import { ANSWERS } from "../components/suggestions";
import { newConversation } from "../lib/agent";
import { getAccount } from "../lib/data";
import { callModel, isMock, Meter } from "../lib/llm";
import { classifierInput, CLASSIFIER_SYSTEM } from "../lib/prompts";
import { applyClassification, askKind, askText, decide, readShortReply } from "../lib/state";
import { planSlots } from "../lib/slots";
import { translatedAsk } from "../lib/templates";
import { ClassificationSchema, LANGUAGES, SCORE_FIELDS, type AskKind, type ScoreField } from "../lib/types";
if (isMock()) throw new Error("LLM_MODE=mock is set. This check needs the real models.");

/** Action expected for the first and second suggestion, where it matters. */
const EXPECT: Partial<Record<AskKind, [string | null, string | null]>> = {
  meeting: ["OFFER_SLOTS", "NURTURE_CLOSE"], slots: ["OFFER_SLOTS", null], summary: ["SEND_MATERIAL", "NURTURE_CLOSE"], discovery: ["ANSWER", "NURTURE_CLOSE"], case_owner: ["REFER_CLOSE", "REFER_CLOSE"], yours: [null, "REFER_CLOSE"],
};
const meter = new Meter();
const jobs = LANGUAGES.flatMap((language) => (Object.keys(ANSWERS[language]) as AskKind[]).flatMap((kind) => ANSWERS[language][kind].map((text, i) => async () => {
  const c = newConversation({ accountId: kind === "discovery" ? "mahindra-finance" : "sbi-general", role: "Head of Customer Service", language, mode: "play" });
  const ask = kind === "discovery" ? getAccount(c.accountId).discovery_question! : askText(kind);
  c.stage = "ENGAGED";
  if (kind === "slots") c.offeredSlots = planSlots(null, null).options;
  c.messages.push({ id: "1", from: "agent", action: "ANSWER", ask, day: 0, at: "", text: kind === "slots" ? "Would Monday 4 January, 11:00 IST or Tuesday 5 January, 15:00 IST suit you?" : language !== "en" ? translatedAsk(language, ask) : kind === "meeting" ? "Would 20 minutes to watch it work be useful?" : ask });
  if (askKind(c) !== kind) return `${language} ${kind}: question not recognised`;
  const { data } = await callModel({ job: "classify", system: CLASSIFIER_SYSTEM, user: classifierInput(c, text), schema: ClassificationSchema, meter });
  const k = readShortReply(c, data, text);
  applyClassification(c, k, text);
  const got = decide(c, k).kind, want = EXPECT[kind]?.[i];
  if (want && got !== want) return `${language} ${kind} "${text}": wanted ${want}, got ${got} (${k.intent})`;
  if (SCORE_FIELDS.includes(kind as ScoreField)) {
    if (c.scorecard[kind as ScoreField].value === null || c.scorecard[kind as ScoreField].basis.startsWith("Assumed")) return `${language} ${kind} "${text}": not scored`;
    if (["NURTURE_CLOSE", "BOOK", "OPT_OUT_CLOSE"].includes(got)) return `${language} ${kind} "${text}": ended with ${got}`;
  }
  return null;
})));
const problems = (await Promise.all(jobs.map((j) => j().catch((e) => `error: ${e.message}`)))).filter(Boolean);
problems.forEach((p) => console.log(p));
console.log(`${jobs.length - problems.length} of ${jobs.length} suggested replies read as intended, $${meter.costUsd.toFixed(3)}`);
if (problems.length) process.exitCode = 1;

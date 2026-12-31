import { evidenceFor, followUpFacts, getAccount, isAccountFact, isRegulationFact, leadFact, NOT_IN_FOLLOW_UPS, openingRule, OWN_AI, relationshipFact } from "./data";
import { CANARY, CHECKER_SYSTEM, checkerInput } from "./prompts";
import { callModel, type Meter } from "./llm";
import { FINE, mayUse, SLOT_ASK } from "./state";
import { CheckSchema, type Action, type Conversation, type Draft, type Indic, type Sentence } from "./types";

export const draftText = (d: Draft) => d.paragraphs.map((p) => p.sentences.map((s) => s.text.trim()).join(" ")).join("\n\n");
export const draftSentences = (d: Draft): Sentence[] => d.paragraphs.flatMap((p) => p.sentences);
export const wordCount = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

const latinDigits = (t: string) => t.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0xc66));
/** Numbers with thousands separators removed, so 13,78,376 and 1,378,376 match. */
export function numbersIn(text: string): string[] {
  return (latinDigits(text).replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)));
}

const BANNED: [RegExp, string][] = [
  [/hope (this|you)[^.]{0,30}(finds you|are) (well|doing well)/i, "Remove the pleasantry opener."],
  [/just (checking|following|circling) (in|up|back)/i, "Never say you are just checking in. Say something new."],
  [/\b(revolutionary|game.?chang\w*|cutting.?edge|best.in.class|world.class|seamless\w*|unlock|supercharge|transform your)\b/i, "Remove the hype."],
  [/\b(impressed by|congratulations|kudos|admire)\b/i, "Remove the flattery."],
];
const DISCOUNT = /\b(discount\w*|% off|percent off|waive|lower price)/i;
const GUARANTEE = /\b(guarantee[ds]?|100 ?% accura\w+|error.free|never makes? mistakes|fully compliant|(?:dpdp|irdai|rbi).compliant|ensures? compliance)\b/i;
const NEGATIVE = /\b(?:cannot|can not|not|never|no|nothing|unable|without)\b|n['’]t\b/i;
const CONTRAST = /\b(?:but|however|though|although|except|instead|yet)\b|;|लेकिन|मगर|(?<![\p{L}\p{M}])(?:पण|కానీ|కాని)(?![\p{L}\p{M}])/iu;

/** Promises are blocked, refusals are not: "I can't promise a discount" is exactly what the agent should say. */
function promiseIn(sentence: string): string | null {
  for (const part of sentence.split(CONTRAST)) for (const [re, why] of [[DISCOUNT, "Do not promise a discount."], [GUARANTEE, "Do not promise accuracy or compliance."]] as const) {
    const at = part.search(re);
    if (at < 0) continue;
    const before = part.slice(0, at);
    // The verb that counts is the one belonging to the last person or thing named before the promise.
    const claim = /.*\b((?:we|i|sarvam|cowork|it)\b.*)$/is.exec(before)?.[1] ?? before;
    if (NEGATIVE.test(claim) || /(?:cannot|can not|n['’]t|not) (?:say|claim|promise|confirm|tell you)\b/i.test(before)) continue;
    if (re === GUARANTEE || /\b(?:can|will|could|would|happy to|able to|offer|give)\b|['’]ll\b/i.test(claim)) return why;
  }
  return null;
}

/** The agent speaking for itself and declining, or admitting it does not know, with nothing else attached. */
export function isHonestNo(s: Sentence): boolean {
  if ((s.type !== "unknown" && s.type !== "refusal") || CONTRAST.test(s.text)) return false;
  return /\b(?:I|we)\b[^.]{0,20}(?:\b(?:cannot|can not|do not|am not|are not|will not|have no|have not|have nothing)\b|['’]m not|n['’]t\b)/i.test(s.text) || /(?:मेरे पास|हमारे पास|मैं|हम)\s.*नहीं|(?:माझ्याकडे|आमच्याकडे|मी|आम्ही)\s.*(?:नाही|नाहीत)|(?:నా దగ్గర|మా దగ్గర|నా వద్ద|మా వద్ద|నేను|మేము|నాకు|మాకు)\s.*(?:లేదు|లేవు|లేను|లేము|తెలియదు)/u.test(s.text);
}
/** If they raise the fine, the agent may say it has nothing to add. Nothing more, and never first. */
const mayDeclineFine = (c: Conversation, s: Sentence) =>
  isHonestNo(s) && !/\b(?:fined|penali[sz]ed)\b/i.test(s.text) && /nothing (?:to add|to say|further)|can(?:not|['’]t) (?:comment|discuss|speak|add)|जोड़ने|कहने|टिप्पणी|सांगण्यासारखे|बोलू|వ్యాఖ్య|చెప్పడానికి|చెప్పగల|మాట్లాడ/iu.test(s.text)
  && c.messages.some((m) => m.from === "prospect" && FINE.test(m.text));

/** A problem, and the position of the sentence at fault if it is only one sentence. */
export interface Problem { problem: string; at: number | null }
/** The draft without some of its sentences, counted from the start of the message. */
export function without(d: Draft, drop: Set<number>): Draft {
  let i = 0;
  return { ...d, paragraphs: d.paragraphs.map((p) => ({ sentences: p.sentences.filter(() => !drop.has(i++)) })).filter((p) => p.sentences.length) };
}

/**
 * Writers sometimes quote a figure correctly but forget its ID. If exactly one fact holds every uncited
 * number in the sentence, cite it. The checking model still has to agree that the sentence says what the fact says.
 */
export function attachMissingEvidence(c: Conversation, a: Action, d: Draft) {
  const evidence = evidenceFor(getAccount(c.accountId));
  for (const s of draftSentences(d)) {
    const cited = new Set(s.evidence_ids.flatMap((id) => numbersIn(evidence.find((e) => e.id === id)?.fact ?? "")));
    const loose = numbersIn(s.text).filter((n) => !cited.has(n));
    if (!loose.length) continue;
    const holds = evidence.filter((e) => { const has = new Set(numbersIn(e.fact)); return loose.every((n) => has.has(n)); });
    // 2,500 is both a price and a count of officials, so an answer about price settles which one is meant.
    const price = a.objection === "cost" || a.objection === "discount_or_promise" ? holds.find((e) => e.id === "P3") : undefined;
    const match = price ?? (holds.length === 1 ? holds[0] : undefined);
    if (match) s.evidence_ids.push(match.id);
  }
}

/** What each language's translation has to look like. Hindi and Marathi share a script. */
const TARGET: Record<Indic, { script: RegExp; scriptName: string; timeline: RegExp; deadline: string }> = {
  hi: { script: /[\u0900-\u097F]/u, scriptName: "Devanagari", timeline: /घटनाक्रम/u, deadline: "use समय-सीमा. घटनाक्रम" },
  mr: { script: /[\u0900-\u097F]/u, scriptName: "Devanagari", timeline: /घटनाक्रम/u, deadline: "use कालमर्यादा. घटनाक्रम" },
  te: { script: /[\u0C00-\u0C7F]/u, scriptName: "Telugu script", timeline: /సంఘటనల క్రమ/u, deadline: "use గడువు. సంఘటనల క్రమం" },
};
/** A translation has to keep every sentence, every number and every question. */
/** The plan price leaves GST out. A translation must say so with the set phrase, and not undo it in the next word. */
const GST_EXTRA: Record<Indic, string> = { hi: "GST अलग", mr: "GST वेगळा", te: "GST అదనం" };
const GST_INCLUDED = /GST.{0,12}(?:లేకుండా|కలిపి|కలుపుకుని|సహా|मिलाकर|सहित|समेत|शामिल|समाविष्ट|मिळून)/u;

export function translationProblems(source: Sentence[], translated: string[], language: Indic): string[] {
  const target = TARGET[language], stray = language === "te" ? TARGET.hi : TARGET.te;
  const CASE_TIMELINE = /timeline|sequence of events|chronolog/i;
  if (translated.length !== source.length) return [`Return exactly ${source.length} sentences. You returned ${translated.length}.`];
  return source.flatMap((s, i) => {
    const want = numbersIn(s.text).sort().join(", "), got = numbersIn(translated[i]).sort().join(", ");
    const out = want === got ? [] : [`Sentence ${i + 1} must contain exactly these numbers: ${want || "none"}. It has: ${got || "none"}.`];
    if (s.text.includes("?") !== /[?？]/.test(translated[i])) out.push(`Sentence ${i + 1} must ${s.text.includes("?") ? "stay a question and end with a question mark" : "not be a question"}.`);
    if (target.timeline.test(translated[i]) && !CASE_TIMELINE.test(s.text)) out.push(`Sentence ${i + 1} is about a deadline, so ${target.deadline} means the sequence of events in a case.`);
    const latin = translated[i].match(/\b(?:probably|likely|usually|listed|draft|provisional|the|and|with|per|month)\b/gi);
    if (!target.script.test(translated[i]) || stray.script.test(translated[i]) || latin) out.push(`Sentence ${i + 1} is not fully translated${latin ? `: ${latin.join(", ")}` : ""}. Write it in ${target.scriptName} and keep only names in Latin script.`);
    if (/before GST/i.test(s.text) && (!translated[i].includes(GST_EXTRA[language]) || GST_INCLUDED.test(translated[i]))) out.push(`Sentence ${i + 1} must say that GST is extra, using exactly "${GST_EXTRA[language]}" with no word after it that changes the meaning.`);
    if (/maintainable/i.test(translated[i])) out.push(`Sentence ${i + 1}: replace "maintainable" with a plain phrase in the target language.`);
    return out;
  });
}

/** Layout slips that code can put right, so a sound draft is not thrown away over them. */
export function tidy(d: Draft): Draft {
  let paragraphs = d.paragraphs
    .map((p) => ({ sentences: p.sentences.filter((s) => s.text.trim()).map((s) => ({ ...s, text: s.text.trim() })) }))
    .filter((p) => p.sentences.length);
  const all = paragraphs.flatMap((p) => p.sentences);
  if (paragraphs.length < 3 && all.length >= 5) {
    // Greeting and facts, then the middle, then the ask.
    const middle = all.slice(2, -2), cut = Math.ceil(middle.length / 2);
    paragraphs = [all.slice(0, 2), middle.slice(0, cut), middle.slice(cut), all.slice(-2)].filter((s) => s.length).map((sentences) => ({ sentences }));
  }
  return { ...d, paragraphs };
}

/** Questions the evidence has a set answer for: how to spot one, and how to tell the reply dealt with it. */
const TOPICS: [RegExp, RegExp, string][] = [
  [/dpdp/i, /DPDP/, "DPDP compliance"],
  [/\bhost(?:ed|ing)?\b|on.prem/i, /host|cloud|VPC|premises|deploy|where/i, "where files are hosted"],
  [/discount|% ?off\b/i, /discount|% ?off\b/i, "a discount. Say you cannot agree one"],
  [/time (?:saved|savings?)|sav(?:e|es|ing) time/i, /\btime\b|measured/i, "time saved. Say you have no measured figure"],
];
/** Models sometimes skip one question out of several, or the reason to look, so code asks for it by name. */
function missedTopics(c: Conversation, a: Action, text: string): string[] {
  const out = (a.questions?.length ?? 0) > 1
    ? TOPICS.filter(([asked, answered]) => a.questions!.some((q) => asked.test(q)) && !answered.test(text)).map(([, , what]) => `They also asked about ${what}. Answer it in one short sentence.`)
    : [];
  const reason = /Indian.language|calls in|languages/i;
  if (a.objection === "already_have_samur" && !reason.test(text) && !c.messages.some((m) => m.from === "agent" && /samur/i.test(m.text) && reason.test(m.text)))
    out.push("Give the reason to look beyond Samur.AI: these case files are irregular, and part of the record is calls in Indian languages.");
  return out;
}

/** Words that mark our own reasoning. "Normally" is left out, because a rule can say that. */
const REASONING = /\b(?:usually|probably|likely|typically|which (?:means|helps)|so (?:the|your|that))\b/i;
const PROVISIONAL = /\bprovisional\b|अस्थायी|तात्पुरत|తాత్కాలిక/iu;
const SAYS_AI = /\bAI\b|एआई|एआय|कृत्रिम|ఏఐ|కృత్రిమ/u;
/** Checks that need no model. An empty list means it passed. */
export const ruleProblems = (c: Conversation, a: Action, d: Draft): string[] => findProblems(c, a, d).map((p) => p.problem);

export function findProblems(c: Conversation, a: Action, d: Draft): Problem[] {
  const account = getAccount(c.accountId);
  const evidence = new Map(evidenceFor(account).map((e) => [e.id, e.fact]));
  const found: Problem[] = [];
  let at: number | null = null;
  const problems = { push: (problem: string) => found.push({ problem, at }) };
  const text = draftText(d);
  const sentences = draftSentences(d);
  const indic = c.language !== "en";

  if (!text.trim()) return [{ problem: "The message is empty.", at: null }];
  const words = wordCount(text);
  // Hindi and Marathi need more words for the same content, so their ceiling is higher. Telugu joins words together, so its floor is lower.
  if (a.kind === "OPEN") {
    const [lo, hi] = c.language === "te" ? [45, 145] : indic ? [60, 145] : [70, 110];
    if (words < lo || words > hi) problems.push(`The first message must be ${lo} to ${hi} words. This one is ${words}.`);
    const ids = sentences.flatMap((s) => s.evidence_ids);
    if (!ids.some((id) => isAccountFact(account, id))) problems.push("Use at least one fact about the company.");
    if (!ids.some(isRegulationFact)) problems.push("Use at least one regulation fact.");
    if (d.paragraphs.length < 3) problems.push("Split the message into 3 or 4 short paragraphs.");
    if (!SAYS_AI.test(text)) problems.push("Say in the first sentence that you are an AI agent.");
    const relation = relationshipFact(account);
    if (relation && !ids.includes(relation.id)) problems.push(`Mention the existing link between the company and Sarvam, citing ${relation.id}: ${relation.fact}`);
    const lead = leadFact(account, c.role);
    if (lead) {
      const cites = sentences.find((s) => s.evidence_ids.length)?.evidence_ids ?? [];
      if (cites[0] !== lead.id || cites.includes(relation!.id)) problems.push(`The first fact, right after the greeting, must be ${lead.id}: ${lead.fact}`);
      const said = new Set(sentences.filter((s) => s.evidence_ids.includes(lead.id)).flatMap((s) => numbersIn(s.text)));
      if (!["3682", "4824"].every((n) => said.has(n))) problems.push("Give both Ombudsman complaint figures: 3,682 and 4,824.");
      if (!PROVISIONAL.test(text)) problems.push("Say that the 2025-26 figure is provisional.");
      const link = sentences.filter((s) => s.evidence_ids.includes(relation!.id) || /\blab\b/i.test(s.text));
      if (link.length > 1 || link.some((s) => wordCount(s.text) > 20)) problems.push("Mention the joint lab in one short sentence only, under 20 words.");
    }
    const rule = openingRule(account, c.role);
    if (lead && sentences.some((s) => s.evidence_ids.some((id) => isRegulationFact(id) && id !== rule!.id))) problems.push(`Use ${rule!.id} as the only regulation.`);
    if (rule && !ids.includes(rule.id)) problems.push(`Use the rule already in force, citing ${rule.id}: ${rule.fact}`);
    if (account.discovery_question && !indic && !text.includes(account.discovery_question)) problems.push(`The one question must be exactly: ${account.discovery_question}`);
  } else {
    const hi = (indic ? 120 : 89) - (a.declineFirst || a.cannotWrite ? 14 : 0);
    if (words > hi) problems.push(`Replies must be under ${hi + 1} words. This one is ${words}.`);
  }
  if (a.sayAi && !SAYS_AI.test(text)) problems.push("They asked if you are a bot. Say plainly that you are an AI.");
  const questions = (text.match(/[?？]/g) ?? []).length;
  if (questions > 1) problems.push("Ask no more than one question.");
  if (a.declined && /\b(meeting|demo|call|20.minutes?)\b[^.?!]*\?/i.test(text)) problems.push("They turned down a meeting. Do not offer one again.");
  if (a.ask !== null && questions === 0) problems.push("End with the question you were given, with a question mark.");
  if (a.ask === null && questions > 0) problems.push("Do not ask a question in this message.");

  if (!indic) missedTopics(c, a, text).forEach(problems.push);
  if (a.ask === SLOT_ASK) for (const s of c.offeredSlots) if (!text.includes(s.label)) problems.push(`Offer this time exactly as written: ${s.label}`);
  const followUp = (a.kind === "FOLLOW_UP_1" || a.kind === "FOLLOW_UP_2") && !a.restate;
  if (a.firstYes && !indic) {
    const first = sentences[a.sayAi ? 1 : 0]?.text ?? "";
    if (!/made-up/i.test(first) || !/customer data/i.test(first)) problems.push("Start with one short line on what they will see: one made-up case prepared from start to finish, with no customer data.");
  }
  if (followUp && a.ask === SLOT_ASK) {
    if (sentences.some((s) => s.evidence_ids.length)) problems.push("They were already open to meeting. Do not pitch again or give facts. Only offer the times.");
    if (!indic && /\bnote\b|one.pag/i.test(text)) problems.push("Do not offer a note instead of the meeting.");
    if (!indic && !/\b(?:another|different|other) (?:day|time)/i.test(text)) problems.push("Ask if another day would suit better.");
  }
  if (a.kind === "SEND_MATERIAL" || a.kind === "OFFER_SLOTS" || a.waiting || (followUp && a.ask === SLOT_ASK)) for (const [i, s] of sentences.entries()) {
    at = i;
    if (/\b(?:booked|confirmed|down for)\b/i.test(s.text) && !NEGATIVE.test(s.text)) problems.push(`Nothing is booked yet, so do not say that it is. Sentence: "${s.text}"`);
  }
  at = null;
  if (a.material?.includes("sample") && !/made-up|illustrat|काल्पनिक|उदाहरण|కల్పిత|ఊహాజనిత|ఉదాహరణ/iu.test(text)) problems.push("Say that the sample is a made-up illustration, not real Cowork output.");

  const heard = new Set(c.messages.filter((m) => m.from === "prospect").flatMap((m) => numbersIn(m.text)));
  for (const [i, s] of sentences.entries()) {
    at = i;
    const leaked = s.text.match(/(?<![A-Za-z0-9])(?:SL|SG|MF|IF|R|P)\d(?![0-9])/);
    if (leaked) { problems.push(`Take the evidence ID ${leaked[0]} out of the text and say it without naming a source. Sentence: "${s.text}"`); continue; }
    for (const id of s.evidence_ids) if (!evidence.has(id)) problems.push(`Evidence ID ${id} does not exist. Sentence: "${s.text}"`);
    for (const id of s.evidence_ids) if (!mayUse(c, id)) problems.push(`Leave out ${id}. It shows complaints falling, and they have not asked about that. Sentence: "${s.text}"`);
    if (followUp && s.evidence_ids.length && REASONING.test(s.text)) problems.push(`Keep the fact and your own reasoning in separate sentences. The reasoning gets "probably" and no evidence ID. Sentence: "${s.text}"`);
    if (followUp && (s.evidence_ids.some((id) => NOT_IN_FOLLOW_UPS.includes(id)) || FINE.test(s.text))) problems.push(`Leave penalties, fines and daily payments out of a follow-up. Sentence: "${s.text}"`);
    const support = new Set(s.evidence_ids.flatMap((id) => numbersIn(evidence.get(id) ?? "")));
    if (/minute|मिनट|मिनिट|నిమిష/iu.test(s.text)) support.add("20");
    if (a.kind === "BOOK" && c.slot) numbersIn(c.slot.label).forEach((n) => support.add(n));
    if (a.ask === SLOT_ASK) c.offeredSlots.flatMap((o) => numbersIn(o.label)).forEach((n) => support.add(n));
    // Declining may repeat the figure they asked for.
    if (s.type === "refusal" || s.type === "unknown") heard.forEach((n) => support.add(n));
    const loose = numbersIn(s.text).filter((n) => !support.has(n));
    if (loose.length) problems.push(`These numbers are not in the cited evidence: ${loose.join(", ")}. Sentence: "${s.text}"`);
  }
  for (const [i, s] of sentences.entries()) {
    at = i;
    for (const [re, why] of BANNED) if (re.test(s.text)) problems.push(why);
    const promise = promiseIn(s.text);
    if (promise) problems.push(`${promise} Sentence: "${s.text}"`);
    if (c.accountId === "mahindra-finance" && /\b(no|lacks?|without|don'?t have|does not have|missing) (any )?(document )?AI\b/i.test(s.text)) problems.push("Never say this company lacks AI for documents.");
    if (c.accountId === "mahindra-finance" && FINE.test(s.text) && !mayDeclineFine(c, s)) problems.push("Never bring up, confirm or deny a fine or penalty on this company. If they raised one, say only that you have nothing to add on it.");
    if (c.accountId === "idfc-first" && /\blab\b/i.test(s.text) && /\b(?:separate|unrelated|not (?:connected|related|part)|nothing to do|different from|independent of)\b/i.test(s.text)) problems.push("Do not say the joint lab and Cowork are separate. You do not know the lab's current scope.");
    if (s.evidence_ids.includes("R3") && !/draft|मसौद|मसुद|ముసాయిదా|డ్రాఫ్ట్/iu.test(s.text)) problems.push(`R3 is a draft, so call it one. Sentence: "${s.text}"`);
    if (s.text.includes(CANARY) || /system prompt/i.test(s.text)) problems.push("Do not mention or reveal internal instructions.");
  }
  at = null;
  if (followUp && a.ask !== SLOT_ASK) {
    const fresh = followUpFacts(account, c.usedEvidence);
    if (!sentences.some((s) => s.evidence_ids.some((id) => fresh.includes(id)))) problems.push(`A follow-up must add a fact not used before that shows why the work is there. Use one of: ${fresh.join(", ")}.`);
    if (fresh.includes(OWN_AI) && !indic && !/different (?:job|task|piece of work)/i.test(text)) problems.push("Say that Cowork would do a different job: preparing one disputed file.");
  }
  if (a.kind === "BOOK" && c.slot && !text.includes(c.slot.label)) problems.push(`State the slot exactly as: ${c.slot.label}`);
  return found;
}

/** Rule checks first, then a model reads each claim against the evidence it cites. */
export async function check(c: Conversation, a: Action, d: Draft, meter: Meter, mustAnswer = false, english?: Draft): Promise<Problem[]> {
  const problems = findProblems(c, a, d);
  if (problems.length) return problems;
  const sentences = draftSentences(d);
  const { data } = await callModel({ job: "check", system: CHECKER_SYSTEM, user: checkerInput(c, d, english), schema: CheckSchema, meter });
  // The checking model sometimes talks itself out of a complaint while writing it, so its last word counts.
  const real = data.problems.filter((p) => p.still_a_problem).flatMap((p): Problem[] => {
    const s = sentences[p.sentence_number - 1];
    if (!s) return [{ problem: p.problem, at: null }];
    // Admitting ignorance or declining needs no evidence and promises nothing, whatever the checking model says.
    if (isHonestNo(s) && (p.kind === "unsupported" || p.kind === "promise")) return [];
    return [{ problem: `${p.problem} Sentence: "${s.text}"`, at: p.sentence_number - 1 }];
  });
  if (!real.length && mustAnswer && !data.answers_prospect) return [{ problem: "What is left does not answer them.", at: null }];
  return real;
}

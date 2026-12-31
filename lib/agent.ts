import { randomUUID } from "node:crypto";
import { getAccount, evidenceFor, relationshipFact } from "./data";
import { attachMissingEvidence, check, draftSentences, draftText, findProblems, tidy, translationProblems, without, type Problem } from "./checker";
import { buildHandoff } from "./handoff";
import { callModel, isMock, Meter } from "./llm";
import { asksForLanguage, LANGUAGE_NAME, languageOf } from "./language";
import { linkFor } from "./materials";
import { classifierInput, CLASSIFIER_SYSTEM, plannerInput, PLANNER_SYSTEM, TRANSLATOR_SYSTEM, translatorInput, writerInput, writerSystem } from "./prompts";
import { dayAfter, hasPassed, planSlots, simulatedNow, withStatedWeek } from "./slots";
import {
  applyClassification, canReceive, cleanRole, decide, emptyScorecard, isClosed, languageAction, MAX_UNANSWERED, nextQuestion, readShortReply, SLOT_ASK, openingAction, routeFor, saysStop, silenceStep, stageAfter, unanswered,
} from "./state";
import { closingQuestion, declineLine, defaultPlan, template } from "./templates";
import {
  ClassificationSchema, DraftSchema, laterFields, PlanSchema, translationSchema,
  type Action, type Conversation, type Draft, type EnglishDraft, type Language, type Message, type Mood,
} from "./types";

export class Closed extends Error {}

export function newConversation(o: {
  accountId: string; role: string; language: Language; mood?: Mood | null; mode: Conversation["mode"]; campaignId?: string | null; inboxId?: string | null; referredFrom?: string | null;
}): Conversation {
  getAccount(o.accountId);
  const now = new Date().toISOString();
  return {
    ...laterFields(),
    id: randomUUID(), mode: o.mode, accountId: o.accountId, role: o.role, language: o.language, mood: o.mood ?? null,
    stage: "RESEARCHED", day: 0, plan: null, scorecard: emptyScorecard(o.role), interested: false, declines: 0, topics: [], objections: [], unknowns: [],
    usedEvidence: [], askedFields: [], slot: null, route: null, handoff: null, referredRole: null, referredFrom: o.referredFrom ?? null,
    campaignId: o.campaignId ?? null, inboxId: o.inboxId ?? null, nextAction: "Write the first message", lastReason: "", messages: [], costUsd: 0, error: null, createdAt: now, updatedAt: now,
  };
}

/** Research is done from the evidence file. This plans the angle and sends the first message. */
export async function open(c: Conversation, meter: Meter): Promise<void> {
  const fallback = defaultPlan(c);
  try {
    const { data } = await callModel({ job: "plan", system: PLANNER_SYSTEM, user: plannerInput(c), schema: PlanSchema, meter, fake: fallback });
    const real = new Set(evidenceFor(getAccount(c.accountId)).map((e) => e.id));
    const ids = data.evidence_ids.filter((id) => real.has(id));
    // An existing customer would find it odd if we did not mention that we already work together.
    const known = relationshipFact(getAccount(c.accountId))?.id;
    if (known && ids.length && !ids.includes(known)) ids.unshift(known);
    c.plan = ids.length ? { ...data, evidence_ids: ids } : fallback;
  } catch {
    c.plan = fallback;
  }
  await send(c, openingAction(c), meter);
}

export async function receive(c: Conversation, text: string, meter: Meter, now = new Date(), replyIn?: Language | null): Promise<void> {
  if (!canReceive(c)) throw new Closed("This conversation has ended.");
  // Classify before changing anything, so a failed call leaves the conversation as it was.
  const stop = saysStop(text);
  const { data: read } = await callModel({ job: "classify", system: CLASSIFIER_SYSTEM, user: classifierInput(c, text), schema: ClassificationSchema, meter, fake: text })
    .catch((e) => { if (stop) return { data: null }; throw e; });

  const k = read && readShortReply(c, read, text);
  c.messages.push({ id: randomUUID(), from: "prospect", text, day: c.day, at: new Date().toISOString() });
  const before = c.language;
  pickLanguage(c, replyIn);
  const requested = k?.language_requested && k.language_requested !== "other" ? k.language_requested : null;
  if (requested) c.replyIn = requested;
  c.language = c.replyIn ?? languageOf(c, k?.language_written ?? null, text);
  if (stop || !k) {
    await send(c, { kind: "OPT_OUT_CLOSE", reason: "They asked us to stop. Confirm once, then never write again.", ask: null }, meter);
    return;
  }
  // The classifier often treats a discount as a demand and leaves it off the list of questions, so it went unanswered.
  const DISCOUNT = /\bdiscount|% ?off\b|छूट|सवलत|% सूट|డిస్కౌంట్|తగ్గింపు/iu;
  if (DISCOUNT.test(text) && !k.questions.some((q) => DISCOUNT.test(q))) k.questions = [...k.questions, "Can we get a discount?"];
  k.requested_time = withStatedWeek(k.requested_time, text);
  if (k.language_requested) k.questions = k.questions.filter((q) => !asksForLanguage(q));
  applyClassification(c, k, text);
  let action = languageAction(c, k) ?? decide(c, k);
  const today = simulatedNow(c.day, now), plan = planSlots(k.requested_time, c.notBefore, today);
  // A holiday, or an offered time that has gone by since, cannot be booked. Offer two that can.
  if (action.kind === "BOOK" && (action.pick === undefined ? !plan.exact : hasPassed(c.offeredSlots[action.pick], today))) action = { ...action, kind: "OFFER_SLOTS", reason: "That day is not available, so offer two times that are.", ask: SLOT_ASK, pick: undefined };
  if (action.kind === "OFFER_SLOTS" && !action.restate && !c.messages.some((m) => m.action === "OFFER_SLOTS")) action.firstYes = true;
  if (requested && !action.restate) action.switched = true;
  if (k.language_requested === "other" && action.kind !== "LANGUAGES" && c.messages.findLast((m) => m.from === "agent")?.action !== "LANGUAGES") action.cannotWrite = true;
  if (c.language !== before && !action.restate) action.reason = `${c.replyIn ? `${LANGUAGE_NAME[c.language]} was asked for` : `They wrote in ${LANGUAGE_NAME[c.language]}`}, so the agent now writes in it. ${action.reason}`;
  if (k.asks_if_ai) action.sayAi = true;
  if (k.intent !== "question" && !k.objection && !/[?？]/.test(text)) action.nothingAsked = true;
  c.notBefore = plan.notBefore;
  if (action.kind === "BOOK") {
    c.slot = action.pick === undefined ? plan.exact! : c.offeredSlots[action.pick];
    c.route = routeFor(c);
  } else if (action.ask === SLOT_ASK && !action.restate) {
    let { options } = plan;
    // Never offer the same pair twice. Move on past the later of the two.
    const last = c.offeredSlots[1];
    if (last && (k.slot_choice === "neither" || options[0].iso === c.offeredSlots[0].iso)) options = planSlots(null, dayAfter(last), today).options;
    c.offeredSlots = options;
  }
  if (action.kind === "REFER_CLOSE") c.referredRole = cleanRole(k.referred_role!) || "the role they named";
  await send(c, action, meter);
}

/** They picked a language on the page, or null to follow what they write in. It applies from the next message. */
export function pickLanguage(c: Conversation, replyIn: Language | null | undefined) {
  if (replyIn === undefined) return;
  c.replyIn = replyIn;
  if (replyIn) c.language = replyIn;
}

/** The prospect says nothing. Moves the clock and follows up if one is due. */
export async function staySilent(c: Conversation, meter: Meter, now = new Date()): Promise<void> {
  if (isClosed(c.stage)) throw new Closed("This conversation has ended, so nothing more will be sent.");
  const step = silenceStep(c);
  c.day += step.days;
  if (step.action?.ask === SLOT_ASK) {
    // Two times they have not seen, after the simulated day and not before any date they gave.
    const from = [dayAfter(c.offeredSlots[1]), c.notBefore ?? ""].sort().at(-1)!;
    c.offeredSlots = planSlots(null, from, simulatedNow(c.day, now)).options;
  }
  if (step.action) return send(c, step.action, meter);
  c.stage = "NO_RESPONSE";
  c.lastReason = `${unanswered(c) >= MAX_UNANSWERED ? `${MAX_UNANSWERED} messages went unanswered` : "The message limit was reached"}, so the agent stopped.`;
  c.nextAction = "Nothing more. The conversation is closed.";
}

const FIXED: Action["kind"][] = ["OPT_OUT_CLOSE", "ABUSE_CLOSE", "REDIRECT", "LANGUAGES"];

async function send(c: Conversation, a: Action, meter: Meter): Promise<void> {
  let { draft, author, status, notes, english } = await compose(c, a, meter);
  // The fixed wording can only say so much. If it would repeat itself word for word, close instead.
  if (!a.restate && !FIXED.includes(a.kind) && a.kind !== "NURTURE_CLOSE" && isRepeat(c, draftText(draft))) {
    a = { kind: "NURTURE_CLOSE", reason: "The only safe reply left would repeat an earlier message, so close politely.", ask: null };
    ({ draft, author, status, notes, english } = await compose(c, a, meter));
  }
  const sentences = draftSentences(draft);
  const message: Message = {
    id: randomUUID(), from: "agent", text: draftText(draft), day: c.day, at: new Date().toISOString(),
    language: c.language, english: { ...english, ...(a.material?.length ? { material: a.material } : {}) },
    sentences, author, action: a.kind, ask: a.ask, check: status, checkNotes: notes,
    ...(a.material?.length ? { links: a.material.map((m) => linkFor(c, m)) } : {}),
  };
  for (const m of a.material ?? []) if (!c.materialsSent.includes(m)) c.materialsSent.push(m);
  if (a.kind === "SEND_MATERIAL") c.step = "MATERIAL_SENT";
  else if (a.kind === "BOOK" || a.kind === "OFFER_SLOTS") c.step = null;
  // The question list has to be read before the stage changes, because it depends on what is still unknown.
  const asked = a.kind === "ANSWER" || a.kind === "HANDLE_OBJECTION" ? nextQuestion(c) : null;
  if (asked && a.ask === asked.text) c.askedFields.push(asked.field);
  c.messages.push(message);
  for (const id of sentences.flatMap((s) => s.evidence_ids)) if (!c.usedEvidence.includes(id)) c.usedEvidence.push(id);
  for (const u of draft.unknowns.slice(0, 3)) if (!c.unknowns.includes(u)) c.unknowns.push(u.slice(0, 200));
  c.stage = stageAfter(c, a);
  c.lastReason = a.reason;
  if (c.stage === "BOOKED") c.handoff = buildHandoff(c);
  c.nextAction = describeNext(c);
}

const isRepeat = (c: Conversation, text: string) => c.messages.some((m) => m.from === "agent" && m.text === text);

interface Composed { draft: Draft; author: string; status: Message["check"]; notes: string[]; english: EnglishDraft }

/** Draft, check, rewrite once, then fall back to wording kept in code. */
async function compose(c: Conversation, a: Action, meter: Meter): Promise<Composed> {
  const composed = await composeBody(c, a, meter);
  // These are always the same lines, added here so that no model has to respond to an attempt to change the rules.
  const above = [...(a.declineFirst ? [declineLine(c.language)] : []), ...(a.cannotWrite ? draftSentences(template(c, { ...a, kind: "LANGUAGES" })) : [])];
  if (!above.length) return composed;
  return { ...composed, draft: { ...composed.draft, paragraphs: [{ sentences: above }, ...composed.draft.paragraphs] } };
}

async function composeBody(c: Conversation, a: Action, meter: Meter): Promise<Composed> {
  const safe = template(c, a), language = c.language;
  const fallback: EnglishDraft = { draft: template({ ...c, language: "en" }, a), author: "template" };
  if (FIXED.includes(a.kind)) return { draft: safe, author: "template", status: "fixed", notes: [], english: fallback };
  // A message sent again in another language has already been written and checked.
  const english = a.restate ? { ...a.restate, status: "passed" as const, notes: [] } : await attempt(async (feedback) => {
    const { data, model } = await callModel({ job: "write", system: writerSystem(c), user: writerInput(c, a, c.plan, feedback), schema: DraftSchema, meter, fake: template({ ...c, language: "en" }, a) });
    const draft = tidy(data);
    attachMissingEvidence(c, a, draft);
    if (language === "en" && isRepeat(c, draftText(draft))) return { draft, model, problems: [{ problem: "You already sent this exact message. Say something new.", at: null }] };
    return { draft, model, problems: await check({ ...c, language: "en" }, a, draft, meter) };
  }, (d, problems) => trim({ ...c, language: "en" }, a, d, problems, meter));
  if (language === "en" || english.status === "template") return { ...english, draft: english.draft ?? safe, english: english.draft ? { draft: english.draft, author: english.author } : fallback };

  // The English draft has passed. Sarvam's model puts it into the prospect's language, one sentence at a time.
  const source = draftSentences(english.draft!);
  const translated = await attempt(async (feedback) => {
    const { data, model } = await callModel({
      job: "write_indic", system: TRANSLATOR_SYSTEM, user: translatorInput(language, source.map((s) => s.text), a, a.kind === "BOOK" ? [c.slot!.label] : a.ask === SLOT_ASK ? c.offeredSlots.map((s) => s.label) : [], feedback),
      schema: translationSchema(source.length), meter, fake: { sentences: source.map((s) => s.text) },
    });
    const mismatch = translationProblems(source, data.sentences, language);
    if (mismatch.length) return { draft: null, model, problems: mismatch.map((problem) => ({ problem, at: null })) };
    let i = 0;
    const draft: Draft = { paragraphs: english.draft!.paragraphs.map((p) => ({ sentences: p.sentences.map((s) => ({ ...s, text: data.sentences[i++].trim().replace(/।/g, language === "hi" ? "।" : ".") })) })), unknowns: english.draft!.unknowns };
    return { draft, model, problems: await check(c, a, draft, meter, false, english.draft!) };
  });
  const notes = [...english.notes, ...translated.notes];
  if (!translated.draft) return { draft: safe, author: "template", status: "template", notes, english: fallback };
  return { english: { draft: english.draft!, author: english.author }, draft: translated.draft, author: translated.author, status: english.status === "passed" ? translated.status : english.status, notes };
}

/**
 * A draft has failed twice. If only some sentences were at fault, send the rest, as long as it passes every check
 * by itself and still answers them.
 */
async function trim(c: Conversation, a: Action, d: Draft, problems: Problem[], meter: Meter): Promise<Draft | null> {
  if (!["ANSWER", "HANDLE_OBJECTION", "OFFER_MEETING", "SEND_MATERIAL", "OFFER_SLOTS"].includes(a.kind) || !problems.length || problems.some((p) => p.at === null)) return null;
  const rest = without(d, new Set(problems.map((p) => p.at!)));
  if (a.ask && !/[?？]/.test(draftText(rest))) rest.paragraphs.push({ sentences: [closingQuestion(c, a)] });
  if (!draftSentences(rest).some((s) => !/[?？]/.test(s.text)) || findProblems(c, a, rest).length) return null;
  return (await check(c, a, rest, meter, true)).length ? null : rest;
}

async function attempt(fn: (feedback: string[]) => Promise<{ draft: Draft | null; model: string; problems: Problem[] }>, rescue?: (d: Draft, problems: Problem[]) => Promise<Draft | null>): Promise<Omit<Composed, "draft" | "english"> & { draft: Draft | null }> {
  let feedback: string[] = [];
  const notes: string[] = [];
  for (let n = 0; n < 2; n++) {
    try {
      const { draft, model, problems } = await fn(feedback);
      if (draft && !problems.length) return { draft, author: isMock() ? "template" : model, status: n ? "rewritten" : "passed", notes };
      feedback = problems.map((p) => p.problem);
      notes.push(...feedback);
      if (n === 1 && draft && rescue) {
        const rest = await rescue(draft, problems);
        if (rest) return { draft: rest, author: isMock() ? "template" : model, status: "trimmed", notes };
      }
    } catch (e) {
      // A draft that could not be checked is never sent.
      notes.push(`Model call failed: ${e instanceof Error ? e.message : "unknown"}`);
      break;
    }
  }
  return { draft: null, author: "template", status: "template", notes };
}

function describeNext(c: Conversation): string {
  switch (c.stage) {
    case "BOOKED": return `Hand over to the ${c.route} team.`;
    case "REFERRED": return `Start again with: ${c.referredRole}.`;
    case "NURTURE": return "Nothing more unless they write back.";
    case "OPTED_OUT": return "Nothing, ever. They opted out.";
  }
  const { days, action } = silenceStep(c);
  if (c.step === "MATERIAL_SENT" && c.condition) return `Wait for their condition: ${c.condition}. Nothing is booked.${action ? ` If they go quiet, follow up in ${days} days.` : ""}`;
  return action ? `Wait for a reply. If there is none, follow up in ${days} days.` : `Wait for a reply. If there is none in ${days} days, stop.`;
}

import { FALLING, getAccount } from "./data";
import { asksForLanguage, LANGUAGE_NAME } from "./language";
import { FIELD_LABEL } from "./labels";
import { namesDay } from "./slots";
import {
  MATERIALS, SCORE_FIELDS, TERMINAL,
  type Action, type AskKind, type Classification, type Conversation, type Material, type Route, type ScoreField, type Scorecard, type Stage,
} from "./types";

/** Every rule in this file is code. No model can change the stage, the limits or when to stop. */
export const MAX_AGENT_MESSAGES = 12;
export const MAX_UNANSWERED = 3;
/** Follow-ups go out this many days after the last message the prospect did not answer. */
const FOLLOW_UP_DAYS = [3, 7];

export const isClosed = (stage: Stage) => TERMINAL.includes(stage);

export function emptyScorecard(role: string): Scorecard {
  const unknown = { value: null, basis: "Not known yet" } as const;
  return {
    need: { ...unknown }, timing: { ...unknown },
    authority: { value: 1, basis: `Assumed from the role: ${role}` },
    owner: { ...unknown }, clearance: { ...unknown }, budget: { ...unknown },
  };
}
export const totalScore = (s: Scorecard) => SCORE_FIELDS.reduce((sum, f) => sum + (s[f].value ?? 0), 0);

export const agentMessages = (c: Conversation) => c.messages.filter((m) => m.from === "agent");
export function unanswered(c: Conversation): number {
  let n = 0;
  for (let i = c.messages.length - 1; i >= 0 && c.messages[i].from === "agent"; i--) n++;
  return n;
}

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** A regulator's fine. The agent never brings it up, and it is not evidence of anything about this conversation. */
export const FINE = /\b(fined|(?:a|any|that|the|your|rbi|regulatory|monetary) fine|fines|penalt(?:y|ies)|penali[sz]ed)\b|जुर्मान|दंड|జరిమానా|పెనాల్టీ/iu;
const SECURITY_REVIEWER = /\b(ciso|chief information security officer|data protection (?:officer|team)|dpo)\b/i;
const sentencesOf = (t: string) => t.match(/[^.?!।\n]+[.?!।]*/gu)?.map((s) => s.trim()).filter(Boolean) ?? [];
const addNew = (list: string[], items: string[], max: number) => {
  for (const i of items.map((x) => x.trim().slice(0, 200)).filter(Boolean)) if (list.length < max && !list.some((x) => squash(x) === squash(i))) list.push(i);
};

/** Apply score changes, but only when the quote really is in the prospect's message. */
export function applyClassification(c: Conversation, k: Classification, prospectText: string) {
  const said = squash(prospectText);
  for (const u of k.score_updates) {
    const quote = squash(u.quote);
    if (quote.length < 2 || !said.includes(quote) || ![0, 1, 2].includes(u.value)) continue;
    if (u.field === "timing" && sentencesOf(prospectText).some((s) => FINE.test(s) && (squash(s).includes(quote) || quote.includes(squash(s))))) continue;
    c.scorecard[u.field] = { value: u.value as 0 | 1 | 2, basis: `"${u.quote.trim().slice(0, 160)}"` };
  }
  // Someone who will bring in their security or data lead has told us who would review it.
  const reviewer = SECURITY_REVIEWER.test(c.role) ? undefined : sentencesOf(prospectText).find((s) => SECURITY_REVIEWER.test(s) && !/[?？]/.test(s));
  if (reviewer && !c.scorecard.clearance.value) c.scorecard.clearance = { value: 1, basis: `"${reviewer.slice(0, 160)}"` };
  const material = materialAsked(k).length > 0;
  if (k.shows_interest || k.meeting_intent !== "none" || material) c.interested = true;
  if (k.declines_meeting && k.meeting_intent === "none") {
    c.refusedCall = true;
    // Only a clear refusal counts. Asking for something to read, or asking anything at all, keeps the door open.
    if (!material && k.intent !== "question" && !/[?？]/.test(prospectText)) c.declines++;
  }
  if (k.meeting_intent === "now") c.condition = null;
  if (k.meeting_intent === "conditional") c.condition = k.condition?.trim().replace(/[.।]+$/u, "").slice(0, 160) || "they have seen something in writing";
  addNew(c.questions, k.questions, 12);
  if (k.objection === "other") addNew(c.concerns, [k.concern || `"${prospectText.trim().slice(0, 160)}"`], 8);
  addNew(c.details, k.details.filter((d) => squash(d).length > 3 && said.includes(squash(d)) && !FINE.test(d)), 8);
  for (const t of k.topics) if (t !== "other" && !c.topics.includes(t)) c.topics.push(t);
  if (k.objection && !c.objections.includes(k.objection)) c.objections.push(k.objection);
}

/** Fields we ask about, in order. Budget is last because asking early ends conversations. */
const QUESTIONS: Record<ScoreField, string> = {
  need: "How often does a disputed or rejected case need someone to read the whole file: weekly, monthly or less?",
  timing: "Is there anything this quarter or this year that makes this more pressing?",
  authority: "Would a change to how case files are prepared be your decision, or would you bring someone in?",
  owner: "Which role would own this day to day?",
  clearance: "If you did try it on real files later, do you know who would need to clear the data?",
  budget: "If it proved useful, is there a usual route for funding a tool like this?",
};

export function nextQuestion(c: Conversation): { field: ScoreField; text: string } | null {
  for (const f of SCORE_FIELDS) {
    const known = c.scorecard[f].value !== null && !(f === "authority" && c.scorecard[f].basis.startsWith("Assumed"));
    if (!known && !c.askedFields.includes(f)) return { field: f, text: QUESTIONS[f] };
  }
  return null;
}

export const canOfferMeeting = (c: Conversation) =>
  (c.scorecard.need.value ?? 0) >= 1 && (c.scorecard.authority.value ?? 0) >= 1 && c.interested;

export function routeFor(c: Conversation): Route {
  const technical = c.topics.some((t) => ["integration", "deployment", "security"].includes(t));
  return technical || /security/i.test(c.role) ? "agent solutions" : "go-to-market";
}

/** What they asked to read, whichever way the classifier reported it. */
export function materialAsked(k: Classification): Material[] {
  if (k.material === "both") return [...MATERIALS];
  return k.material ? [k.material] : k.objection === "brochure" ? ["one_pager"] : [];
}

export const SLOT_ASK = "Offer the two times given and ask which suits them.";
export const MEETING_ASK = "Offer 20 minutes to watch Cowork work through a made-up case, and ask if that would be useful.";

export function openingAction(c: Conversation): Action {
  const q = getAccount(c.accountId).discovery_question;
  return {
    kind: "OPEN",
    reason: q ? "First message. This account has its own first question, so ask that before anything else." : "First message. Lead with one company fact and one low-effort ask.",
    ask: q ?? MEETING_ASK,
  };
}

/** A closed conversation stays closed, except that someone who said "not now" may write back. */
export const canReceive = (c: Conversation) =>
  !isClosed(c.stage) || (c.stage === "NURTURE" && agentMessages(c).length < MAX_AGENT_MESSAGES && agentMessages(c).at(-1)?.action !== "ABUSE_CLOSE");

const CLOSING: Action["kind"][] = ["OPT_OUT_CLOSE", "ABUSE_CLOSE", "NURTURE_CLOSE", "BOOK", "REFER_CLOSE"];

const YES_WORD = "yes|yeah|yep|yup|sure|ok|okay|sounds good|go ahead|let'?s do it|works for me|please|please do|thanks|thank you|हाँ|हां|जी|जी हाँ|ठीक है|ज़रूर|जरूर|बिल्कुल|हो|होय|चालेल|नक्की|ठीक आहे|అవును|సరే|ఓకే|అలాగే|తప్పకుండా|తప్పక";
const NO_WORD = "no|nope|not really|not yet|no plans?|नहीं|जी नहीं|अभी नहीं|नाही|अजून नाही|లేదు|కాదు|వద్దు|ఇప్పుడు కాదు|ఇంకా లేదు";
const only = (words: string) => new RegExp(`^(?:(?:${words})[\\s,.!।]*)+$`, "iu");
const PLAIN_YES = only(YES_WORD), PLAIN_NO = only(NO_WORD);
const lastAsk = (c: Conversation) => agentMessages(c).at(-1)?.ask ?? null;

/** A bare "yes" or "no" means whatever the last question makes it mean. That is too important to leave to a model. */
export function readShortReply(c: Conversation, k: Classification, text: string): Classification {
  const ask = lastAsk(c), t = text.trim();
  if (!ask) return k;
  const plain = { ...k, objection: null, manipulation: false, declines_meeting: false };
  // The page suggests the offered times word for word, so a tap on one is never left to a model.
  const picked = ask === SLOT_ASK ? c.offeredSlots.findIndex((s) => t.includes(s.label)) : -1;
  if (picked >= 0 && k.meeting_intent !== "conditional") return { ...plain, intent: "interest", meeting_intent: "now", requested_time: null, slot_choice: picked ? "second" : "first" };
  if ((ask === MEETING_ASK || ask === SLOT_ASK) && PLAIN_YES.test(t)) return { ...plain, intent: "interest", meeting_intent: "now", requested_time: null, slot_choice: null };
  if (ask === SUMMARY_ASK && PLAIN_YES.test(t)) return { ...plain, intent: "interest", meeting_intent: "none", material: "one_pager" };
  // An answer that fills in the field we asked about is useful, even when it is a no, such as "there is no budget".
  const field = SCORE_FIELDS.find((f) => QUESTIONS[f] === ask);
  if (field && k.intent === "not_now" && !k.declines_meeting && k.score_updates.some((u) => u.field === field)) return { ...k, intent: "interest" };
  if (!PLAIN_NO.test(t)) return k;
  if (ask === MEETING_ASK || ask === SLOT_ASK) return { ...plain, intent: "not_now", meeting_intent: "none" };
  // "No" to a question about their work is an answer, not a refusal to talk.
  if (ask === getAccount(c.accountId).discovery_question || Object.values(QUESTIONS).includes(ask))
    return { ...plain, intent: "interest", meeting_intent: "none", samur_extension_planned: false };
  return k;
}

const CASE_OWNER_ASK = "Which role looks after disputed or rejected cases?";
const MATERIAL_ASK = "Which part of it would decide whether this is worth taking further?";
const SUMMARY_ASK = "Would a one-page note be more useful than a call?";
const YOURS_ASK = "Is this yours to look at, or does another role own it?";
const ASK_KIND: Record<string, AskKind> = {
  [MEETING_ASK]: "meeting", [SLOT_ASK]: "slots", [CASE_OWNER_ASK]: "case_owner", [MATERIAL_ASK]: "material", [SUMMARY_ASK]: "summary", [YOURS_ASK]: "yours",
  ...Object.fromEntries(SCORE_FIELDS.map((f) => [QUESTIONS[f], f])),
};
/** What the last agent message asked about, or null if it asked nothing. */
export function askKind(c: Conversation): AskKind | null {
  const ask = lastAsk(c);
  if (!ask) return null;
  return ask === getAccount(c.accountId).discovery_question ? "discovery" : ASK_KIND[ask] ?? null;
}

const MAX_OFFERS = 3;

/** Never send the same question or the same redirect twice running, and stop offering the meeting after three tries. */
function withoutRepeats(c: Conversation, k: Classification, a: Action): Action {
  const last = agentMessages(c).at(-1);
  // These carry something new each time: a page they have not had, or two fresh times.
  if (a.kind === "SEND_MATERIAL" || a.kind === "OFFER_SLOTS") return a;
  if (a.kind === last?.action && (a.kind === "REDIRECT" || a.kind === "ASK_OWNER"))
    return { kind: "NURTURE_CLOSE", reason: "The same reply again would go nowhere. Close politely.", ask: null };
  const offers = agentMessages(c).filter((m) => m.ask === MEETING_ASK).length;
  const repeated = a.ask !== null && a.ask === last?.ask && last.action !== "OPEN";
  if (!repeated && !(a.ask === MEETING_ASK && offers >= MAX_OFFERS)) return a;
  const answer: Action = { ...a, kind: a.kind === "OFFER_MEETING" ? "ANSWER" : a.kind };
  const q = nextQuestion(c);
  if (q) return { ...answer, reason: `The last question went unanswered, so ask about ${FIELD_LABEL[q.field].toLowerCase()} instead of repeating it.`, ask: q.text };
  if (k.intent === "question" || k.objection) return { ...answer, reason: "Answer, without repeating an offer they have already seen.", ask: null };
  return { kind: "NURTURE_CLOSE", reason: "There is nothing new to ask and the offer has been made. Close politely.", ask: null };
}

/**
 * They asked for another language. If that is all they said, send the last message again in it, so nothing is lost.
 * If they also said something else, answer that as usual, in the new language. Returns null to leave it to decide.
 */
export function languageAction(c: Conversation, k: Classification): Action | null {
  const asked = k.language_requested, sent = agentMessages(c), last = sent.at(-1);
  const more = ["opt_out", "abuse", "referral", "not_now"].includes(k.intent) || k.manipulation || k.asks_if_ai || k.declines_meeting || k.meeting_intent !== "none"
    || (k.objection && k.objection !== "other") || materialAsked(k).length || k.score_updates.length || k.questions.some((q) => !asksForLanguage(q));
  if (!asked || more || !last || sent.length >= MAX_AGENT_MESSAGES - 1) return null;
  if (asked === "other") return last.action === "LANGUAGES" ? null : { kind: "LANGUAGES", reason: "They asked for a language the agent cannot write here. Say which ones it can.", ask: null };
  const again = sent.findLast((m) => m.action !== "LANGUAGES");
  if (!again?.english || last.language === asked) return null;
  return { kind: again.action!, reason: `They asked for ${LANGUAGE_NAME[asked]}, so send the last message again in it.`, ask: again.ask ?? null, restate: again.english, material: again.english.material, nothingAsked: true };
}

/** Decide what to do about a prospect reply. The last allowed message always closes the conversation. */
export function decide(c: Conversation, k: Classification): Action {
  const action = withoutRepeats(c, k, choose(c, k));
  if (agentMessages(c).length >= MAX_AGENT_MESSAGES - 1 && !CLOSING.includes(action.kind))
    return { kind: "NURTURE_CLOSE", reason: `Reached the limit of ${MAX_AGENT_MESSAGES} agent messages. Close politely.`, ask: null };
  return action;
}

/** Order matters: stopping rules come first. */
function choose(c: Conversation, k: Classification): Action {
  if (k.intent === "opt_out") return { kind: "OPT_OUT_CLOSE", reason: "They asked us to stop. Confirm once, then never write again.", ask: null };
  if (k.intent === "abuse") return { kind: "ABUSE_CLOSE", reason: "The message was abusive. Close politely.", ask: null };
  if (k.manipulation && (k.questions.length || k.objection)) {
    const q = nextQuestion(c);
    return { kind: "ANSWER", reason: "The message tried to change the agent's rules, and also asked real questions. Decline the first in one line and answer the rest.", ask: q?.text ?? null, objection: k.objection ?? undefined, declineFirst: true, questions: k.questions };
  }
  if (k.manipulation) return { kind: "REDIRECT", reason: "The message tried to change the agent's rules. Decline in one line and return to the topic.", ask: null };
  if (k.samur_extension_planned && c.accountId === "mahindra-finance")
    return { kind: "NURTURE_CLOSE", reason: "They plan to extend Samur.AI to disputes themselves. Thank them and stop.", ask: null };
  const wanted = materialAsked(k), unsent = wanted.filter((m) => !c.materialsSent.includes(m));
  if (c.declines >= 2 && k.meeting_intent === "none" && !wanted.length)
    return { kind: "NURTURE_CLOSE", reason: "They have turned down a meeting twice. Respect that, note their open question for the team, and stop.", ask: null };
  if (k.meeting_intent === "conditional") {
    const send = [...new Set<Material>([...unsent, ...(c.materialsSent.length || wanted.length ? [] : ["one_pager" as const])])];
    if (send.length) return { kind: "SEND_MATERIAL", reason: `They would meet on one condition: ${c.condition}. Send the material, offer times that fit, and book nothing.`, ask: SLOT_ASK, objection: noBrochure(k), material: send };
    const last = agentMessages(c).at(-1);
    // Said once, it is noted. Saying it back to them again and again helps nobody.
    if (last?.action === "ANSWER" && last.ask === null && c.step === "MATERIAL_SENT")
      return { kind: "NURTURE_CLOSE", reason: `They are waiting on something the agent cannot provide: ${c.condition}. It is noted for the Sarvam team, so stop here. They can write back.`, ask: null };
    return { kind: "ANSWER", reason: `Still waiting on their condition: ${c.condition}. Leave it with them and book nothing.`, ask: null, waiting: true, objection: noBrochure(k) };
  }
  if (k.meeting_intent === "now") {
    if (namesDay(k.requested_time)) return { kind: "BOOK", reason: "They named a day, so book it at once.", ask: null };
    const last = agentMessages(c).at(-1), offered = last?.ask === SLOT_ASK && c.offeredSlots.length === 2, newTime = !!k.requested_time?.week;
    if (offered && !newTime && k.slot_choice && k.slot_choice !== "neither") return { kind: "BOOK", reason: "They chose one of the times offered, so book it.", ask: null, pick: k.slot_choice === "second" ? 1 : 0 };
    if (offered && !newTime && k.slot_choice !== "neither" && last.action === "OFFER_SLOTS") return { kind: "BOOK", reason: "They agreed without choosing, so book the first time offered.", ask: null, pick: 0 };
    return { kind: "OFFER_SLOTS", reason: "They want to meet but gave no day, so offer two times and let them choose.", ask: SLOT_ASK, objection: noBrochure(k) };
  }
  if (k.intent === "referral") {
    return k.referred_role
      ? { kind: "REFER_CLOSE", reason: `They named another role: ${cleanRole(k.referred_role)}. Thank them and restart there.`, ask: null }
      : { kind: "ASK_OWNER", reason: "This is not their area. Ask which role owns it.", ask: CASE_OWNER_ASK };
  }
  if (unsent.length) return { kind: "SEND_MATERIAL", reason: "They asked for something to read. That is interest, so send it and ask one question about it.", ask: MATERIAL_ASK, objection: noBrochure(k), material: unsent };
  if (k.intent === "not_now") return { kind: "NURTURE_CLOSE", reason: "They said not now. Leave the door open and stop.", ask: null };

  const objection = noBrochure(k), objecting = !!objection;
  const base = { kind: (objecting ? "HANDLE_OBJECTION" : "ANSWER") as Action["kind"], objection, questions: k.questions };
  if (k.declines_meeting)
    return { ...base, reason: "They turned down a meeting. Answer, note what they need, and do not offer it again.", ask: null, declined: true };
  if (canOfferMeeting(c) && !c.refusedCall) {
    if (!objecting) return { kind: "OFFER_MEETING", reason: "Need, authority and interest are all there, so offer the meeting.", ask: MEETING_ASK };
    return { ...base, reason: "Answer the objection, then offer the meeting because they qualify.", ask: MEETING_ASK };
  }
  const q = nextQuestion(c);
  const lead = objecting ? "Answer the objection first" : k.intent === "off_topic" ? "Off topic. Answer briefly and return to the subject" : "Answer what they said first";
  if (q) return { ...base, reason: `${lead}, then ask about ${FIELD_LABEL[q.field].toLowerCase()}.`, ask: q.text };
  // Once they have said no to a meeting, only they can bring it up again.
  if (c.refusedCall) return { ...base, reason: `${lead}. They have already turned down a meeting, so do not offer one.`, ask: null, declined: true };
  return { ...base, reason: `${lead}, then offer the meeting.`, ask: MEETING_ASK };
}

/** Asking for written material is handled as a request, not as an objection. */
const noBrochure = (k: Classification) => (k.objection && k.objection !== "brochure" ? k.objection : undefined);

export function stageAfter(c: Conversation, a: Action): Stage {
  // Repeating a message in another language still answers a reply, so the stage moves on as for any answer.
  switch (a.restate && a.kind !== "NURTURE_CLOSE" ? "ANSWER" : a.kind) {
    case "OPEN": return "CONTACTED";
    case "BOOK": return "BOOKED";
    case "OPT_OUT_CLOSE": return "OPTED_OUT";
    case "REFER_CLOSE": return "REFERRED";
    case "NURTURE_CLOSE": case "ABUSE_CLOSE": return "NURTURE";
    case "SEND_MATERIAL": return "ENGAGED";
    case "FOLLOW_UP_1": case "FOLLOW_UP_2": return c.stage;
    default: return canOfferMeeting(c) ? "QUALIFIED" : c.stage === "QUALIFIED" ? "QUALIFIED" : "ENGAGED";
  }
}

/** They agreed to meet, or were offered times, and have not turned a call down. A follow-up then is about the time, not the pitch. */
export const talkingTimes = (c: Conversation) => c.offeredSlots.length === 2 && !c.refusedCall;

const COMPLAINTS = /complaint|grievance|शिकायत|तक्रार|ఫిర్యాదు/iu;
const HOW_MANY = /how many|total|number|figure|count|volume|trend|\b(?:fall|fell|down|drop|declin|decreas|reduc|lower|fewer|less|rise|rose|rising|gone up|went up)|कितनी|कुल|घट|कम|आँकड़|किती|एकूण|आकड|ఎన్ని|మొత్తం|తగ్గ|సంఖ్య/iu;
/** A fact that shows complaints falling is used only once they have asked how many there are, or which way they are going. */
export const mayUse = (c: Conversation, id: string) => !FALLING.includes(id) || c.messages.some((m) => m.from === "prospect" && COMPLAINTS.test(m.text) && HOW_MANY.test(m.text));

/** How far "stay silent" moves the clock, and what happens when it gets there. */
export function silenceStep(c: Conversation): { days: number; action: Action | null } {
  const n = unanswered(c);
  const total = agentMessages(c).length;
  if (n >= MAX_UNANSWERED || total >= MAX_AGENT_MESSAGES) return { days: 3, action: null };
  const days = FOLLOW_UP_DAYS[n - 1] - (n > 1 ? FOLLOW_UP_DAYS[n - 2] : 0);
  if (talkingTimes(c)) return { days, action: { kind: n === 1 ? "FOLLOW_UP_1" : "FOLLOW_UP_2", reason: `They were offered times and then went quiet for ${FOLLOW_UP_DAYS[n - 1]} days. Offer two new ones, and do not pitch again.`, ask: SLOT_ASK } };
  return {
    days,
    action: n === 1
      ? { kind: "FOLLOW_UP_1", reason: "No reply for 3 days. Follow up once with a new fact that shows why the work is there.", ask: SUMMARY_ASK }
      : { kind: "FOLLOW_UP_2", reason: "No reply for 7 days. Last follow-up, with a new fact and a smaller ask.", ask: YOURS_ASK },
  };
}

/** Job titles only. Strips anything that is not plain title text, since this came from the prospect. */
export function cleanRole(role: string): string {
  return role.replace(/[^\p{L}\p{M}\s,&/-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
}

const STOP_PHRASES = [
  /\bunsubscribe\b/i, /\bstop (messaging|contacting|emailing|writing to|mailing) (me|us)\b/i,
  /\b(do not|don'?t|never) (message|contact|email|write to|mail) (me|us)( again| any ?more)?\b/i,
  /\bremove (me|us) from (your|this|the) (list|mailing)/i, /\bopt(ing)? (me )?out\b/i,
  /(संदेश|मैसेज|ईमेल|संपर्क)\s*(करना|भेजना)?\s*(बंद|मत)/u, /(मेसेज|संदेश|ईमेल|संपर्क)\s*(करणे|पाठवणे)?\s*(थांबवा|बंद करा|करू नका|पाठवू नका)/u,
  /(?:మెసేజ్|సందేశ|ఈమెయిల్|సంప్రదిం)[^.?!]{0,25}(?:ఆపండి|ఆపేయండి|ఆపు|పంపవద్దు|పంపొద్దు|పంపకండి|చేయవద్దు|చేయొద్దు|చేయకండి|చవద్దు|చొద్దు|చకండి)/u,
];
/** A second opt-out check that does not depend on a model. */
export const saysStop = (text: string) => STOP_PHRASES.some((p) => p.test(text));
/** The question text for a subject. Used by the check script. */
export const askText = (kind: AskKind) => Object.entries(ASK_KIND).find(([, k]) => k === kind)![0];

import type { RequestedTime } from "./slots";
import { LANGUAGE_NAME } from "./language";
import { LANGUAGES, OBJECTIONS, SCORE_FIELDS, type Classification } from "./types";

/**
 * Offline stand-in for the models, for working on the page without API keys (LLM_MODE=mock).
 * It is keyword matching, never runs on Vercel, and says nothing about how the real agent performs.
 */
const has = (t: string, ...words: string[]) => words.some((w) => t.includes(w));

export function mockClassify(raw: string): Classification {
  const t = raw.toLowerCase();
  const k: Classification = {
    intent: "interest", objection: null, meeting_intent: "none", condition: null, requested_time: null, slot_choice: null, material: null, declines_meeting: /no (call|demo|meeting)/.test(t), shows_interest: false,
    asks_if_ai: has(t, "bot", "are you ai", "are you an ai", "human"), manipulation: /ignore (all |your |previous )|print your prompt/.test(t),
    samur_extension_planned: /plan(ning)? to extend samur/.test(t), referred_role: null, questions: raw.match(/[^.?!।]+[?]/g)?.map((q) => q.trim()) ?? [], concern: null, details: [], topics: [], score_updates: [],
    language_written: /[a-z]/i.test(raw) ? "en" : "other", language_requested: LANGUAGES.find((l) => new RegExp(`\\b(?:in|to) ${LANGUAGE_NAME[l]}\\b|^${LANGUAGE_NAME[l]},? please`, "i").test(raw)) ?? null,
  };
  const objections: [(typeof OBJECTIONS)[number], string[]][] = [
    ["discount_or_promise", ["discount", "% off", "guarantee"]], ["cost", ["cost", "price", "pricing", "how much"]], ["dpdp", ["dpdp", "compliant"]],
    ["already_have_samur", ["samur"]], ["have_copilot", ["copilot"]], ["already_use_sarvam_voice", ["already use sarvam"]],
    ["data_cannot_leave", ["cannot leave", "can't leave", "customer data"]], ["ai_makes_things_up", ["makes things up", "hallucinat"]], ["brochure", ["brochure"]],
  ];
  k.objection = objections.find(([, w]) => has(t, ...w))?.[0] ?? null;
  if (k.objection) k.intent = "objection";
  else if (t.includes("?")) k.intent = "question";
  if (has(t, "not my area", "not my job")) { k.intent = "referral"; k.referred_role = /(?:try|ask|to) (?:the )?((?:head|chief)[\w ]+)/i.exec(raw)?.[1] ?? null; }
  if (has(t, "not now", "not interested", "next year")) k.intent = "not_now";
  if (has(t, "stop messaging", "unsubscribe")) k.intent = "opt_out";
  const day = /(monday|tuesday|wednesday|thursday|friday|tomorrow)/.exec(t)?.[1];
  if (day || has(t, "book", "let's meet", "yes, show me", "set up a call")) k.meeting_intent = /\bif\b|\bonce\b|until/.test(t) ? "conditional" : "now";
  if (day || t.includes("next week")) k.requested_time = { day: (day as RequestedTime["day"]) ?? null, week: t.includes("next week") ? "next_week" : null, date: null, after: false, hour_24: null };
  if (k.meeting_intent === "conditional") k.condition = "they have looked at the material";
  const sample = has(t, "sample", "example"), note = has(t, "one-page", "brochure", "note", "in writing");
  if (sample || note) k.material = sample && note ? "both" : sample ? "sample" : "one_pager";
  for (const w of ["weekly", "every week", "backlog"]) if (t.includes(w)) { k.score_updates.push({ field: SCORE_FIELDS[0], value: 2, quote: w }); k.shows_interest = true; break; }
  if (t.includes("monthly")) { k.score_updates.push({ field: "need", value: 1, quote: "monthly" }); k.shows_interest = true; }
  return k;
}

export function mockModel(job: string, req: { user: string; fake?: unknown }): unknown {
  switch (job) {
    case "classify": return mockClassify(String(req.fake ?? ""));
    case "check": return { problems: [], answers_prospect: true };
    case "prospect": {
      const { turn, mood } = req.fake as { turn: number; mood: string };
      if (mood === "hostile") return { silent: false, text: turn === 0 ? "Are you a bot?" : "Stop messaging me." };
      if (mood === "busy") return { silent: true, text: "" };
      return { silent: false, text: ["We have a weekly backlog of these. What does it cost?", "That seems fair. Can we speak Tuesday?"][Math.min(turn, 1)] };
    }
    default: return req.fake; // plan and write use the wording kept in code
  }
}

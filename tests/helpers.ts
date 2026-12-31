import { newConversation, open } from "../lib/agent";
import { Meter, setFakeModel } from "../lib/llm";
import { mockModel } from "../lib/mock";
import type { RequestedTime } from "../lib/slots";
import { CheckSchema } from "../lib/types";
import type { z } from "zod";
import type { Classification, Conversation, Draft, Language } from "../lib/types";

export const noReply: Classification = {
  intent: "question", objection: null, meeting_intent: "none", condition: null, requested_time: null, slot_choice: null, material: null, declines_meeting: false, shows_interest: false,
  asks_if_ai: false, manipulation: false, samur_extension_planned: false, referred_role: null, questions: [], concern: null, details: [], topics: [], score_updates: [],
  language_written: "other", language_requested: null,
};
export type Check = z.infer<typeof CheckSchema>;
export const on = (day: RequestedTime["day"], o: Partial<RequestedTime> = {}): RequestedTime => ({ day, week: null, date: null, after: false, hour_24: null, ...o });
/** Fake models: classify returns k, write returns each draft in turn (then the safe template). */
export function fake(o: { k?: Partial<Classification>; drafts?: Draft[]; checks?: Check[]; onWrite?: (user: string) => void } = {}) {
  const drafts = [...(o.drafts ?? [])], checks = [...(o.checks ?? [])];
  setFakeModel((job, req) => {
    if (job === "classify" && o.k) return { ...noReply, ...o.k };
    if (job === "check") return checks.shift() ?? { problems: [], answers_prospect: true };
    if (job === "write" || job === "write_indic") { o.onWrite?.(req.user); return drafts.shift() ?? req.fake; }
    return mockModel(job, req);
  });
}
export const one = (text: string, ...evidence_ids: string[]): Draft => ({ paragraphs: [{ sentences: [{ text, evidence_ids }] }], unknowns: [] });
export const meter = () => new Meter();
export async function started(accountId = "sbi-general", language: Language = "en", role = "Head of Grievance Redressal"): Promise<Conversation> {
  const c = newConversation({ accountId, role, language, mode: "play" });
  fake();
  await open(c, meter());
  return c;
}

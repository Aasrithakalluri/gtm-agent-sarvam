import { evidenceFor, getAccount } from "./data";
import { isMock } from "./llm";
import { emailOf } from "./outreach";
import { askKind, canReceive, isClosed, silenceStep, totalScore } from "./state";
import type { Conversation, Evidence } from "./types";

/** What the browser is allowed to see. */
export function toView(c: Conversation) {
  const account = getAccount(c.accountId);
  const used = new Set(c.messages.flatMap((m) => m.sentences?.flatMap((s) => s.evidence_ids) ?? []));
  const evidence: Record<string, Evidence> = Object.fromEntries(evidenceFor(account).filter((e) => used.has(e.id)).map((e) => [e.id, e]));
  const { campaignId: _campaign, inboxId: _inbox, usedEvidence: _used, askedFields: _asked, ...rest } = c;
  return {
    ...rest,
    messages: c.messages.map(({ english: _english, ...m }) => ({ ...m, checkNotes: m.checkNotes?.map((n) => (n.startsWith("Model call failed") ? "A model did not answer in time, so wording kept in code was used." : n)) })),
    accountName: account.name, evidence, score: totalScore(c.scorecard), closed: isClosed(c.stage), canReply: canReceive(c), askKind: askKind(c),
    silenceDays: isClosed(c.stage) || !c.messages.length ? null : silenceStep(c).days, offline: isMock(), email: emailOf(c),
  };
}
export type View = ReturnType<typeof toView>;

export function toRow(c: Conversation) {
  return {
    id: c.id, campaignId: c.campaignId!, account: getAccount(c.accountId).name, role: c.role, referredFrom: c.referredFrom, mood: c.mood, stage: c.stage,
    score: totalScore(c.scorecard), closed: isClosed(c.stage), day: c.day, messages: c.messages.length, replied: c.messages.some((m) => m.from === "prospect"), costUsd: c.costUsd, error: c.error, createdAt: c.createdAt, reason: c.lastReason,
  };
}
export type CampaignRow = ReturnType<typeof toRow>;

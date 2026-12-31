import { getAccount } from "./data";
import { isClosed, silenceStep } from "./state";
import type { Conversation } from "./types";

/** The three companies one click writes to, in this order. Each uses the first role listed for it. */
export const OUTREACH = [
  { accountId: "mahindra-finance", why: "Already uses Sarvam's voice AI, and rejected complaints have a deadline." },
  { accountId: "idfc-first", why: "Has a joint lab with Sarvam, and RBI Ombudsman cases rose 31%." },
  { accountId: "sbi-general", why: "Complaints rose 19%, and each one must be resolved within 14 days." },
];
const place = (c: Conversation) => OUTREACH.findIndex((o) => o.accountId === c.accountId);
/** A referral sits straight after the email it came from. */
export const inOrder = (rows: Conversation[]) => [...rows].sort((a, b) => place(a) - place(b) || a.createdAt.localeCompare(b.createdAt));

/** Subject lines are written here, not by a model. They name the work of the role and never a fine. */
export function subjectFor(accountId: string, role: string): string {
  if (/security|data protection|ciso/i.test(role)) return "Data controls for reading complaint files";
  if (/claim/i.test(role)) return "Preparing disputed claim files";
  if (/audit/i.test(role)) return "Checking how complaint files are prepared";
  if (/nodal|ombudsman/i.test(role)) return getAccount(accountId).type === "bank" ? "Case files for Ombudsman complaints" : "Case files for rejected complaints";
  if (/grievance/i.test(role)) return "Complaint files and the 14-day limit";
  if (/customer|service/i.test(role)) return "Complaints that need the whole file read";
  return "Preparing disputed case files";
}

/** The email headers. Only conversations started from Outreach have them. */
export const emailOf = (c: Conversation) => (c.mode === "outreach"
  ? { subject: subjectFor(c.accountId, c.role), from: "AI agent for Sarvam's Cowork team", to: `${c.role}, ${getAccount(c.accountId).name} (simulated)` }
  : null);

export const hasReplied = (c: Conversation) => c.messages.some((m) => m.from === "prospect");
/** A follow-up comes after silence. One sent again in another language comes after a reply, so it does not count. */
const followUps = (c: Conversation) => c.messages.filter((m, i) => m.action?.startsWith("FOLLOW_UP") && c.messages[i - 1]?.from === "agent");

export type InboxStatus = "Waiting for reply" | "Followed up" | "Replied" | "Meeting booked" | "Stopped";
export function inboxStatus(c: Conversation): InboxStatus {
  if (c.stage === "BOOKED") return "Meeting booked";
  if (isClosed(c.stage)) return "Stopped";
  if (followUps(c).some((m) => m === c.messages.at(-1))) return "Followed up";
  return hasReplied(c) ? "Replied" : "Waiting for reply";
}

/** The preview: the first sentence about them. A first email opens by saying it is from an AI agent, so that line is passed over. */
function preview(c: Conversation): string {
  const m = c.messages.findLast((x) => x.from === "agent"), all = m?.sentences ?? [];
  return (m?.action === "OPEN" ? all.find((s) => s.evidence_ids.length) ?? all[1] : all[0])?.text ?? m?.text.split("\n")[0] ?? "";
}

/** One email in the inbox, as the browser sees it. */
export function toInboxRow(c: Conversation) {
  const sent = c.messages.length > 0;
  const next = sent && !isClosed(c.stage) && !hasReplied(c) ? silenceStep(c) : null;
  return {
    id: c.id, account: getAccount(c.accountId).name, role: c.role, referredFrom: c.referredFrom, why: OUTREACH[place(c)]?.why ?? "", ...emailOf(c)!, sent,
    firstLine: preview(c), day: c.day, status: inboxStatus(c),
    /** Only an unanswered email can be skipped ahead. `followsUp` is false once the agent has no follow-up left. */
    skip: next && { days: next.days, followsUp: !!next.action },
    followUps: followUps(c).length, replied: hasReplied(c), booked: c.stage === "BOOKED",
  };
}
export type InboxRow = ReturnType<typeof toInboxRow>;

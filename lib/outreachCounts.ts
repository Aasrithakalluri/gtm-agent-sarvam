import type { InboxRow } from "./outreach";

/** Counts of things that happened. "Emails sent" is first emails, so follow-ups and answers are not counted twice. */
export const inboxCounts = (rows: Pick<InboxRow, "sent" | "followUps" | "replied" | "booked">[]) => ({
  "Emails sent": rows.filter((r) => r.sent).length,
  "Follow-ups sent": rows.reduce((n, r) => n + r.followUps, 0),
  Replied: rows.filter((r) => r.replied).length,
  "Meetings booked": rows.filter((r) => r.booked).length,
});

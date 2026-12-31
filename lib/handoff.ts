import { evidenceFor, getAccount, publishedSource } from "./data";
import { FIELD_LABEL } from "./labels";
import { totalScore } from "./state";
import { SCORE_FIELDS, type Conversation, type Handoff } from "./types";

const OBJECTION_LABEL: Record<string, string> = {
  already_use_sarvam_voice: "Already uses Sarvam for voice", already_have_samur: "Already has Samur.AI", have_copilot: "Already has Copilot",
  data_cannot_leave: "Customer data cannot leave", ai_makes_things_up: "Worried about AI errors", cost: "Asked about cost", dpdp: "Asked about DPDP or legal compliance",
  brochure: "Asked for written material", discount_or_promise: "Asked for a discount or commitment", joint_lab: "Asked how this relates to the joint R&D Lab",
};

/** Built from stored state, not written by a model, so the rep only reads things that happened. */
export function buildHandoff(c: Conversation): Handoff {
  const a = getAccount(c.accountId);
  const facts = new Map(evidenceFor(a).map((e) => [e.id, e.fact]));
  const known = SCORE_FIELDS.filter((f) => c.scorecard[f].value !== null);
  const missing = SCORE_FIELDS.filter((f) => c.scorecard[f].value === null).map((f) => FIELD_LABEL[f].toLowerCase());
  const last = c.messages.findLast((m) => m.from === "prospect");
  const lines = [
    { label: "Why this account", text: c.plan?.evidence_ids.map((id) => facts.get(id)).filter(Boolean).slice(0, 2).join(" ") ?? "" },
    { label: "What they told us", text: known.map((f) => `${FIELD_LABEL[f]} ${c.scorecard[f].value}/2: ${c.scorecard[f].basis}`).join("; ") },
    { label: "Details they gave", text: c.details.map((d) => `"${d}"`).join("; ") },
    { label: "What they asked", text: c.questions.join("; ") },
    { label: "Already sent", text: c.materialsSent.map((m) => (m === "sample" ? "Sample output (an illustration)" : "One-page note")).join("; ") },
    { label: "Concerns raised", text: [...c.objections.filter((o) => o !== "other").map((o) => OBJECTION_LABEL[o] ?? o), ...c.concerns].join("; ") || "None" },
    { label: "Still to find out", text: missing.join(", ") || "Nothing on the scorecard" },
    { label: "Their last words", text: last ? `"${last.text.slice(0, 240)}"` : "" },
    { label: "Show them", text: `One made-up disputed case built on their published ${publishedSource(a)}. No customer data.` },
    { label: "Promised next step", text: `A 20-minute session with the ${c.route} team, ${c.slot!.label}.${c.unknowns.length ? " The agent said the open questions would be taken up there." : ""}` },
  ].filter((l) => l.text);
  return { route: c.route!, slot: c.slot!.label, account: a.name, role: c.role, score: totalScore(c.scorecard), lines, bringToMeeting: c.unknowns };
}

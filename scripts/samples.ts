// Runs simulated conversations with real models, saves one booked meeting and one honest failure,
// and measures cost per conversation from token usage: npm run samples
import { mkdir, writeFile } from "node:fs/promises";
import { newConversation, open, receive, staySilent } from "../lib/agent";
import { activeAccounts as accounts, getAccount } from "../lib/data";
import { isMock, Meter, type ModelEvent } from "../lib/llm";
import { simulateReply } from "../lib/prospect";
import { isClosed, totalScore } from "../lib/state";
import { MOODS, type Conversation } from "../lib/types";

if (isMock()) throw new Error("LLM_MODE=mock is set. Samples and costs are only meaningful with real models.");
const ROUNDS = 4; // every account with every mood

const started = Date.now();
/** Follows one referral, as the campaign does. Both conversations count separately. */
async function one(i: number) {
  const first = await play(i);
  const c = first.c;
  if (c.stage !== "REFERRED" || !c.referredRole) return [first];
  return [first, await play(i + 1, c.accountId, c.referredRole, c.role)];
}
async function play(i: number, accountId = accounts[i % accounts.length].id, role?: string, referredFrom?: string) {
  const a = getAccount(accountId), agent = new Meter(), prospect = new Meter();
  const c = newConversation({ accountId: a.id, role: role ?? a.roles[(Math.floor(i / accounts.length) + i) % a.roles.length], referredFrom, language: "en", mood: MOODS[Math.floor(i / accounts.length) % MOODS.length], mode: "autopilot" });
  await open(c, agent);
  while (!isClosed(c.stage)) {
    const text = await simulateReply(c, prospect);
    await (text === null ? staySilent(c, agent) : receive(c, text, agent));
  }
  return { c, agent, prospect };
}
const md = (c: Conversation, cost: number) => `# ${getAccount(c.accountId).name}, ${c.role} (simulated)

Outcome: ${c.stage}. ${c.lastReason} Score ${totalScore(c.scorecard)} of 12. Prospect mood: ${c.mood}. Cost: $${cost.toFixed(4)}.

Both sides were written by AI. The prospect is invented.

${c.messages.map((m) => `**${m.from === "agent" ? "Agent" : "Prospect"}, day ${m.day}**${m.from === "agent" ? ` (${m.author}, claim check: ${m.check})` : ""}\n\n${m.text}${m.links?.length ? `\n\nAttached: ${m.links.map((l) => l.label).join("; ")}` : ""}${m.sentences?.some((s) => s.evidence_ids.length) ? `\n\nEvidence: ${[...new Set(m.sentences.flatMap((s) => s.evidence_ids))].join(", ")}` : ""}`).join("\n\n---\n\n")}
${c.handoff ? `\n## Handoff note\n\n${c.handoff.route}, ${c.handoff.slot}\n\n${c.handoff.lines.map((l) => `- ${l.label}: ${l.text}`).join("\n")}${c.handoff.bringToMeeting.length ? `\n- Bring answers to: ${c.handoff.bringToMeeting.join("; ")}` : ""}\n` : ""}`;

const settled = await Promise.allSettled(Array.from({ length: accounts.length * ROUNDS }, (_, i) => one(i)));
const done = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
settled.forEach((r) => { if (r.status === "rejected") console.log("Failed run:", r.reason?.message); });
if (!done.length) throw new Error("No conversation finished.");
await mkdir("docs", { recursive: true });
const booked = done.filter((d) => d.c.stage === "BOOKED").sort((a, b) => b.c.messages.length - a.c.messages.length)[0];
const lost = done.filter((d) => d.c.stage !== "BOOKED" && d.c.stage !== "REFERRED").sort((a, b) => b.c.messages.length - a.c.messages.length)[0];
if (booked) await writeFile("docs/transcript-booked.md", md(booked.c, booked.agent.costUsd));
if (lost) await writeFile("docs/transcript-not-booked.md", md(lost.c, lost.agent.costUsd));
const keep = (slug: string, d: (typeof done)[number]) => ({ slug, conversation: { ...d.c, costUsd: d.agent.costUsd } });
if (booked && lost) await writeFile("data/featured.json", `${JSON.stringify([keep("booked", booked), keep("not-booked", lost)], null, 1)}\n`);

if (process.env.SAMPLES_DIR) for (const [i, d] of done.entries()) await writeFile(`${process.env.SAMPLES_DIR}/run-${String(i).padStart(2, "0")}-${d.c.stage}.md`, md(d.c, d.agent.costUsd));
const costs = done.map((d) => d.agent.costUsd).sort((a, b) => a - b);
const mean = costs.reduce((s, x) => s + x, 0) / costs.length;
const events = done.flatMap((d) => d.agent.events);
const row = (label: string, ev: ModelEvent[]) => `| ${label} | ${ev.length} | ${ev.filter((e) => !e.ok).length} | $${(ev.reduce((s, e) => s + e.costUsd, 0) / done.length).toFixed(4)} |`;
const stages = Object.entries(Object.groupBy(done, (d) => d.c.stage)).map(([s, l]) => `${s} ${l!.length}`).join(", ");
const agentMsgs = done.flatMap((d) => d.c.messages.filter((m) => m.from === "agent"));
await writeFile("docs/cost.md", `# Cost per conversation

Measured on ${new Date().toISOString().slice(0, 10)} from the token usage the APIs returned, over ${done.length} English conversations against simulated prospects.

- Mean: $${mean.toFixed(4)}. Median: $${costs[Math.floor(costs.length / 2)].toFixed(4)}. Range: $${costs[0].toFixed(4)} to $${costs.at(-1)!.toFixed(4)}.
- Covers the agent only. Playing the prospect cost a further $${(done.reduce((s, d) => s + d.prospect.costUsd, 0) / done.length).toFixed(4)} each.
- Agent messages: ${agentMsgs.length}. Rewritten after a failed check: ${agentMsgs.filter((m) => m.check === "rewritten").length}. Replaced with fixed wording: ${agentMsgs.filter((m) => m.check === "template").length}.
- Outcomes: ${stages}. These are simulated and are not a forecast.

| Job | Calls | Failed | Mean cost per conversation |
|---|---|---|---|
${Object.entries(Object.groupBy(events, (e) => `${e.job}, ${e.model}`)).map(([k, v]) => row(k, v!)).join("\n")}
`);
for (const m of agentMsgs.filter((m) => m.check === "template")) console.log(`Fixed wording (${m.action}): ${m.checkNotes?.join(" | ")}`);
console.log(`${Math.round((Date.now() - started) / 1000)}s. ${done.length} conversations. ${stages}. Mean $${mean.toFixed(4)}. Saved to docs/.${booked ? "" : " No meeting was booked, so run it again for that sample."}`);

// Replays short "yes" replies with the real models: npm run check:yes
import { newConversation, open, receive } from "../lib/agent";
import { isMock, Meter } from "../lib/llm";
import type { Language } from "../lib/types";
if (isMock()) throw new Error("LLM_MODE=mock is set. This check needs the real models.");
const runs: [string, Language, string[]][] = [
  ["idfc-first", "en", ["AI makes things up. Why would I trust it with a rejection letter?", "monthly", "sure", "yes"]],
  ["sbi-general", "en", ["yes", "yes"]],
  ["sbi-life", "en", ["ok", "sure"]],
  ["mahindra-finance", "en", ["no", "weekly", "sure", "yes"]],
  ["idfc-first", "hi", ["हाँ", "जी"]],
  ["sbi-general", "mr", ["हो", "चालेल"]],
  ["mahindra-finance", "te", ["లేదు", "ప్రతి వారం", "సరే", "అవును"]],
  ["sbi-general", "te", ["అవును", "సరే"]],
];
const meter = new Meter();
const out = await Promise.all(runs.map(async ([id, language, replies]) => {
  const c = newConversation({ accountId: id, role: "Chief Information Security Officer", language, mode: "play" });
  await open(c, meter);
  for (const r of replies) { if (c.stage === "BOOKED") break; await receive(c, r, meter); }
  const agent = c.messages.filter((m) => m.from === "agent").map((m) => m.text);
  return { id, language, stage: c.stage, repeats: agent.length - new Set(agent).size, log: c.messages.slice(1).map((m) => `  ${m.from === "agent" ? `AGENT [${m.action}, ${m.check}]` : "YOU"}: ${m.text.replace(/\n+/g, " ")}`) };
}));
for (const r of out) console.log(`${r.stage === "BOOKED" && !r.repeats ? "PASS" : "FAIL"} ${r.id} ${r.language}: ${r.stage}, ${r.repeats} repeated\n${r.log.join("\n")}\n`);
console.log(`$${meter.costUsd.toFixed(3)}`);
if (out.some((r) => r.stage !== "BOOKED" || r.repeats)) process.exitCode = 1;

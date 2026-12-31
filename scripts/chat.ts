// Talk to the agent in the terminal: npm run chat -- sbi-general "Head of Health Claims" en
import { createInterface } from "node:readline/promises";
import { newConversation, open, receive, staySilent } from "../lib/agent";
import { getAccount } from "../lib/data";
import { Meter } from "../lib/llm";
import { canReceive, totalScore } from "../lib/state";
import type { Language } from "../lib/types";

const [accountId = "sbi-general", role = getAccount(accountId).roles[0], language = "en"] = process.argv.slice(2);
const c = newConversation({ accountId, role, language: language as Language, mode: "play" });
const meter = new Meter();
const rl = createInterface({ input: process.stdin, output: process.stdout });
const show = () => {
  const m = c.messages.at(-1)!;
  if (m.from === "agent") console.log(`\nAGENT, day ${m.day} [${m.author}, ${m.check}]\n${m.text}\n`);
  if (m.checkNotes?.length) console.log(`Checker: ${m.checkNotes.join(" | ")}`);
  console.log(`${c.stage}, score ${totalScore(c.scorecard)}/12, $${meter.costUsd.toFixed(4)}. ${c.lastReason}`);
};
await open(c, meter);
show();
console.log('Type a reply, or press Enter on an empty line to stay silent. Ctrl+C to quit.');
rl.setPrompt("\nYOU> ");
rl.prompt();
for await (const line of rl) {
  const text = line.trim();
  if (text) await receive(c, text, meter); else if (c.stage === "NURTURE") break; else await staySilent(c, meter);
  show();
  if (!canReceive(c)) break;
  rl.prompt();
}
if (c.handoff) console.log("\nHANDOFF\n" + JSON.stringify(c.handoff, null, 2));
rl.close();

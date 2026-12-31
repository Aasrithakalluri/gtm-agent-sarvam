// How often does Sarvam's own wording reach the thread? npm run check:indic
import { newConversation, open } from "../lib/agent";
import { accounts } from "../lib/data";
import { Meter } from "../lib/llm";
import { LANGUAGES } from "../lib/types";

if (!process.env.SARVAM_API_KEY) throw new Error("SARVAM_API_KEY is not set.");
const INDIC = LANGUAGES.filter((l) => l !== "en");
const meter = new Meter();
const runs = await Promise.all(INDIC.flatMap((language) => accounts.flatMap((a) => a.roles.slice(0, 2).map(async (role) => {
  const c = newConversation({ accountId: a.id, role, language, mode: "play" });
  await open(c, meter);
  return { language, account: a.name, m: c.messages[0] };
}))));
for (const r of runs) console.log(`${r.language} ${r.account}: ${r.m.author}, ${r.m.check}${r.m.checkNotes?.length ? `. ${r.m.checkNotes.map((n) => n.slice(0, 150)).join(" | ")}` : ""}`);
for (const l of INDIC) console.log(`\nSample ${l}:\n${runs.find((r) => r.language === l && r.m.author === "sarvam-105b")?.m.text ?? "none from Sarvam"}`);
for (const e of meter.events.filter((e) => !e.ok)) console.log(`Failed: ${e.model}, ${e.ms} ms, ${e.error}`);
console.log(`\n${runs.filter((r) => r.m.author === "sarvam-105b").length} of ${runs.length} openers written by Sarvam, $${meter.costUsd.toFixed(3)}`);

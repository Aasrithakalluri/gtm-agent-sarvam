// Researches one company and prints every fact with its source. npm run leads:research -- "Company name" bank
import { mkdirSync, writeFileSync } from "node:fs";
import type { FoundCompany } from "../lib/leadSource";
import { Meter } from "../lib/llm";
import { research } from "../lib/research";
const [name, type = "bank"] = process.argv.slice(2);
if (!name) throw new Error('Give a company: npm run leads:research -- "Company name" bank');
const meter = new Meter();
try {
  const r = await research({ name, type: type as FoundCompany["type"] }, meter);
  mkdirSync("data/leads", { recursive: true });
  writeFileSync(`data/leads/research-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`, JSON.stringify(r, null, 2));
  for (const f of r.facts) console.log(`${f.id} [${f.kind}${f.sensitive ? ", sensitive" : ""}] ${f.fact}\n   period: ${f.period}\n   source: ${f.source_title} ${f.source_url}\n   quote: ${f.cited_text}\n`);
  console.log("Deadline:", r.deadline);
  console.log("Roles:", r.roles, "\nNot found:", r.not_found, "\nErrors:", r.errors, `\n${r.searches} searches, ${r.fetches} pages opened, ${r.sources.length} sources seen`);
  console.log("\nNOTES\n" + r.notes);
} finally {
  for (const e of meter.events) console.log(`${e.job} ${e.model} ${e.ok ? "ok" : e.error} ${Math.round(e.ms / 1000)}s in ${e.inputTokens} out ${e.outputTokens} $${e.costUsd.toFixed(3)}`);
}

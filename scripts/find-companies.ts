// Finds companies that fit data/icp.json and saves the list. npm run leads:find
import { mkdirSync, writeFileSync } from "node:fs";
import { findCompanies, icp, shortlist } from "../lib/leadSource";
import { Meter } from "../lib/llm";
const meter = new Meter();
try {
  const found = await findCompanies(icp, meter);
  const list = await shortlist(found.companies, icp, meter);
  mkdirSync("data/leads", { recursive: true });
  writeFileSync("data/leads/shortlist.json", JSON.stringify({ at: new Date().toISOString(), ...found, ...list, costUsd: meter.costUsd }, null, 2));
  console.log(`${found.note}\n\nFound ${found.companies.length}:`);
  for (const c of found.companies) console.log(`- ${c.name} (${c.type}): ${c.why} ${c.source ?? "[no source]"}`);
  console.log("\nKept:"); for (const c of list.keep) console.log(`- ${c.name}: ${c.reason}`);
  console.log("\nLeft out:"); for (const c of list.rejected) console.log(`- ${c.name}: ${c.reason}`);
} finally {
  for (const e of meter.events) console.log(`${e.job} ${e.model} ${e.ok ? "ok" : e.error} ${Math.round(e.ms / 1000)}s in ${e.inputTokens} out ${e.outputTokens} $${e.costUsd.toFixed(3)}`);
  console.log(`$${meter.costUsd.toFixed(3)}`);
}

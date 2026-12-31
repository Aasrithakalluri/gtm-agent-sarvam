// The whole research run: find, read, check, score and save. npm run leads:run
import { mkdirSync, writeFileSync } from "node:fs";
import { runLeads } from "../lib/leads";
import { findCompanies, icp, shortlist } from "../lib/leadSource";
import { Meter } from "../lib/llm";
import { research } from "../lib/research";
import { pgDb, PgStore, SCHEMA } from "../lib/store";
const db = process.env.DATABASE_URL ? pgDb(process.env.DATABASE_URL) : null;
if (db) await db.query(SCHEMA);
const store = db && new PgStore(db);
mkdirSync("data/leads", { recursive: true });
const run = await runLeads({
  discover: async (m) => { const found = await findCompanies(icp, m); return { ...found, ...await shortlist(found.companies, icp, m) }; },
  research, newMeter: () => new Meter(), say: console.log, capUsd: Number(process.env.RESEARCH_SPEND_CAP_USD) || 5,
  save: async (r) => { writeFileSync("data/leads/run.json", JSON.stringify(r, null, 2)); await store?.saveLeadRun(r); },
});
console.log(`\n${run.note} ${run.found} found.\n`);
for (const c of run.companies) {
  console.log(`${c.company} (${c.type}): ${c.score ? `${c.score.total} of 8. ${c.score.verdict}` : `FAILED ${c.error}`}  $${c.costUsd.toFixed(2)}`);
  for (const [t, x] of Object.entries(c.score?.tests ?? {})) console.log(`   ${t} ${x.value}: ${x.reason}`);
  for (const f of c.facts) console.log(`   ${f.id} ${f.status} [${f.kind}] ${f.fact} ${f.source_url}${f.problems.length ? `\n      ${f.problems.join(" ")}` : ""}`);
  console.log(`   roles: ${c.roles.map((r) => r.title).join("; ")}\n   not found: ${c.not_found.join("; ")}`);
}
console.log("\nLeft out:"); for (const r of run.rejected) console.log(`- ${r.name}: ${r.reason}`);
console.log(`\n${db ? "Saved to the database and" : "No database, saved to"} data/leads/run.json. $${run.costUsd.toFixed(2)}`);
await db?.end();

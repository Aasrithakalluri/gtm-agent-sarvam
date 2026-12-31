import { existsSync, readFileSync } from "node:fs";
import { pgDb, PgStore, SCHEMA } from "../lib/store";
const url = process.env.DATABASE_URL;
if (!url) {
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set");
  console.log("No DATABASE_URL, so nothing to migrate.");
} else {
  const db = pgDb(url);
  await db.query(SCHEMA);
  // The research run was made on a laptop, so a deploy carries it into the database. Loading it again changes nothing.
  const saved = "data/leads/run.json";
  if (existsSync(saved)) {
    const store = new PgStore(db);
    await store.saveLeadRun(JSON.parse(readFileSync(saved, "utf8")));
    const last = await store.lastLeadRun();
    console.log(`Research run saved. The latest in the database is from ${last?.startedAt}, with ${last?.companies.length} companies.`);
  }
  await db.end();
  console.log("Database is ready.");
}

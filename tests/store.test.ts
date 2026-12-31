import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MemoryStore, PgStore, SCHEMA, type Query, type Store } from "../lib/store";
import type { ModelEvent } from "../lib/llm";
import { started } from "./helpers";

const event: ModelEvent = { job: "write", model: "m", ok: true, ms: 5, costUsd: 0.25, inputTokens: 1, cachedTokens: 0, outputTokens: 1 };
const pg = new PGlite();
const query: Query = (sql, params) => pg.query(sql, params) as ReturnType<Query>;
beforeAll(async () => { await pg.exec(SCHEMA); await pg.exec(SCHEMA); });
afterAll(() => pg.close());

const stores: [string, () => Store][] = [
  ["memory", () => new MemoryStore()],
  ["postgres", () => new PgStore({ query, tx: (fn) => pg.transaction((t) => fn((s, p) => t.query(s, p) as ReturnType<Query>)) as Promise<never> })],
];
describe.each(stores)("%s store", (_name, make) => {
  it("round-trips a conversation and adds up cost", async () => {
    const s = make(), c = await started();
    c.campaignId = crypto.randomUUID();
    await s.create(c);
    await s.save(c, [event]);
    await s.save(c, [event]);
    const back = (await s.get(c.id))!;
    expect(back).toEqual(c);
    expect(back.costUsd).toBeCloseTo(0.5);
    expect(await s.spentTodayUsd()).toBeCloseTo(0.5);
    expect(await s.campaign(c.campaignId)).toHaveLength(1);
    expect((await s.recentCampaigns(5))[0].id).toBe(c.id);
    expect(await s.get(crypto.randomUUID())).toBeNull();
  });
  it("returns the last finished research run", async () => {
    const s = make(), run = (startedAt: string, status: "done" | "running") => ({ id: crypto.randomUUID(), startedAt, finishedAt: null, status, from: "web" as const, note: "", found: 0, rejected: [], companies: [], costUsd: 1 });
    expect(await s.lastLeadRun()).toBeNull();
    const done = run("2026-12-31T01:00:00.000Z", "done");
    for (const r of [run("2026-12-31T00:00:00.000Z", "done"), done, run("2026-12-31T02:00:00.000Z", "running")]) await s.saveLeadRun(r);
    expect(await s.lastLeadRun()).toEqual(done);
  });
  it("lets one request at a time hold a conversation", async () => {
    const s = make(), c = await started();
    await s.create(c);
    expect([await s.lock(c.id, 60), await s.lock(c.id, 60)]).toEqual([true, false]);
    await s.unlock(c.id);
    expect(await s.lock(c.id, 60)).toBe(true);
  });
  it("stops at the daily limit without counting refused requests", async () => {
    const s = make(), key = crypto.randomUUID();
    expect(await s.take(key, 8, 10)).toBe(true);
    expect(await s.take(key, 3, 10)).toBe(false);
    expect(await s.take(key, 2, 10)).toBe(true);
    expect(await s.take(key, 1, 10)).toBe(false);
  });
});

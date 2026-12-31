import { describe, expect, it, vi } from "vitest";
import saved from "../data/leads/run.json";
import { activeAccounts, getAccount } from "../lib/data";
import { lastRun } from "../lib/lastRun";
import { scoreLead, type LeadRun } from "../lib/leads";
import { compare, scoreAccount } from "../lib/thesis";

const run = saved as unknown as LeadRun;
const values = (id: string) => { const s = scoreAccount(getAccount(id)); return [s.tests.link.value, s.tests.deadline.value, s.tests.need.value, s.tests.room.value, s.lead]; };

describe("the thesis accounts on the agent's scorecard", () => {
  it("scores each one from its confirmed facts only", () => {
    expect(values("idfc-first")).toEqual([2, 2, 2, 2, true]);
    expect(values("sbi-general")).toEqual([0, 2, 2, 1, true]);
    // The complaint figure for Mahindra Finance is unconfirmed, so it fails the need test and is never shown.
    expect(values("mahindra-finance")).toEqual([2, 2, 0, 1, false]);
    expect(JSON.stringify(compare(run))).not.toMatch(/43,?174/);
  });
  it("never says a thesis account was searched for", () => {
    for (const a of activeAccounts) expect(JSON.stringify(scoreAccount(a))).not.toContain("found in public sources");
  });
});

describe("comparing the lists", () => {
  it("reports the saved run as it is: no overlap", () => {
    const c = compare(run);
    expect(c.both).toEqual([]);
    expect(c.agentOnly).toHaveLength(run.found);
    expect(c.thesisOnly.map((a) => a.name)).toEqual(["Mahindra Finance", "IDFC FIRST Bank", "SBI General Insurance"]);
    expect(c.rows).toHaveLength(run.companies.length + 3);
  });
  it("counts an overlap once, with the agent's own score", () => {
    const c = compare({ ...run, companies: [{ ...run.companies[0], company: "IDFC First Bank Ltd" }] });
    expect(c.both).toEqual(["IDFC First Bank Ltd"]);
    expect(c.rows.filter((r) => /idfc/i.test(r.name))).toMatchObject([{ from: "both", score: { total: run.companies[0].score!.total } }]);
  });
});

describe("the saved run", () => {
  it("has scores that match its own facts", () => { for (const c of run.companies) expect(scoreLead(c.facts, c.deadline), c.company).toEqual(c.score); });
  it("is shown if the database has none or is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await lastRun(() => ({ lastLeadRun: async () => null }))).id).toBe(run.id);
    expect((await lastRun(() => { throw new Error("down"); })).id).toBe(run.id);
    expect(await lastRun(() => ({ lastLeadRun: async () => ({ ...run, id: "newer" }) }))).toMatchObject({ id: "newer" });
  });
});

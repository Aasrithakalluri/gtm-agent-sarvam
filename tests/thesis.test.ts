import { afterEach, describe, expect, it, vi } from "vitest";
import saved from "../data/leads/run.json";
import { staySilent } from "../lib/agent";
import { ruleProblems } from "../lib/checker";
import { accounts, activeAccounts, evidenceFor, getAccount } from "../lib/data";
import { lastRun } from "../lib/lastRun";
import { scoreLead, type LeadRun } from "../lib/leads";
import { setFakeModel } from "../lib/llm";
import { plannerInput, writerInput, writerSystem } from "../lib/prompts";
import { FINE } from "../lib/state";
import { compare, scoreAccount } from "../lib/thesis";
import { LANGUAGES, type Action } from "../lib/types";
import { meter, one, started } from "./helpers";

afterEach(() => setFakeModel(null));

const run = saved as unknown as LeadRun;
const values = (id: string) => { const s = scoreAccount(getAccount(id)); return [s.tests.link.value, s.tests.deadline.value, s.tests.need.value, s.tests.room.value, s.lead]; };

describe("the thesis accounts on the agent's scorecard", () => {
  it("shows the scores given by hand, and each one passes", () => {
    expect(values("mahindra-finance")).toEqual([2, 2, 2, 1, true]);
    expect(values("idfc-first")).toEqual([2, 2, 2, 1, true]);
    expect(values("sbi-general")).toEqual([0, 2, 2, 1, true]);
    expect(activeAccounts.map((a) => scoreAccount(a).total)).toEqual([7, 7, 5]);
    expect(scoreAccount(getAccount("idfc-first")).tests.room.reason).toBe("Not confirmed. Ask which AI tools staff use today.");
  });
  it("never shows the complaint figure for Mahindra Finance that is still unconfirmed", () => {
    expect(JSON.stringify(compare(run))).not.toMatch(/43,?174/);
  });
  it("shows the RBI order on the leads page only, and keeps it and the fine out of every prompt and message", async () => {
    const order = /February 2026 about|late escalation|RBI order/i;
    expect(scoreAccount(getAccount("mahindra-finance")).tests.need.reason).toBe("Based on a public RBI order of February 2026 about late escalation of some rejected complaints. Never used in messages.");
    for (const a of accounts) for (const role of a.roles) for (const language of LANGUAGES) {
      const c = await started(a.id, language, role), act: Action = { kind: "ANSWER", reason: "", ask: null };
      for (const t of [JSON.stringify(evidenceFor(a)), plannerInput(c), writerSystem(c), writerInput(c, act, c.plan, [])]) expect(t).not.toMatch(order);
      await staySilent(c, meter()); await staySilent(c, meter());
      for (const m of c.messages) { expect(m.text).not.toMatch(order); expect(m.text).not.toMatch(FINE); }
    }
    const c = await started("mahindra-finance");
    for (const kind of ["OPEN", "ANSWER", "HANDLE_OBJECTION", "OFFER_MEETING", "SEND_MATERIAL", "OFFER_SLOTS", "BOOK", "REFER_CLOSE", "NURTURE_CLOSE", "FOLLOW_UP_1", "FOLLOW_UP_2"] as const)
      expect(ruleProblems(c, { kind, reason: "", ask: null }, one("The RBI fined your company this year.")).join(), kind).toMatch(/fine or penalty/);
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

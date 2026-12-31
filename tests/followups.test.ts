import { afterEach, describe, expect, it } from "vitest";
import { newConversation, receive, staySilent } from "../lib/agent";
import { ruleProblems } from "../lib/checker";
import { accounts, evidenceFor, followUpFacts, getAccount, regulation } from "../lib/data";
import { setFakeModel } from "../lib/llm";
import { writerInput, writerSystem } from "../lib/prompts";
import { hasPassed, planSlots, simulatedNow } from "../lib/slots";
import { SLOT_ASK } from "../lib/state";
import { template } from "../lib/templates";
import { LANGUAGES, type Action, type Conversation, type Language } from "../lib/types";
import { fake, meter, on, one, started } from "./helpers";

afterEach(() => setFakeModel(null));
const WED = new Date("2026-12-30T10:00:00Z"), last = (c: Conversation) => c.messages.at(-1)!;
const PITCH = /one-page|\bnote\b|complaint|Cowork/i;
async function saidYes(accountId = "sbi-general", language: Language = "en", role = getAccount(accountId).roles[0]) {
  const c = await started(accountId, language, role);
  fake({ k: { intent: "interest", meeting_intent: "now" } });
  await receive(c, "Yes, show me", meter(), WED);
  fake();
  return c;
}

describe("1. follow-up after a yes", () => {
  it("offers two new times after the simulated day, asks about another day, and does not pitch", async () => {
    for (const a of accounts) for (const language of LANGUAGES) {
      const c = await saidYes(a.id, language), seen = c.offeredSlots.map((s) => s.iso);
      for (const day of [3, 7]) {
        await staySilent(c, meter(), WED);
        expect(last(c)).toMatchObject({ day, ask: SLOT_ASK, action: day === 3 ? "FOLLOW_UP_1" : "FOLLOW_UP_2" });
        for (const s of c.offeredSlots) {
          expect(last(c).text).toContain(s.label);
          expect(seen).not.toContain(s.iso);
          expect(Date.parse(s.iso)).toBeGreaterThan(simulatedNow(day, WED).getTime());
          seen.push(s.iso);
        }
        expect(last(c).sentences!.flatMap((s) => s.evidence_ids)).toEqual([]);
        if (language === "en") { expect(last(c).text).toMatch(/another day/); expect(last(c).text).not.toMatch(PITCH); }
        const act: Action = { kind: last(c).action!, reason: "", ask: SLOT_ASK };
        expect(ruleProblems(c, act, template(c, act)), `${a.id} ${language}`).toEqual([]);
      }
      await staySilent(c, meter(), WED);
      expect(c.stage).toBe("NO_RESPONSE");
    }
  });
  it("still remembers the yes after another question, but not after they turn a call down", async () => {
    const c = await saidYes();
    fake({ k: { intent: "question", objection: "cost" } });
    await receive(c, "What does it cost?", meter(), WED);
    const no = structuredClone(c);
    await staySilent(c, meter(), WED);
    expect(last(c).ask).toBe(SLOT_ASK);
    fake({ k: { intent: "question", declines_meeting: true } });
    await receive(no, "Actually no call. What is the clause check?", meter(), WED);
    await staySilent(no, meter(), WED);
    expect(last(no).ask).not.toBe(SLOT_ASK);
  });
  it("respects a date they gave, and books a new time they pick", async () => {
    const c = await started();
    fake({ k: { meeting_intent: "now", requested_time: on(null, { week: "next_month" }) } });
    await receive(c, "Yes, next month", meter(), new Date("2027-01-06T10:00:00Z"));
    await staySilent(c, meter(), new Date("2027-01-06T10:00:00Z"));
    for (const s of c.offeredSlots) expect(s.iso >= "2027-02-01").toBe(true);
    fake({ k: { intent: "interest" } });
    const pick = c.offeredSlots[1];
    await receive(c, pick.label, meter(), new Date("2027-01-06T10:00:00Z"));
    expect(c).toMatchObject({ stage: "BOOKED", slot: pick });
  });
  it("rejects a model draft that pitches, offers a note or leaves out another day", async () => {
    const c = await saidYes(), act: Action = { kind: "FOLLOW_UP_1", reason: "", ask: SLOT_ASK };
    const times = `Would ${c.offeredSlots[0].label} or ${c.offeredSlots[1].label} suit you`;
    const problems = (t: string, ...ids: string[]) => ruleProblems(c, act, one(t, ...ids)).join(" ");
    expect(problems(`${times}, or would another day be better?`)).toBe("");
    expect(problems(`${times}?`)).toMatch(/another day/);
    expect(problems(`${times}, another day, or a one-page note?`)).toMatch(/note/);
    expect(problems(`${times}, or another day?`, "SG1")).toMatch(/pitch/);
    expect(writerInput(c, act, null, [])).not.toMatch(/Take the new fact|smaller ask/);
  });
});

describe("2. follow-up after no reply at all", () => {
  it("brings a new fact that shows need, and never one that shows complaints falling", async () => {
    const facts: Record<string, string[]> = {};
    for (const a of accounts) for (const role of a.roles) for (const language of LANGUAGES) {
      const c = await started(a.id, language, role), before = [...c.usedEvidence];
      await staySilent(c, meter(), WED);
      const ids = last(c).sentences!.flatMap((s) => s.evidence_ids);
      expect(ids).toHaveLength(1);
      expect(before).not.toContain(ids[0]);
      facts[`${a.id} ${role}`] = ids;
      await staySilent(c, meter(), WED);
      expect(c.messages.map((m) => m.text).join()).not.toMatch(/17,170|21,573/);
    }
    expect(facts["idfc-first Principal Nodal Officer"]).toEqual(["R4"]);
    expect(facts["idfc-first Head of Customer Service"]).toEqual(["IF1"]);
    expect(facts["sbi-general Head of Grievance Redressal"]).toEqual(["SG3"]);
  });
  it("gives IDFC FIRST Bank's total only once they ask", async () => {
    const c = await started("idfc-first"), act: Action = { kind: "ANSWER", reason: "", ask: null };
    const total = one("You received 17,170 complaints in 2025-26, down from 21,573 in 2024-25.", "IF2");
    expect(writerSystem(c)).not.toContain("17,170");
    expect(ruleProblems(c, act, total).join()).toMatch(/Leave out IF2/);
    expect(ruleProblems(c, { kind: "FOLLOW_UP_1", reason: "", ask: "x" }, one("Cowork makes documents. Useful?", "P1")).join()).toMatch(/shows why the work is there/);
    fake({ k: { intent: "question", questions: ["How many complaints did we get in total?"] } });
    await receive(c, "How many complaints did we get in total last year?", meter(), WED);
    expect(last(c).text).toMatch(/17,170[\s\S]*down from 21,573/);
    expect(writerSystem(c)).toContain("17,170");
    expect(ruleProblems(c, act, total)).toEqual([]);
    await staySilent(c, meter(), WED);
    expect(last(c).text).not.toContain("17,170");
  });
});

describe("SBI General when nobody replies", () => {
  it("says where it already uses AI and that Cowork does a different job, and never mentions the daily penalty", async () => {
    for (const role of getAccount("sbi-general").roles) for (const language of LANGUAGES) {
      const c = await started("sbi-general", language, role);
      await staySilent(c, meter(), WED);
      expect(last(c).sentences![0].evidence_ids).toEqual(["SG3"]);
      expect(last(c).sentences![1]).toMatchObject({ evidence_ids: [], text: expect.stringContaining("Cowork") });
      if (language === "en") expect(last(c).text).toMatch(/annual report describes AI in the contact centre, sales support and document processing\. Cowork would do a different job: preparing one disputed file\./);
      await staySilent(c, meter(), WED);
      expect(last(c)).toMatchObject({ action: "FOLLOW_UP_2" });
      expect(c.messages.map((m) => m.text).join()).not.toMatch(/5,?000/);
    }
  });
  it("sends back a model draft that uses the penalty, or leaves out the different job", async () => {
    const c = await started("sbi-general"), act: Action = { kind: "FOLLOW_UP_1", reason: "", ask: "x" };
    const problems = (...s: [string, ...string[]][]) => ruleProblems(c, act, { paragraphs: [{ sentences: s.map(([text, ...evidence_ids]) => ({ text, evidence_ids })) }], unknowns: [] }).join(" ");
    const report: [string, string] = ["Your annual report describes AI in the contact centre, sales support and document processing.", "SG3"], job: [string] = ["Cowork would do a different job: preparing one disputed file."], ask: [string] = ["Would a note help?"];
    expect(problems(report, job, ask)).toBe("");
    expect(problems(report, ask)).toMatch(/different job/);
    expect(problems(report, job, ["An ignored award costs Rs 5,000 per day.", "R2"], ask)).toMatch(/Leave penalties/);
    expect(problems(report, job, ["There is a daily penalty for late awards."], ask)).toMatch(/Leave penalties/);
    expect(writerInput(c, act, null, [])).toMatch(/Take the new fact from: SG3\n[\s\S]*different job/);
  });
  it("keeps the penalty out of every company's follow-ups, whatever was used before", () => {
    for (const a of accounts) for (const e of [null, ...evidenceFor(a)]) expect(followUpFacts(a, evidenceFor(a).map((x) => x.id).filter((id) => e && id !== e.id))).not.toContain("R2");
  });
});

describe("3. meeting times", () => {
  it("never offers 1 January, 26 January, a weekend or a time that has passed, on any day of the year", () => {
    for (let d = 0; d < 400; d++) for (const day of [0, 3, 7]) {
      const now = simulatedNow(day, new Date(Date.UTC(2026, 11, 1, (d * 5) % 24) + d * 86_400_000));
      for (const t of [null, on("today"), on("tuesday"), on("friday"), on(null, { week: "next_month" }), on(null, { date: { day: 26, month: 1 } }), on(null, { date: { day: 1, month: 1 } })]) {
        const p = planSlots(t, null, now);
        for (const s of [...p.options, ...(p.exact ? [p.exact] : [])]) {
          expect(s.label).not.toMatch(/^(?:Saturday|Sunday)| (?:1|26) January/);
          expect(hasPassed(s, now)).toBe(false);
        }
      }
    }
  });
  it("offers other times instead of booking a holiday, or an offered time that has gone by", async () => {
    const c = await started();
    fake({ k: { meeting_intent: "now", requested_time: on(null, { date: { day: 26, month: 1 } }) } });
    await receive(c, "Yes, 26 January", meter(), WED);
    expect(last(c)).toMatchObject({ action: "OFFER_SLOTS" });
    expect(c.offeredSlots[0].label).toMatch(/^Wednesday 27 January/);
    const old = c.offeredSlots[0], later = new Date("2027-02-10T10:00:00Z");
    fake({ k: { intent: "interest" } });
    await receive(c, old.label, meter(), later);
    expect(c.stage).not.toBe("BOOKED");
    for (const s of c.offeredSlots) expect(hasPassed(s, later)).toBe(false);
  });
});

it("4. no cited sentence in the fixed wording holds our own reasoning", async () => {
  const reasoning = /usually|probably|likely|which helps|\bso the\b|आम तौर पर.*पढ़|शायद|सहसा|बहुधा|బహుశా/iu;
  for (const a of accounts) for (const language of LANGUAGES) for (const used of [[], ...evidenceFor(a).map((e) => evidenceFor(a).map((x) => x.id).filter((id) => id !== e.id))]) {
    const c = newConversation({ accountId: a.id, role: a.roles[0], language, mode: "play" });
    c.usedEvidence = used;
    for (const kind of ["OPEN", "FOLLOW_UP_1", "FOLLOW_UP_2"] as const) for (const p of template(c, { kind, reason: "", ask: "x" }).paragraphs) for (const s of p.sentences) if (s.evidence_ids.length) expect(s.text).not.toMatch(reasoning);
  }
  const c = await started("sbi-general");
  await staySilent(c, meter(), WED);
  expect(last(c).sentences![1]).toMatchObject({ text: expect.stringContaining("Cowork would do a different job"), evidence_ids: [] });
  const bank = await started("idfc-first");
  await staySilent(bank, meter(), WED);
  expect(last(bank).sentences![1]).toMatchObject({ text: expect.stringContaining("probably"), evidence_ids: [] });
  expect(ruleProblems(c, { kind: "FOLLOW_UP_2", reason: "", ask: "x" }, one("SBI General settled 13,78,376 claims, and disputed ones usually need a full file read. Yours?", "SG2")).join()).toMatch(/separate sentences/);
});

describe("5. the reply to a yes", () => {
  it("starts with what they will see, then offers the times, and says it once", async () => {
    for (const language of LANGUAGES) {
      const c = await saidYes("idfc-first", language), said = last(c).sentences!;
      expect(last(c).action).toBe("OFFER_SLOTS");
      expect(said).toHaveLength(2);
      if (language === "en") expect(said[0].text).toBe("You will see one made-up case prepared from start to finish, with no customer data.");
      for (const s of c.offeredSlots) expect(said[1].text).toContain(s.label);
      fake({ k: { meeting_intent: "now", slot_choice: "neither" } });
      await receive(c, "Neither", meter(), WED);
      expect(last(c).sentences).toHaveLength(1);
    }
  });
  it("sends back a draft that goes straight to the times", async () => {
    const c = await saidYes(), act: Action = { kind: "OFFER_SLOTS", reason: "", ask: SLOT_ASK, firstYes: true };
    expect(ruleProblems(c, act, one(`Would ${c.offeredSlots[0].label} or ${c.offeredSlots[1].label} suit you?`)).join()).toMatch(/what they will see/);
    expect(writerInput(c, act, null, [])).toMatch(/Start with one short line on what they will see/);
  });
});

it("6. IDFC FIRST Bank's first email uses the 15-day Ombudsman limit, not the 30-day rule", async () => {
  expect(regulation.find((r) => r.id === "R5")).toMatchObject({ applies_to: ["bank"], source: expect.stringContaining("RBI-Integrated-Ombudsman-Scheme-2026.pdf") });
  const act: Action = { kind: "OPEN", reason: "", ask: "x" };
  for (const language of LANGUAGES) {
    const c = await started("idfc-first", language, "Principal Nodal Officer");
    expect(c.messages[0].text).toMatch(/15/);
    expect(c.messages[0].text).not.toMatch(/\b30\b/);
    const d = template(c, act);
    d.paragraphs[1].sentences[2].evidence_ids = ["R4"];
    expect(ruleProblems(c, act, d).join()).toMatch(/only regulation/);
  }
  const c = await started("idfc-first", "en", "Principal Nodal Officer");
  expect(writerInput(c, act, c.plan, [])).toMatch(/The regulation to use is R5[\s\S]*normally has 15 days/);
});

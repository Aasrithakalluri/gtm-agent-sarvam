import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getInbox, POST as startOutreach } from "../app/api/outreach/route";
import { GET as getCampaign } from "../app/api/campaigns/[id]/route";
import { GET as getCampaigns } from "../app/api/campaigns/route";
import { GET as getConversation } from "../app/api/conversations/[id]/route";
import { POST as act } from "../app/api/conversations/[id]/[action]/route";
import { POST as startPlay } from "../app/api/conversations/route";
import { accounts } from "../lib/data";
import { setFakeModel } from "../lib/llm";
import { mockModel } from "../lib/mock";
import { OUTREACH, subjectFor, type InboxRow } from "../lib/outreach";
import { inboxCounts } from "../lib/outreachCounts";
import { runCampaign } from "../lib/service";
import { FINE } from "../lib/state";
import { MemoryStore, PgStore, SCHEMA, store, type Query, type Store } from "../lib/store";

const g = globalThis as typeof globalThis & { __store?: Store };
let jobs: string[] = [];
beforeEach(() => { g.__store = new MemoryStore(); jobs = []; setFakeModel((job, req) => { jobs.push(job); return mockModel(job, req); }); });
afterEach(() => { setFakeModel(null); delete g.__store; });

/** One browser: it keeps its own cookie and address. */
function visitor(ip = crypto.randomUUID()) {
  let cookie = "";
  const req = (body?: unknown) => new Request("http://x/", { method: body ? "POST" : "GET", headers: { "x-real-ip": ip, ...(cookie ? { cookie: `other=1; ${cookie}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const at = <T extends object>(p: T) => ({ params: Promise.resolve(p) });
  const v = {
    start: async () => { const res = await startOutreach(req({})); cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie; return res; },
    inbox: async () => (await (await getInbox(req())).json()) as InboxRow[],
    act: (id: string, action: string, body: unknown = {}) => act(req(body), at({ id, action })),
    open: (id: string) => getConversation(req(), at({ id })),
    play: () => startPlay(req({ accountId: "sbi-general", role: "Head of Health Claims", language: "en", mood: "curious" })),
    /** Presses the button and lets the page ask for every email. */
    run: async () => { await v.start(); for (const r of await v.inbox()) expect((await v.act(r.id, "open")).status).toBe(200); return v.inbox(); },
  };
  return v;
}

describe("starting outreach", () => {
  it("one click creates exactly three conversations, in order, with the first role listed", async () => {
    const v = visitor(), rows = (await (await v.start()).json()) as InboxRow[];
    expect(rows.map((r) => [r.account, r.role])).toEqual([["Mahindra Finance", "Principal Nodal Officer"], ["IDFC FIRST Bank", "Principal Nodal Officer"], ["SBI General Insurance", "Head of Grievance Redressal"]]);
    expect(rows.every((r) => !r.sent)).toBe(true);
    expect(await v.inbox()).toEqual(rows);
  });
  it("keeps the order when the database returns rows with the same time in any order", async () => {
    const pg = new PGlite(), query: Query = (q, p) => pg.query(q, p) as ReturnType<Query>;
    await pg.exec(SCHEMA);
    g.__store = new PgStore({ query, tx: (fn) => pg.transaction((t) => fn((s, p) => t.query(s, p) as ReturnType<Query>)) as Promise<never> });
    for (let i = 0; i < 4; i++) expect((await visitor().run()).map((r) => r.account)).toEqual(["Mahindra Finance", "IDFC FIRST Bank", "SBI General Insurance"]);
    expect(await store().recentCampaigns(5)).toEqual([]);
    await pg.close();
  });
  it("writes each first email once, however often it is asked", async () => {
    const v = visitor(), [r] = await v.run();
    await Promise.all([v.act(r.id, "open"), v.act(r.id, "open")]);
    expect((await store().get(r.id))!.messages).toHaveLength(1);
  });
  it("lets the others finish when one fails, and the failed one can be tried again", async () => {
    const v = visitor();
    await v.start();
    const [a, b, c] = await v.inbox(), s = store(), save = s.save.bind(s);
    s.save = async (x, e) => { if (x.id === b.id && x.messages.length) throw new Error("test failure"); return save(x, e); };
    expect(await Promise.all([a, b, c].map(async (r) => (await v.act(r.id, "open")).status))).toEqual([200, 500, 200]);
    expect((await v.inbox()).map((r) => r.sent)).toEqual([true, false, true]);
    s.save = save;
    expect((await v.act(b.id, "open")).status).toBe(200);
    expect((await v.inbox()).every((r) => r.sent)).toBe(true);
  });
  it("counts as three of the daily conversations, and starting again makes a new inbox", async () => {
    const v = visitor(), old = await v.run();
    for (let i = 0; i < 15; i++) expect((await v.start()).status).toBe(200);
    expect((await v.inbox()).some((r) => old.some((o) => o.id === r.id))).toBe(false);
    expect([(await v.play()).status, (await v.play()).status, (await v.play()).status]).toEqual([200, 200, 429]);
    expect((await v.start()).status).toBe(429);
    expect(await v.inbox()).toHaveLength(3);
  });
});

describe("the preview", () => {
  it("shows the first sentence about them, not the introduction", async () => {
    const v = visitor(), rows = await v.run();
    expect(rows.map((r) => r.firstLine)).toEqual([expect.stringContaining("1 crore calls"), expect.stringContaining("4,824"), expect.stringContaining("6,779")]);
    await v.act(rows[0].id, "silence");
    expect((await v.inbox())[0].firstLine).toBe((await store().get(rows[0].id))!.messages[1].sentences![0].text);
  });
});

describe("the visitor is the prospect", () => {
  it("the simulated prospect never replies, even if the inbox is run as a campaign", async () => {
    const v = visitor(), [r] = await v.run();
    const saved = (await store().get(r.id))!, id = saved.inboxId!;
    // Without a campaign ID, neither this Autopilot nor an older version sharing the database can list or run it.
    expect(saved.campaignId).toBeNull();
    await runCampaign(id);
    expect((await getCampaign(new Request("http://x/"), { params: Promise.resolve({ id }) })).status).toBe(404);
    expect(await (await getCampaigns()).json()).toEqual([]);
    expect(jobs).not.toContain("prospect");
    for (const c of await store().inbox(id)) expect(c.messages.map((m) => m.from)).toEqual(["agent"]);
  });
  it("a follow-up lands in the same thread, and the agent stops after the last one", async () => {
    const v = visitor(), id = (await v.run())[0].id, seen = [];
    for (let i = 0; i < 3; i++) { await v.act(id, "silence", { onlyUnanswered: true }); const r = (await v.inbox())[0]; seen.push([r.status, r.day, r.followUps, r.skip?.followsUp ?? null]); }
    expect(seen).toEqual([["Followed up", 3, 1, true], ["Followed up", 7, 2, false], ["Stopped", 10, 2, null]]);
    expect((await store().get(id))!.messages).toHaveLength(3);
  });
  it("a reply cancels follow-ups, even one asked for from an inbox that is out of date", async () => {
    const v = visitor(), id = (await v.run())[2].id;
    expect((await v.act(id, "reply", { text: "What does it cost?" })).status).toBe(200);
    expect((await v.inbox())[2]).toMatchObject({ status: "Replied", skip: null });
    const before = (await store().get(id))!.messages;
    expect(before.map((m) => m.from)).toEqual(["agent", "prospect", "agent"]);
    expect((await v.act(id, "silence", { onlyUnanswered: true })).status).toBe(409);
    expect((await store().get(id))!.messages).toEqual(before);
  });
  it("stop cancels follow-ups for good", async () => {
    const v = visitor(), id = (await v.run())[1].id;
    await v.act(id, "silence", { onlyUnanswered: true });
    await v.act(id, "reply", { text: "Stop messaging me" });
    expect((await v.inbox())[1]).toMatchObject({ status: "Stopped", skip: null });
    const n = (await store().get(id))!.messages.length;
    for (const body of [{}, { onlyUnanswered: true }]) expect((await v.act(id, "silence", body)).status).toBe(409);
    expect((await v.act(id, "reply", { text: "Hello?" })).status).toBe(409);
    expect((await store().get(id))!.messages).toHaveLength(n);
  });
  it("a referral joins the same inbox, next to the email it came from", async () => {
    const v = visitor(), rows = await v.run();
    await v.act(rows[0].id, "reply", { text: "This is not my area, try the Head of Operations" });
    expect((await v.act(rows[0].id, "referral")).status).toBe(200);
    expect((await v.inbox()).map((r) => r.role)).toEqual(["Principal Nodal Officer", "Head of Operations", "Principal Nodal Officer", "Head of Grievance Redressal"]);
  });
});

describe("counts", () => {
  it("match what happened", async () => {
    const v = visitor();
    await v.start();
    expect(inboxCounts(await v.inbox())).toEqual({ "Emails sent": 0, "Follow-ups sent": 0, Replied: 0, "Meetings booked": 0 });
    const [a, b, c] = await v.run();
    expect(inboxCounts(await v.inbox())).toEqual({ "Emails sent": 3, "Follow-ups sent": 0, Replied: 0, "Meetings booked": 0 });
    await v.act(a.id, "silence"); await v.act(a.id, "silence"); await v.act(b.id, "silence");
    await v.act(b.id, "reply", { text: "Monthly. What does it cost?" });
    await v.act(c.id, "reply", { text: "Can we speak Tuesday?" });
    const now = await v.inbox();
    expect(inboxCounts(now)).toEqual({ "Emails sent": 3, "Follow-ups sent": 3, Replied: 2, "Meetings booked": 1 });
    expect(now.map((r) => r.status)).toEqual(["Followed up", "Replied", "Meeting booked"]);
  });
  it("a follow-up sent again in another language is not a second follow-up", async () => {
    const v = visitor(), [a] = await v.run();
    await v.act(a.id, "silence");
    await v.act(a.id, "reply", { text: "Please write in Hindi" });
    expect((await store().get(a.id))!.messages.at(-1)!.action).toBe("FOLLOW_UP_1");
    expect((await v.inbox())[0]).toMatchObject({ followUps: 1, status: "Replied" });
  });
});

describe("privacy", () => {
  it("two visitors never see each other's inbox", async () => {
    const a = visitor("same office"), b = visitor("same office"), mine = await a.run();
    expect(await b.inbox()).toEqual([]);
    const theirs = await b.run();
    expect((await a.inbox()).map((r) => r.id)).toEqual(mine.map((r) => r.id));
    expect(theirs.some((r) => mine.some((m) => m.id === r.id))).toBe(false);
    for (const other of [b, visitor()]) {
      expect((await other.open(mine[0].id)).status).toBe(404);
      for (const action of ["open", "reply", "silence", "referral"]) expect((await other.act(mine[0].id, action, { text: "Hello" })).status).toBe(404);
    }
    const seen = await a.open(mine[0].id);
    expect(seen.status).toBe(200);
    expect(await seen.json()).not.toHaveProperty("inboxId");
  });
  it("a Play the prospect conversation still opens by its link, without email headers", async () => {
    const made = await (await visitor().play()).json(), res = await visitor().open(made.id);
    expect(res.status).toBe(200);
    expect((await res.json()).email).toBeNull();
  });
});

it("no subject line mentions a fine or penalty, or is long or hyped", () => {
  const roles = [...new Set(accounts.flatMap((a) => a.roles)), "Head of Operations", "the role they named"];
  for (const a of accounts) for (const role of roles) {
    const s = subjectFor(a.id, role);
    expect(s).not.toMatch(FINE);
    expect(s).not.toMatch(/\bfine|penal|sanction|breach|!|revolution|transform|unlock|boost|game.?chang|free\b/i);
    expect(s.length).toBeLessThanOrEqual(50);
  }
  expect(OUTREACH).toHaveLength(3);
});

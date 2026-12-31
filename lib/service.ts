import { createHmac, randomUUID } from "node:crypto";
import { newConversation, open, pickLanguage, receive, staySilent } from "./agent";
import { activeAccounts, getAccount } from "./data";
import { Meter, ModelUnavailable, type Step } from "./llm";
import { hasReplied, inOrder, OUTREACH } from "./outreach";
import { simulateReply } from "./prospect";
import { isClosed } from "./state";
import { store } from "./store";
import { MOODS, type Conversation, type Language, type Mood } from "./types";

export class UserError extends Error { constructor(message: string, readonly status = 400) { super(message); } }

const PER_IP = 50;
const spendCap = () => Number(process.env.DAILY_SPEND_CAP_USD) || 5;

async function assertBudget() {
  if (await store().spentTodayUsd() >= spendCap()) throw new UserError("This demo has used its budget for today. It resets at 05:30 India time.", 429);
}
/** Only a keyed hash of the address is stored. */
async function takeQuota(ip: string, amount: number) {
  const key = createHmac("sha256", process.env.IP_HASH_SECRET || "local-only").update(ip).digest("hex").slice(0, 32);
  if (!await store().take(`ip:${key}`, amount, PER_IP)) throw new UserError(`You have reached the limit of ${PER_IP} conversations a day from one address. Please come back tomorrow.`, 429);
}

type OnStep = (s: Step) => void;
/** One turn at a time per conversation, saved together with the cost of its model calls. */
async function turn(id: string, fn: (c: Conversation, m: Meter) => Promise<void>, onStep?: OnStep): Promise<Conversation> {
  const db = store();
  if (!await db.lock(id, 150)) {
    if (!await db.get(id)) throw new UserError("That conversation does not exist.", 404);
    throw new UserError("The agent is still writing. Please wait a moment.", 409);
  }
  const meter = new Meter(onStep);
  try {
    const c = (await db.get(id))!;
    const before = structuredClone(c);
    try {
      await fn(c, meter);
    } catch (e) {
      await db.save(before, meter.events); // Keep the cost of a failed turn, but not a half-finished state.
      throw e;
    }
    await db.save(c, meter.events);
    return c;
  } finally {
    await db.unlock(id);
  }
}

export async function start(ip: string, o: { accountId: string; role: string; language: Language; mood: Mood | null; referredFrom?: string; mode?: "play" | "outreach"; campaignId?: string | null }, onStep?: OnStep): Promise<Conversation> {
  await assertBudget();
  await takeQuota(ip, 1);
  const c = newConversation({ mode: "play", ...o });
  await store().create(c);
  return turn(c.id, open, onStep);
}

type ReplyIn = Language | null | undefined;
export async function reply(id: string, text: string, onStep?: OnStep, replyIn?: ReplyIn) { await assertBudget(); return turn(id, (c, m) => receive(c, text, m, new Date(), replyIn), onStep); }
/** From the inbox, a skip counts only while the email is unanswered. The check is inside the turn, so a reply sent just before it wins. */
export async function silence(id: string, onStep?: OnStep, replyIn?: ReplyIn, onlyUnanswered = false) {
  await assertBudget();
  return turn(id, async (c, m) => {
    if (onlyUnanswered && hasReplied(c)) throw new UserError("They have replied, so this follow-up was cancelled.", 409);
    pickLanguage(c, replyIn);
    return staySilent(c, m);
  }, onStep);
}

export async function startReferral(ip: string, id: string, onStep?: OnStep) {
  const c = await store().get(id);
  if (!c?.referredRole || c.stage !== "REFERRED") throw new UserError("There is no referral to follow here.");
  return start(ip, { accountId: c.accountId, role: c.referredRole, language: c.language, mood: c.mood, referredFrom: c.role, ...(c.mode === "outreach" ? { mode: c.mode, campaignId: c.campaignId } : {}) }, onStep);
}

/** Creates one conversation per account. runCampaign then works through them with nobody typing. */
export async function createCampaign(ip: string): Promise<string> {
  await assertBudget();
  await takeQuota(ip, activeAccounts.length);
  const id = randomUUID();
  const offset = Math.floor(Math.random() * 12);
  for (const [i, a] of activeAccounts.entries()) {
    await store().create(newConversation({
      accountId: a.id, role: a.roles[(offset + i) % a.roles.length], language: "en", mood: MOODS[(offset + i) % MOODS.length], mode: "autopilot", campaignId: id,
    }));
  }
  return id;
}

/** Creates one unwritten email per company, for one visitor. The page then asks for each to be written, so its progress is real. */
export async function createOutreach(ip: string): Promise<string> {
  await assertBudget();
  await takeQuota(ip, OUTREACH.length);
  const id = randomUUID();
  for (const { accountId } of OUTREACH)
    await store().create(newConversation({ accountId, role: getAccount(accountId).roles[0], language: "en", mode: "outreach", campaignId: id }));
  return id;
}
/** Writes the first email. Asking twice changes nothing, so a refresh or "Try again" cannot send it twice. */
export async function writeFirst(id: string, onStep?: OnStep) {
  await assertBudget();
  return turn(id, async (c, m) => { if (!c.messages.length) await open(c, m); }, onStep);
}
export const inbox = async (id: string) => inOrder((await store().campaign(id)).filter((c) => c.mode === "outreach"));

const RUN_BUDGET_MS = 230_000;
export async function runCampaign(id: string): Promise<void> {
  const deadline = Date.now() + RUN_BUDGET_MS;
  await Promise.all((await store().campaign(id)).filter((c) => c.mode === "autopilot" && !isClosed(c.stage)).map((c) => runOne(c.id, deadline)));
}

async function runOne(id: string, deadline: number): Promise<void> {
  try {
    for (let step = 0; step < 30 && Date.now() < deadline; step++) {
      await assertBudget();
      const c = await turn(id, async (c, m) => {
        c.error = null;
        if (!c.messages.length) return open(c, m);
        const text = await simulateReply(c, m);
        return text === null ? staySilent(c, m) : receive(c, text, m);
      });
      if (!isClosed(c.stage)) continue;
      // Follow one referral, so a campaign cannot chain without end.
      if (c.stage === "REFERRED" && c.referredRole && !c.referredFrom) {
        const next = newConversation({ accountId: c.accountId, role: c.referredRole, language: c.language, mood: MOODS[Math.floor(Math.random() * MOODS.length)], mode: "autopilot", campaignId: c.campaignId, referredFrom: c.role });
        await store().create(next);
        return runOne(next.id, deadline);
      }
      return;
    }
  } catch (e) {
    if (e instanceof UserError && e.status === 409) return; // Another run already has this conversation.
    const c = await store().get(id);
    if (!c) return;
    c.error = e instanceof UserError ? e.message : e instanceof ModelUnavailable ? "A model did not respond. The run will resume when someone opens this page." : "Something went wrong in this run.";
    console.error("campaign step failed", id, e);
    await store().save(c, []);
  }
}

/** A run is stalled if it is unfinished and nothing has been saved for a while. */
export const isStalled = (rows: Conversation[]) => rows.some((c) => !isClosed(c.stage) && Date.now() - Date.parse(c.updatedAt) > 90_000);

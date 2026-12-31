import { Pool } from "pg";
import type { ModelEvent } from "./llm";
import type { LeadRun } from "./leads";
import { totalScore } from "./state";
import { laterFields, type Conversation, type Message } from "./types";

export interface Store {
  create(c: Conversation): Promise<void>;
  get(id: string): Promise<Conversation | null>;
  /** Writes the conversation, any new messages, a scorecard snapshot and the model calls in one transaction. */
  save(c: Conversation, events: ModelEvent[]): Promise<void>;
  /** False if another request is already working on this conversation. */
  lock(id: string, seconds: number): Promise<boolean>;
  unlock(id: string): Promise<void>;
  /** Adds to a daily counter unless that would pass the limit. */
  take(key: string, amount: number, limit: number): Promise<boolean>;
  spentTodayUsd(): Promise<number>;
  campaign(id: string): Promise<Conversation[]>;
  recentCampaigns(limit: number): Promise<Conversation[]>;
  /** One visitor's Outreach emails. These have no campaign ID, so nothing that lists or runs campaigns can find them. */
  inbox(id: string): Promise<Conversation[]>;
  /** Research runs are kept apart from conversations, and so is what they cost. */
  saveLeadRun(r: LeadRun): Promise<void>;
  lastLeadRun(): Promise<LeadRun | null>;
}

export const SCHEMA = `
create table if not exists conversations (
  id uuid primary key, mode text not null, account_id text not null, role text not null, language text not null,
  stage text not null, score int not null, cost_usd double precision not null default 0, campaign_id uuid,
  state jsonb not null, locked_until timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists conversations_campaign on conversations (campaign_id, created_at);
create table if not exists messages (
  id uuid primary key, conversation_id uuid not null references conversations(id) on delete cascade, seq int not null,
  sender text not null, body text not null, day int not null, meta jsonb not null, created_at timestamptz not null default now(),
  unique (conversation_id, seq));
create table if not exists scorecards (
  conversation_id uuid not null references conversations(id) on delete cascade, after_message int not null,
  fields jsonb not null, total int not null, created_at timestamptz not null default now(), primary key (conversation_id, after_message));
create table if not exists events (
  id bigint generated always as identity primary key, conversation_id uuid references conversations(id) on delete cascade,
  job text not null, model text not null, ok boolean not null, ms int not null, input_tokens int not null, cached_tokens int not null,
  output_tokens int not null, cost_usd double precision not null, error text, created_at timestamptz not null default now());
create index if not exists events_created on events (created_at);
create table if not exists lead_runs (
  id uuid primary key, status text not null, cost_usd double precision not null, data jsonb not null, created_at timestamptz not null default now());
create table if not exists daily_usage (day date not null, key text not null, count int not null, primary key (day, key));
`;

type Row = Record<string, unknown>;
export type Query = (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }>;
export interface Db { query: Query; tx<T>(fn: (q: Query) => Promise<T>): Promise<T> }

export class PgStore implements Store {
  constructor(private db: Db) {}

  async create(c: Conversation) { await this.save(c, []); }

  async save(c: Conversation, events: ModelEvent[]) {
    c.costUsd += events.reduce((s, e) => s + e.costUsd, 0);
    c.updatedAt = new Date().toISOString();
    const { messages, ...state } = c;
    await this.db.tx(async (q) => {
      await q(
        `insert into conversations (id, mode, account_id, role, language, stage, score, cost_usd, campaign_id, state, created_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         on conflict (id) do update set stage=excluded.stage, score=excluded.score, cost_usd=excluded.cost_usd, state=excluded.state, updated_at=now()`,
        [c.id, c.mode, c.accountId, c.role, c.language, c.stage, totalScore(c.scorecard), c.costUsd, c.campaignId, JSON.stringify(state), c.createdAt]);
      for (const [seq, m] of messages.entries()) {
        const { id, from, text, day, at, ...meta } = m;
        await q(`insert into messages (id, conversation_id, seq, sender, body, day, meta, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict do nothing`,
          [id, c.id, seq, from, text, day, JSON.stringify(meta), at]);
      }
      await q(`insert into scorecards (conversation_id, after_message, fields, total) values ($1,$2,$3,$4)
               on conflict (conversation_id, after_message) do update set fields=excluded.fields, total=excluded.total`,
        [c.id, messages.length, JSON.stringify(c.scorecard), totalScore(c.scorecard)]);
      for (const e of events)
        await q(`insert into events (conversation_id, job, model, ok, ms, input_tokens, cached_tokens, output_tokens, cost_usd, error) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [c.id, e.job, e.model, e.ok, e.ms, e.inputTokens, e.cachedTokens, e.outputTokens, e.costUsd, e.error ?? null]);
    });
  }

  private async load(where: string, params: unknown[]): Promise<Conversation[]> {
    const { rows } = await this.db.query(`select id, state from conversations ${where}`, params);
    if (!rows.length) return [];
    const { rows: msgs } = await this.db.query(
      `select conversation_id, id, sender, body, day, meta, created_at from messages where conversation_id = any($1::uuid[]) order by seq`, [rows.map((r) => r.id)]);
    return rows.map((r) => ({
      ...laterFields(),
      ...(r.state as Omit<Conversation, "messages">),
      messages: msgs.filter((m) => m.conversation_id === r.id).map((m) => ({
        id: m.id, from: m.sender, text: m.body, day: m.day, at: new Date(m.created_at as string).toISOString(), ...(m.meta as object),
      }) as Message),
    }));
  }

  async get(id: string) { return (await this.load("where id = $1", [id]))[0] ?? null; }
  async campaign(id: string) { return this.load("where campaign_id = $1 order by created_at, id", [id]); }
  async recentCampaigns(limit: number) {
    return this.load(`where campaign_id in (select campaign_id from conversations where campaign_id is not null group by campaign_id order by min(created_at) desc limit $1) order by created_at desc, id`, [limit]);
  }
  async inbox(id: string) { return this.load("where mode = 'outreach' and state->>'inboxId' = $1 order by created_at, id", [id]); }
  async lock(id: string, seconds: number) {
    const { rows } = await this.db.query(
      `update conversations set locked_until = now() + make_interval(secs => $2) where id = $1 and (locked_until is null or locked_until < now()) returning id`, [id, seconds]);
    return rows.length > 0;
  }
  async unlock(id: string) { await this.db.query(`update conversations set locked_until = null where id = $1`, [id]); }
  async take(key: string, amount: number, limit: number) {
    if (amount > limit) return false;
    const { rows } = await this.db.query(
      `insert into daily_usage (day, key, count) values ((now() at time zone 'utc')::date, $1, $2)
       on conflict (day, key) do update set count = daily_usage.count + $2 where daily_usage.count + $2 <= $3 returning count`, [key, amount, limit]);
    return rows.length > 0;
  }
  async saveLeadRun(r: LeadRun) {
    await this.db.query(`insert into lead_runs (id, status, cost_usd, data, created_at) values ($1,$2,$3,$4,$5)
      on conflict (id) do update set status=excluded.status, cost_usd=excluded.cost_usd, data=excluded.data`, [r.id, r.status, r.costUsd, JSON.stringify(r), r.startedAt]);
  }
  async lastLeadRun() {
    const { rows } = await this.db.query(`select data from lead_runs where status = 'done' order by created_at desc limit 1`);
    return (rows[0]?.data as LeadRun | undefined) ?? null;
  }
  async spentTodayUsd() {
    const { rows } = await this.db.query(`select coalesce(sum(cost_usd), 0)::float8 as usd from events where created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'`);
    return Number(rows[0].usd);
  }
}

/** For local work without a database. Data disappears when the process stops. */
export class MemoryStore implements Store {
  private rows = new Map<string, Conversation>();
  private locks = new Map<string, number>();
  private counts = new Map<string, number>();
  private spent = new Map<string, number>();
  private today = () => new Date().toISOString().slice(0, 10);

  async create(c: Conversation) { await this.save(c, []); }
  async save(c: Conversation, events: ModelEvent[]) {
    const cost = events.reduce((s, e) => s + e.costUsd, 0);
    c.costUsd += cost;
    c.updatedAt = new Date().toISOString();
    this.spent.set(this.today(), (this.spent.get(this.today()) ?? 0) + cost);
    this.rows.set(c.id, structuredClone(c));
  }
  async get(id: string) { const c = this.rows.get(id); return c ? structuredClone(c) : null; }
  async lock(id: string, seconds: number) {
    if ((this.locks.get(id) ?? 0) > Date.now()) return false;
    this.locks.set(id, Date.now() + seconds * 1000);
    return true;
  }
  async unlock(id: string) { this.locks.delete(id); }
  async take(key: string, amount: number, limit: number) {
    const k = `${this.today()} ${key}`, next = (this.counts.get(k) ?? 0) + amount;
    if (next > limit) return false;
    this.counts.set(k, next);
    return true;
  }
  private runs = new Map<string, LeadRun>();
  async saveLeadRun(r: LeadRun) { this.runs.set(r.id, structuredClone(r)); }
  async lastLeadRun() { return structuredClone([...this.runs.values()].filter((r) => r.status === "done").sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null); }
  async spentTodayUsd() { return this.spent.get(this.today()) ?? 0; }
  async campaign(id: string) { return [...this.rows.values()].filter((c) => c.campaignId === id).map((c) => structuredClone(c)); }
  async inbox(id: string) { return [...this.rows.values()].filter((c) => c.mode === "outreach" && c.inboxId === id).map((c) => structuredClone(c)); }
  async recentCampaigns(limit: number) {
    const all = [...this.rows.values()].filter((c) => c.campaignId).reverse();
    const ids = [...new Set(all.map((c) => c.campaignId))].slice(0, limit);
    return all.filter((c) => ids.includes(c.campaignId)).map((c) => structuredClone(c));
  }
}

export function pgDb(url: string): Db & { end(): Promise<void> } {
  const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
  return {
    query: (sql, params) => pool.query(sql, params as unknown[]),
    end: () => pool.end(),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn((sql, params) => client.query(sql, params as unknown[]));
        await client.query("commit");
        return out;
      } catch (e) {
        await client.query("rollback").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

const g = globalThis as typeof globalThis & { __store?: Store };
export function store(): Store {
  if (g.__store) return g.__store;
  const url = process.env.DATABASE_URL;
  if (!url && process.env.VERCEL) throw new Error("DATABASE_URL is not set");
  return (g.__store = url ? new PgStore(pgDb(url)) : new MemoryStore());
}

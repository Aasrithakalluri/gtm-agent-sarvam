import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { mockModel } from "./mock";

/** The only file that talks to a model provider. */
export type Job = "plan" | "write" | "write_indic" | "classify" | "check" | "prospect" | "discover" | "research" | "extract" | "rank" | "verify";

const JOBS: Record<Exclude<Job, "write_indic" | "discover" | "research">, { model: string; effort: "low" | "medium"; maxTokens: number; timeoutMs: number }> = {
  plan: { model: "claude-opus-5-6", effort: "medium", maxTokens: 6000, timeoutMs: 45_000 },
  write: { model: "claude-sonnet-5-6", effort: "low", maxTokens: 6000, timeoutMs: 40_000 },
  classify: { model: "claude-haiku-5-5", effort: "low", maxTokens: 4000, timeoutMs: 20_000 },
  check: { model: "claude-haiku-5-5", effort: "medium", maxTokens: 6000, timeoutMs: 25_000 },
  prospect: { model: "claude-haiku-5-5", effort: "low", maxTokens: 4000, timeoutMs: 20_000 },
  extract: { model: "claude-sonnet-5-6", effort: "low", maxTokens: 12_000, timeoutMs: 120_000 },
  rank: { model: "claude-haiku-5-5", effort: "medium", maxTokens: 6000, timeoutMs: 40_000 },
  verify: { model: "claude-haiku-5-5", effort: "medium", maxTokens: 10_000, timeoutMs: 60_000 },
};
const SARVAM_MODEL = "sarvam-105b";
const SARVAM_TIMEOUT_MS = 15_000;

/** USD per million tokens, checked 30 December 2026. */
const PRICES: Record<string, { in: number; out: number; read: number; write: number }> = {
  "claude-opus-5-6": { in: 4, out: 20, read: 0.2, write: 5 },
  "claude-sonnet-5-6": { in: 2, out: 10, read: 0.1, write: 2.5 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, read: 0.01, write: 0.125 },
};
/** Sarvam bills in rupees. These are introductory rates listed to the end of 2026, so recheck them in January. */
const SARVAM_INR = { in: 10, cached: 0.25, out: 25 };
const inrPerUsd = () => Number(process.env.INR_PER_USD) || 90;

export interface ModelEvent {
  job: Job; model: string; ok: boolean; ms: number; costUsd: number;
  inputTokens: number; cachedTokens: number; outputTokens: number; error?: string;
}
export type Step = "reading" | "planning" | "writing" | "translating" | "checking" | "rewriting";
const STEP: Partial<Record<Job, Step>> = { classify: "reading", plan: "planning", write: "writing", write_indic: "translating", check: "checking" };
/** Collects every call made in one turn, including failed ones, and says which step the turn has reached. */
export class Meter {
  events: ModelEvent[] = [];
  private seen = new Set<Job>();
  constructor(private onStep?: (s: Step) => void) {}
  begin(job: Job) {
    const step = STEP[job];
    if (step) this.onStep?.(this.seen.has(job) && step !== "checking" ? "rewriting" : step);
    this.seen.add(job);
  }
  get costUsd() { return this.events.reduce((s, e) => s + e.costUsd, 0); }
}

export interface Request<T extends z.ZodType> { job: Job; system: string; user: string; schema: T; meter: Meter; fake?: unknown }
export interface Result<T> { data: T; model: string }

export class ModelUnavailable extends Error {}

type Fake = (job: Job, req: { system: string; user: string; fake?: unknown }) => unknown;
let testFake: Fake | null = null;
export const setFakeModel = (f: Fake | null) => { testFake = f; };

export const isMock = () => process.env.LLM_MODE === "mock" && !process.env.VERCEL;

let client: Anthropic | null = null;
function anthropic() {
  client ??= new Anthropic({ maxRetries: 1 });
  return client;
}

export async function callModel<T extends z.ZodType>(req: Request<T>): Promise<Result<z.infer<T>>> {
  req.meter.begin(req.job);
  const fake = testFake ?? (isMock() ? mockModel : null);
  if (fake) return { data: req.schema.parse(fake(req.job, req)), model: "offline-mock" };

  if (req.job === "write_indic") {
    try {
      return await callSarvam(req);
    } catch {
      return callClaude("write", req); // The event log keeps the failed Sarvam call and why it failed.
    }
  }
  return callClaude(req.job as keyof typeof JOBS, req);
}

async function callClaude<T extends z.ZodType>(job: keyof typeof JOBS, req: Request<T>): Promise<Result<z.infer<T>>> {
  const cfg = JOBS[job];
  let lastError: unknown;
  // One retry covers a malformed structured reply. The SDK already retries network and rate errors.
  for (let attempt = 0; attempt < 2; attempt++) {
    const started = Date.now();
    const event: ModelEvent = { job: req.job, model: cfg.model, ok: false, ms: 0, costUsd: 0, inputTokens: 0, cachedTokens: 0, outputTokens: 0 };
    req.meter.events.push(event);
    try {
      const res = await anthropic().beta.messages.create({
        model: cfg.model,
        max_tokens: cfg.maxTokens,
        system: [{ type: "text", text: req.system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: req.user }],
        output_config: { effort: cfg.effort, format: betaZodOutputFormat(req.schema) },
        // Opus and Sonnet can retry a safety refusal on another model. Haiku has no such fallback.
        ...(cfg.model.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      }, { timeout: cfg.timeoutMs });
      const u = res.usage;
      const p = PRICES[res.model] ?? PRICES[cfg.model];
      const read = u.cache_read_input_tokens ?? 0, write = u.cache_creation_input_tokens ?? 0;
      Object.assign(event, {
        model: res.model, inputTokens: u.input_tokens + write, cachedTokens: read, outputTokens: u.output_tokens,
        costUsd: (u.input_tokens * p.in + write * p.write + read * p.read + u.output_tokens * p.out) / 1e6,
      });
      if (res.stop_reason !== "end_turn") throw new Error(`stopped with ${res.stop_reason}`);
      const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      const data = req.schema.parse(JSON.parse(text));
      event.ok = true;
      return { data, model: res.model };
    } catch (e) {
      lastError = e;
      event.error = describe(e);
      if (e instanceof Anthropic.APIError) break;
    } finally {
      event.ms = Date.now() - started;
    }
  }
  throw new ModelUnavailable(`${job}: ${describe(lastError)}`);
}

export interface WebCitation { id: string; url: string; title: string; cited_text: string }
/** What a search run returned. `notes` carries a [c1] marker after each cited passage, and only the API fills in the citations. */
export interface WebResult { notes: string; citations: WebCitation[]; sources: { url: string; title: string }[]; searches: number; fetches: number; errors: string[] }

const WEB_MODEL = "claude-sonnet-5-6";
const USD_PER_SEARCH = 0.01;
/** Web research. The model gets search and, if asked, fetch. It has no other tool, so a hostile page has nothing to trigger. */
export async function searchWeb(o: { job: "discover" | "research"; system: string; user: string; searches: number; fetches: number; meter: Meter }): Promise<WebResult> {
  const content: Anthropic.Beta.BetaContentBlock[] = [];
  // Called directly, so that max_uses holds for the whole turn and every quoted passage comes back from the API.
  const tools: Anthropic.Beta.BetaToolUnion[] = [
    { type: "web_search_20260318", name: "web_search", max_uses: o.searches, allowed_callers: ["direct"], user_location: { type: "approximate", country: "IN" } },
    ...(o.fetches ? [{ type: "web_fetch_20260318" as const, name: "web_fetch" as const, max_uses: o.fetches, allowed_callers: ["direct" as const], max_content_tokens: 20_000, citations: { enabled: true } }] : []),
  ];
  for (let part = 0; part < 6; part++) {
    const started = Date.now();
    const event: ModelEvent = { job: o.job, model: WEB_MODEL, ok: false, ms: 0, costUsd: 0, inputTokens: 0, cachedTokens: 0, outputTokens: 0 };
    o.meter.events.push(event);
    try {
      const res = await anthropic().beta.messages.create({
        model: WEB_MODEL, max_tokens: 16_000, system: o.system, tools, output_config: { effort: "medium" },
        betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
        // A paused turn carries on when its own message is sent back unchanged.
        messages: [{ role: "user", content: o.user }, ...(content.length ? [{ role: "assistant" as const, content: content as Anthropic.Beta.BetaContentBlockParam[] }] : [])],
      }, { timeout: 280_000 });
      const u = res.usage, p = PRICES[res.model] ?? PRICES[WEB_MODEL];
      const read = u.cache_read_input_tokens ?? 0, write = u.cache_creation_input_tokens ?? 0;
      Object.assign(event, {
        model: res.model, inputTokens: u.input_tokens + write, cachedTokens: read, outputTokens: u.output_tokens,
        costUsd: (u.input_tokens * p.in + write * p.write + read * p.read + u.output_tokens * p.out) / 1e6 + (u.server_tool_use?.web_search_requests ?? 0) * USD_PER_SEARCH,
      });
      content.push(...res.content);
      if (res.stop_reason !== "pause_turn" && res.stop_reason !== "end_turn") throw new Error(`stopped with ${res.stop_reason}`);
      event.ok = true;
      if (res.stop_reason === "end_turn") return readWeb(content);
    } catch (e) {
      event.error = describe(e);
      throw new ModelUnavailable(`${o.job}: ${describe(e)}`);
    } finally {
      event.ms = Date.now() - started;
    }
  }
  throw new ModelUnavailable(`${o.job}: paused too many times`);
}

/** Pulls the sources and the quoted passages out of a finished run. */
export function readWeb(content: Anthropic.Beta.BetaContentBlock[]): WebResult {
  const out: WebResult = { notes: "", citations: [], sources: [], searches: 0, fetches: 0, errors: [] };
  const documents: { url: string; title: string }[] = [];
  for (const b of content) {
    if (b.type === "web_search_tool_result") {
      if (!Array.isArray(b.content)) { out.errors.push(`search: ${b.content.error_code}`); continue; }
      out.searches++;
      out.sources.push(...b.content.map(({ url, title }) => ({ url, title })));
    } else if (b.type === "web_fetch_tool_result") {
      if (b.content.type !== "web_fetch_result") { out.errors.push(`fetch: ${b.content.error_code}`); continue; }
      out.fetches++;
      const page = { url: b.content.url, title: b.content.content.title ?? "" };
      documents.push(page); out.sources.push(page);
    } else if (b.type === "text") {
      out.notes += b.text;
      for (const c of b.citations ?? []) {
        // Search citations carry their URL. Citations from an opened page carry its position instead.
        const from = c.type === "web_search_result_location" ? { url: c.url, title: c.title ?? "" } : "document_index" in c ? documents[c.document_index] : undefined;
        if (!from) continue;
        const id = `c${out.citations.length + 1}`;
        out.citations.push({ id, ...from, cited_text: c.cited_text });
        out.notes += ` [${id}]`;
      }
    }
  }
  out.sources = [...new Map(out.sources.map((s) => [s.url, s])).values()];
  return out;
}

async function callSarvam<T extends z.ZodType>(req: Request<T>): Promise<Result<z.infer<T>>> {
  const started = Date.now();
  const event: ModelEvent = { job: req.job, model: SARVAM_MODEL, ok: false, ms: 0, costUsd: 0, inputTokens: 0, cachedTokens: 0, outputTokens: 0 };
  req.meter.events.push(event);
  try {
    const key = process.env.SARVAM_API_KEY;
    if (!key) throw new Error("SARVAM_API_KEY is not set");
    const schema = z.toJSONSchema(req.schema);
    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
      method: "POST",
      headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(SARVAM_TIMEOUT_MS),
      body: JSON.stringify({
        model: SARVAM_MODEL,
        messages: [
          { role: "system", content: `${req.system}\n\nReply with one JSON object that matches this schema, and nothing else:\n${JSON.stringify(schema)}` },
          { role: "user", content: req.user },
        ],
        // A strict schema turns reasoning off whatever level is asked for. Asking for a level still seems to raise the
        // temperature, and sentences came back in English or with the wrong year, so ask for neither.
        reasoning_effort: null,
        temperature: 0.2,
        max_tokens: 3000,
        response_format: { type: "json_schema", json_schema: { name: "reply", schema, strict: true } },
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const body = await res.json() as {
      choices: { finish_reason: string; message: { content: string | null } }[];
      usage: { prompt_tokens: number; completion_tokens: number; prompt_tokens_details?: { cached_tokens?: number } | null };
    };
    const cached = body.usage.prompt_tokens_details?.cached_tokens ?? 0;
    const fresh = body.usage.prompt_tokens - cached;
    Object.assign(event, {
      inputTokens: fresh, cachedTokens: cached, outputTokens: body.usage.completion_tokens,
      costUsd: (fresh * SARVAM_INR.in + cached * SARVAM_INR.cached + body.usage.completion_tokens * SARVAM_INR.out) / 1e6 / inrPerUsd(),
    });
    const text = (body.choices[0]?.message.content ?? "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
    const data = req.schema.parse(JSON.parse(text));
    event.ok = true;
    return { data, model: SARVAM_MODEL };
  } catch (e) {
    event.error = describe(e);
    throw e;
  } finally {
    event.ms = Date.now() - started;
  }
}

function describe(e: unknown): string {
  if (e instanceof Anthropic.APIError) return `API ${e.status ?? "connection"} ${e.message.slice(0, 200)}`;
  if (e instanceof z.ZodError) return "reply did not match the schema";
  return e instanceof Error ? e.message.slice(0, 200) : "unknown error";
}

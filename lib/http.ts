import { z } from "zod";
import { Closed } from "./agent";
import { ModelUnavailable, type Step } from "./llm";
import { UserError } from "./service";
import type { Conversation } from "./types";

/** Vercel sets these headers itself, so a visitor cannot forge them there. */
export const clientIp = (req: Request) =>
  req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";

export const isUuid = (s: string) => z.uuid().safeParse(s).success;

/** Holds the ID of this visitor's own Outreach inbox. Scripts on the page cannot read it. */
export const INBOX_COOKIE = "outreach_inbox";
export const inboxCookie = (id: string) => `${INBOX_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86_400}${process.env.VERCEL ? "; Secure" : ""}`;
export function inboxOf(req: Request): string | null {
  const id = req.headers.get("cookie")?.split(/;\s*/).find((p) => p.startsWith(`${INBOX_COOKIE}=`))?.slice(INBOX_COOKIE.length + 1);
  return id && isUuid(id) ? id : null;
}
/** An Outreach email opens only for the visitor whose inbox it is in. Every other conversation opens by its link, as before. */
export const mayOpen = (c: Conversation, inboxId: string | null | undefined) => c.mode !== "outreach" || (!!inboxId && c.campaignId === inboxId);

const NDJSON = "application/x-ndjson";
/**
 * Like handle, but for work that takes a while. A caller that accepts it gets one JSON line for each step as it
 * starts, then a line with the status and the result. Everyone else gets one ordinary JSON reply.
 */
export function handleSteps(req: Request, fn: (onStep: (s: Step) => void) => Promise<unknown>): Promise<Response> | Response {
  if (!req.headers.get("accept")?.includes(NDJSON)) return handle(() => fn(() => {}));
  const text = new TextEncoder();
  return new Response(new ReadableStream({
    async start(out) {
      // If the visitor leaves, the turn still finishes and is saved.
      const line = (o: unknown) => { try { out.enqueue(text.encode(`${JSON.stringify(o)}\n`)); } catch { /* nobody is listening */ } };
      const res = await handle(() => fn((step) => line({ step })));
      line({ status: res.status, body: await res.json() });
      try { out.close(); } catch { /* already closed */ }
    },
  }), { headers: { "Content-Type": NDJSON, "Cache-Control": "no-store, no-transform" } });
}

export async function handle(fn: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await fn(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof Closed) return Response.json({ error: e.message }, { status: 409 });
    if (e instanceof z.ZodError || e instanceof SyntaxError) return Response.json({ error: "That request was not valid." }, { status: 400 });
    console.error(e);
    if (e instanceof ModelUnavailable) return Response.json({ error: "The agent could not read that reply just now. Your message was not sent, so please try again." }, { status: 503 });
    return Response.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
}

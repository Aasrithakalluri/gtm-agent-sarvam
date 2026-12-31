import { z } from "zod";
import { clientIp, handleSteps, inboxOf, isUuid, mayOpen } from "@/lib/http";
import { reply, silence, startReferral, UserError, writeFirst } from "@/lib/service";
import { store } from "@/lib/store";
import { LANGUAGES } from "@/lib/types";
import { toView } from "@/lib/view";

export const maxDuration = 200;
const Silence = z.object({ replyIn: z.enum(LANGUAGES).nullable().optional(), onlyUnanswered: z.boolean().optional() });
const Reply = Silence.extend({ text: z.string().trim().min(1) });

export const POST = (req: Request, { params }: { params: Promise<{ id: string; action: string }> }) => handleSteps(req, async (onStep) => {
  const { id, action } = await params;
  const c = isUuid(id) ? await store().get(id) : null;
  if (!c || !mayOpen(c, inboxOf(req))) throw new UserError("That conversation does not exist.", 404);
  // Autopilot threads are read-only for visitors.
  if (c.mode === "autopilot") throw new UserError("Autopilot conversations cannot be changed.", 403);
  if (c.mode === "outreach") {
    if (action === "open") return toView(await writeFirst(id, onStep));
    if (!c.messages.length) throw new UserError("The first email has not been sent yet.", 409);
  }
  if (action === "reply") {
    const { text, replyIn } = Reply.parse(await req.json());
    if (text.length > 1500) throw new UserError("Please keep replies under 1,500 characters.");
    return toView(await reply(id, text, onStep, replyIn));
  }
  if (action === "silence") {
    const { replyIn, onlyUnanswered } = Silence.parse(await req.json().catch(() => ({})));
    return toView(await silence(id, onStep, replyIn, onlyUnanswered));
  }
  if (action === "referral") return toView(await startReferral(clientIp(req), id, onStep));
  throw new UserError("Unknown action.", 404);
});

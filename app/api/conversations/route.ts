import { z } from "zod";
import { activeAccounts, getAccount } from "@/lib/data";
import { clientIp, handleSteps } from "@/lib/http";
import { start, UserError } from "@/lib/service";
import { LANGUAGES, MOODS } from "@/lib/types";
import { toView } from "@/lib/view";

export const maxDuration = 200;
const Body = z.object({ accountId: z.enum(activeAccounts.map((a) => a.id)), role: z.string(), language: z.enum(LANGUAGES), mood: z.enum(MOODS).nullable() });

export const POST = (req: Request) => handleSteps(req, async (onStep) => {
  const body = Body.parse(await req.json());
  if (!getAccount(body.accountId).roles.includes(body.role)) throw new UserError("Please pick a role from the list.");
  return toView(await start(clientIp(req), body, onStep));
});

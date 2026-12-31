import { after } from "next/server";
import { handle, isUuid } from "@/lib/http";
import { isStalled, runCampaign, UserError } from "@/lib/service";
import { store } from "@/lib/store";
import { toRow } from "@/lib/view";

export const maxDuration = 300;

export const GET = (_req: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await params;
  const rows = isUuid(id) ? (await store().campaign(id)).filter((c) => c.mode !== "outreach") : [];
  if (!rows.length) throw new UserError("That campaign does not exist.", 404);
  // If the server stopped part-way, carry on from the last saved message. Locks prevent a double run.
  if (isStalled(rows)) after(() => runCampaign(id));
  return rows.map(toRow);
});

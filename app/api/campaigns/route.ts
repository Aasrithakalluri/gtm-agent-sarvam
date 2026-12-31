import { after } from "next/server";
import { clientIp, handle } from "@/lib/http";
import { createCampaign, runCampaign } from "@/lib/service";
import { store } from "@/lib/store";
import { toRow } from "@/lib/view";

export const maxDuration = 300;

export const GET = () => handle(async () => (await store().recentCampaigns(5)).map(toRow));

/** Returns straight away. The run carries on in the background on the server. */
export const POST = (req: Request) => handle(async () => {
  const id = await createCampaign(clientIp(req));
  after(() => runCampaign(id));
  return { id };
});

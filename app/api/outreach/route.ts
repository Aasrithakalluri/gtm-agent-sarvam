import { clientIp, handle, inboxCookie, inboxOf } from "@/lib/http";
import { toInboxRow } from "@/lib/outreach";
import { createOutreach, inbox } from "@/lib/service";

/** This visitor's inbox. Empty if they have not started one. */
export const GET = (req: Request) => handle(async () => {
  const id = inboxOf(req);
  return id ? (await inbox(id)).map(toInboxRow) : [];
});

/** Creates the three conversations and makes them this visitor's inbox. Nothing is written until the page asks for each one. */
export async function POST(req: Request) {
  let id = "";
  const res = await handle(async () => (await inbox(id = await createOutreach(clientIp(req)))).map(toInboxRow));
  if (res.ok) res.headers.set("Set-Cookie", inboxCookie(id));
  return res;
}

import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Play } from "@/components/Play";
import { INBOX_COOKIE, isUuid, mayOpen } from "@/lib/http";
import { store } from "@/lib/store";
import { toView } from "@/lib/view";

export const metadata = { title: "Email: Cowork outreach agent (demo)" };
/** One email from the visitor's Outreach inbox, in the same conversation view as Play the prospect. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = isUuid(id) ? await store().get(id) : null;
  if (!c || c.mode !== "outreach" || !c.messages.length || !mayOpen(c, (await cookies()).get(INBOX_COOKIE)?.value)) notFound();
  return <Play accounts={[{ id: c.accountId, name: c.accountId, roles: [c.role] }]} initial={toView(c)} />;
}

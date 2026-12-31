import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Outreach } from "@/components/Outreach";
import { INBOX_COOKIE, isUuid } from "@/lib/http";
import { isMock } from "@/lib/llm";
import { toInboxRow, type InboxRow } from "@/lib/outreach";
import { inbox } from "@/lib/service";

export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string | string[] }> }) {
  // Play the prospect used to live here, so its old conversation links still have to open.
  const { c } = await searchParams;
  if (typeof c === "string") redirect(`/play?c=${encodeURIComponent(c)}`);
  const id = (await cookies()).get(INBOX_COOKIE)?.value;
  let rows: InboxRow[] = [], failed = false;
  if (id && isUuid(id)) try { rows = (await inbox(id)).map(toInboxRow); } catch (e) { console.error(e); failed = true; }
  return <Outreach initial={rows} failed={failed} offline={isMock()} />;
}

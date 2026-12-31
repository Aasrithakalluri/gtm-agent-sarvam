import Link from "next/link";
import { notFound } from "next/navigation";
import { Transcript } from "@/components/Transcript";
import { featured } from "@/lib/featured";
import { isUuid } from "@/lib/http";
import { store } from "@/lib/store";
import { toView } from "@/lib/view";

export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = featured.find((f) => f.slug === id)?.conversation ?? (isUuid(id) ? await store().get(id) : null);
  if (!c || c.mode !== "autopilot") notFound();
  const view = toView(c);
  return (
    <>
      <p className="back"><Link href="/autopilot">Back to all campaigns</Link></p>
      {view.offline && <p className="offline">Offline mode. Both sides use keyword matching and fixed wording, with no AI model running.</p>}
      <Transcript view={view} />
    </>
  );
}

import Link from "next/link";
import { Campaigns } from "@/components/Campaigns";
import { getAccount } from "@/lib/data";
import { featured } from "@/lib/featured";
export const metadata = { title: "Autopilot: Cowork outreach agent (demo)" };
export default function Page() {
  return (
    <>
      <h1>The agent, with nobody typing</h1>
      <p className="lede">One button starts a conversation with a simulated prospect at each of three companies. A separate AI plays each prospect, and the agent does not know their mood or situation.</p>
      <p className="lede"><b>Simulated prospects. These outcomes are not a forecast.</b></p>
      {featured.length > 0 && (
        <section style={{ marginTop: "56px" }}>
          <h2>Two runs worth reading</h2>
          <ul className="featured">{featured.map(({ slug, conversation: c }) => (
            <li key={slug}><Link className="sv-card sv-card--compact" href={`/t/${slug}`}>
              <h3>{slug === "booked" ? "One that booked" : "One that did not"}</h3><p>{getAccount(c.accountId).name}, {c.role}, {c.mood}. {c.messages.length} messages.</p>
            </Link></li>))}</ul>
        </section>
      )}
      <Campaigns />
    </>
  );
}

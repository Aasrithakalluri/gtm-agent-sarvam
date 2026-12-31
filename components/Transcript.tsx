import type { View } from "@/lib/view";
import { Booked, Mail, Thinking } from "./Thread";

/** A finished or running conversation, read only. */
export function Transcript({ view }: { view: View }) {
  return (
    <div className="desk">
      <div className="sheet talk">
        <div className="head"><div><h1>{view.accountName}</h1><p className="note">{view.role} (simulated), mood: {view.mood}. Both sides were written by AI.</p></div></div>
        <div className="thread sv-wash">{view.messages.map((m) => <Mail key={m.id} m={m} view={view} />)}</div>
        <Booked view={view} />
        {view.closed && view.stage !== "BOOKED" && <section className="ended"><p><b>{view.lastReason}</b></p></section>}
      </div>
      <Thinking view={view} />
    </div>
  );
}

"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { CampaignRow } from "@/lib/view";
import { STAGE_LABEL } from "./Thread";

function Totals({ rows }: { rows: CampaignRow[] }) {
  const n = (f: (r: CampaignRow) => boolean) => rows.filter(f).length;
  const items: [string, number][] = [
    ["Contacted", n((r) => r.messages > 0)], ["Replied", n((r) => r.replied)], ["Booked", n((r) => r.stage === "BOOKED")],
    ["Referred", n((r) => r.stage === "REFERRED")], ["Stopped", n((r) => ["NURTURE", "OPTED_OUT", "NO_RESPONSE"].includes(r.stage))],
  ];
  return <dl className="totals">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export function Campaigns() {
  const [rows, setRows] = useState<CampaignRow[] | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/campaigns", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) return setError(data?.error ?? "We could not load the campaigns. Refresh the page to try again.");
    setRows(data);
    setActive((data as CampaignRow[]).find((r) => !r.closed)?.campaignId ?? null);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!active) return;
    // Asking for the campaign by ID also restarts it if the server stopped part-way.
    const t = setInterval(() => { fetch(`/api/campaigns/${active}`, { cache: "no-store" }).catch(() => {}); load(); }, 3000);
    return () => clearInterval(t);
  }, [active, load]);

  async function run() {
    setStarting(true); setError(null);
    const res = await fetch("/api/campaigns", { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) setError(data?.error ?? "The campaign did not start. Please try again.");
    await load();
    setStarting(false);
  }
  const campaigns = [...new Set(rows?.map((r) => r.campaignId) ?? [])];

  return (
    <>
      <div className="row" style={{ marginTop: "1.25rem" }}>
        <button className="btn main" onClick={run} disabled={starting || !!active}>{active ? "Campaign running" : "Run campaign"}</button>
        <span className="note">Each run counts as three of your 20 conversations a day.</span>
      </div>
      {error && <p className="error" role="alert" style={{ marginTop: "1rem" }}>{error}</p>}
      {rows?.length === 0 && <p className="note" style={{ marginTop: "1.5rem" }}>No campaigns yet. Run one and the agent will write to all three companies by itself.</p>}
      {campaigns.map((id) => {
        const list = rows!.filter((r) => r.campaignId === id);
        return (
          <section key={id} style={{ marginTop: "2rem" }}>
            <h2>{new Date(list[0].createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</h2>
            <Totals rows={list} />
            <div className="scroll sheet"><table className="list">
              <thead><tr><th>Account</th><th>Simulated prospect</th><th>Stage</th><th>Score</th><th>Outcome</th><th>Transcript</th></tr></thead>
              <tbody>{list.map((r) => (
                <tr key={r.id}>
                  <td data-label="Account">{r.account}</td>
                  <td data-label="Prospect">{r.role}<small>{r.referredFrom ? `Referred by the ${r.referredFrom}` : `Mood: ${r.mood}`}</small></td>
                  <td data-label="Stage" className={`stage ${r.stage === "BOOKED" ? "win" : ["OPTED_OUT", "NO_RESPONSE"].includes(r.stage) ? "bad" : ""}`}>{STAGE_LABEL[r.stage]}</td>
                  <td data-label="Score" className="num">{r.score} of 12</td>
                  <td data-label="Outcome">{r.closed ? "Finished" : r.error ? "Paused" : "In progress"}, day {r.day}<small>{r.error ?? r.reason}</small></td>
                  <td data-label="Transcript">{r.messages ? <Link href={`/t/${r.id}`}>{r.messages} messages</Link> : "Not started"}</td>
                </tr>))}</tbody>
            </table></div>
          </section>
        );
      })}
    </>
  );
}

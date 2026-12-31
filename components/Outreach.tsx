"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Step } from "@/lib/llm";
import type { InboxRow, InboxStatus } from "@/lib/outreach";
import { inboxCounts } from "@/lib/outreachCounts";
import { api, ApiError } from "./api";

const STEPS = ["Choosing the angle", "Writing", "Checking facts", "Sent (simulated)"];
/** Where each step reported by the server sits in that list. A rewrite goes back to Writing. */
const AT: Record<Step, number> = { reading: 0, planning: 0, writing: 1, rewriting: 1, translating: 1, checking: 2 };
const BADGE: Record<InboxStatus, string> = {
  "Waiting for reply": "sv-badge--indigo", "Followed up": "sv-badge--yellow", Replied: "sv-badge--indigo", "Meeting booked": "sv-badge--green", Stopped: "sv-badge--red",
};
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

interface Work { step?: Step; error?: string }

function Progress({ sent, work }: { sent: boolean; work?: Work }) {
  if (work?.error && !sent) return null;
  const now = sent ? STEPS.length : work?.step ? AT[work.step] : -1;
  return (
    <ol className="steps" role="status">
      {STEPS.map((s, i) => <li key={s} className={i < now ? "done" : i === now ? "now" : "todo"} aria-current={i === now ? "step" : undefined}>{s}{i === now && <span className="sv-typing" aria-hidden="true"><i /><i /><i /></span>}</li>)}
    </ol>
  );
}

export function Outreach({ initial, failed, offline }: { initial: InboxRow[]; failed: boolean; offline: boolean }) {
  const [rows, setRows] = useState(initial);
  const [work, setWork] = useState<Record<string, Work>>({});
  const [starting, setStarting] = useState(false);
  const [skipping, setSkipping] = useState<string | null>(null);
  const [error, setError] = useState<{ text: string; id?: string } | null>(failed ? { text: "We could not load your inbox. Refresh the page to try again." } : null);
  const running = useRef(new Set<string>());
  const asked = useRef(0);

  const load = useCallback(async () => {
    const n = ++asked.current;
    const next = await api<InboxRow[]>("/api/outreach");
    if (n === asked.current) setRows(next); // An older answer must not overwrite a newer one.
    return next;
  }, []);

  /** Asks for one first email. Each company runs by itself, so one failure leaves the others alone. */
  const write = useCallback(async (id: string) => {
    if (running.current.has(id)) return;
    running.current.add(id);
    setWork((w) => ({ ...w, [id]: {} }));
    try {
      for (;;) {
        try {
          await api(`/api/conversations/${id}/open`, {}, (step) => setWork((w) => ({ ...w, [id]: { step } })));
          break;
        } catch (e) {
          // After a refresh the first request may still be writing this email. Wait for it.
          if (!(e instanceof ApiError) || e.status !== 409) throw e;
          await wait(3000);
        }
      }
      await load();
    } catch (e) {
      setWork((w) => ({ ...w, [id]: { error: (e as Error).message } }));
    } finally { running.current.delete(id); }
  }, [load]);

  // Coming back from an email, or a refresh: show the inbox as it is now, and finish any email not yet written.
  useEffect(() => {
    if (!initial.length) return;
    load().then((now) => { for (const r of now) if (!r.sent) write(r.id); }).catch((e) => setError({ text: e.message }));
  }, [initial, load, write]);

  async function start() {
    setStarting(true); setError(null);
    try {
      const made = await api<InboxRow[]>("/api/outreach", {});
      asked.current++;
      setRows(made); setWork({});
      scrollTo(0, 0);
      for (const r of made) write(r.id);
    } catch (e) { setError({ text: (e as Error).message }); }
    setStarting(false);
  }
  async function skip(id: string) {
    setSkipping(id); setError(null);
    try { await api(`/api/conversations/${id}/silence`, { onlyUnanswered: true }); }
    catch (e) { setError({ text: (e as Error).message, id }); }
    await load().catch(() => {});
    setSkipping(null);
  }

  const banner = offline && <p className="offline">Offline mode. Emails use fixed wording and keyword matching, with no AI model running.</p>;
  const alert = error && !error.id && <p className="error" role="alert">{error.text}</p>;
  if (!rows.length) return (
    <section className="sv-hero outreach">
      <div className="sv-eyebrow"><span>Outreach agent for Indus Cowork</span></div>
      <h1>Can an AI agent win a meeting with you?</h1>
      <p className="lede">Press one button. The agent writes to three real companies, using public facts it can cite. Then open an email and reply as the prospect.</p>
      <div className="launch">
        <button className="sv-btn sv-btn--hero" onClick={start} disabled={starting}>{starting ? "Starting" : "Start outreach"}</button>
        <span className="note">Simulated inbox. No real emails are sent.</span>
      </div>
      {alert}
    </section>
  );

  const sent = rows.filter((r) => r.sent), writing = rows.some((r) => !r.sent && !work[r.id]?.error);
  return (
    <>
      {banner}
      <div className="head-row">
        <div><h1>{writing ? "The agent is writing" : "The agent wrote first"}</h1><p className="note">Simulated inbox. No real emails are sent.</p></div>
        <div className="again"><button className="sv-btn sv-btn--outline" onClick={start} disabled={starting || writing || !!skipping}>{starting ? "Starting" : "Start again"}</button><span className="note">Creates a new inbox. Counts as three of your 50 conversations a day.</span></div>
      </div>
      {alert}
      <ul className="targets">
        {rows.map((r) => (
          <li key={r.id} className="sv-card sv-card--compact">
            <div><h2>{r.account}</h2><p>{r.role} (simulated){r.referredFrom && `, referred by the ${r.referredFrom}`}</p></div>
            <p className="why"><b>Why:</b> {r.why}</p>
            <Progress sent={r.sent} work={work[r.id]} />
            {r.sent ? <Link className="sv-btn sv-btn--primary sv-btn--sm" href={`/inbox/${r.id}`}>{r.status === "Meeting booked" || r.status === "Stopped" ? "Open the email" : "Reply as the prospect"}</Link>
              : work[r.id]?.error && <><p className="error" role="alert">{work[r.id].error}</p><button className="sv-btn sv-btn--secondary sv-btn--sm" onClick={() => write(r.id)}>Try again</button></>}
          </li>
        ))}
      </ul>
      <section id="inbox" className="inbox" aria-labelledby="inbox-title">
        <h2 id="inbox-title">Your turn: play the prospect</h2>
        <p className="lede">This inbox stands in for the prospect&apos;s own mailbox. In real use they would reply from Gmail or Outlook and never see this page.</p>
        <dl className="totals">{Object.entries(inboxCounts(rows)).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {!sent.length && <p className="note">Each email appears here once it has passed its fact check.</p>}
        {sent.length > 0 && <ul className="mailbox sheet">
          {sent.map((r) => (
            <li key={r.id}>
              <Link href={`/inbox/${r.id}`}>
                <span className="meta"><span>From: {r.from}</span><span>To: {r.to}</span></span>
                <b>{r.subject}</b>
                <span className="line">{r.firstLine}</span>
              </Link>
              <div className="state">
                <span className="note">Day {r.day}</span><span className={`sv-badge sv-badge--sm ${BADGE[r.status]}`}>{r.status}</span>
                {r.skip && <button className="sv-btn sv-btn--secondary sv-btn--sm" disabled={!!skipping || starting} title={r.skip.followsUp ? "The agent sends its next follow-up" : "No follow-ups are left, so the agent stops"} aria-label={`Skip ${r.skip.days} days for ${r.account}`} onClick={() => skip(r.id)}>{skipping === r.id ? "Skipping ahead" : `Skip ${r.skip.days} days`}</button>}
              </div>
              {error?.id === r.id && <p className="error" role="alert">{error.text}</p>}
            </li>
          ))}
        </ul>}
      </section>
    </>
  );
}

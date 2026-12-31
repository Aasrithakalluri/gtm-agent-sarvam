"use client";
import type { ReactNode } from "react";
import { citations, type Citation } from "@/lib/citations";
import { FIELD_LABEL } from "@/lib/labels";
import type { Message, ScoreField, Stage } from "@/lib/types";
import type { View } from "@/lib/view";

export const STAGE_LABEL: Record<Stage, string> = {
  RESEARCHED: "Researched", CONTACTED: "Contacted", ENGAGED: "Engaged", QUALIFIED: "Qualified", BOOKED: "Booked",
  REFERRED: "Referred", NURTURE: "Not now", OPTED_OUT: "Opted out", NO_RESPONSE: "No response",
};
/** The badge colour for a stage. The word always goes with it. */
export const stageBadge = (s: Stage) => (s === "BOOKED" ? "sv-badge--green" : s === "OPTED_OUT" || s === "NO_RESPONSE" ? "sv-badge--red" : s === "NURTURE" ? "sv-badge--yellow" : "sv-badge--indigo");
const PATH: Stage[] = ["RESEARCHED", "CONTACTED", "ENGAGED", "QUALIFIED", "BOOKED"];
const CHECK: Record<NonNullable<Message["check"]>, string> = {
  passed: "Passed on the first draft.", rewritten: "First draft was rejected and rewritten.",
  trimmed: "Two drafts failed, so only the sentences that passed every check were sent.",
  template: "Model wording was not used, so a safe version kept in code was sent.", fixed: "This reply always uses fixed wording.",
};
const author = (a?: string) => (!a || a === "template" ? "wording kept in code" : a);

/** Rebuilds paragraphs from the stored text so each cited sentence can carry the numbers of its sources. */
function AgentText({ m, cites }: { m: Message; cites: Citation[] }) {
  let i = 0;
  return m.text.split("\n\n").map((para, p) => {
    const parts: ReactNode[] = [];
    let rest = para;
    while (m.sentences && i < m.sentences.length) {
      const s = m.sentences[i], t = s.text.trim();
      if (!rest.startsWith(t)) break;
      rest = rest.slice(t.length).trimStart();
      const own = cites.filter((c) => s.evidence_ids.includes(c.id));
      parts.push(<span key={i}><span className={own.length ? "cited" : undefined}>{t}</span>{own.map((c) => (
        <a key={c.id} className="tag" href={c.source} target="_blank" rel="noreferrer" title={`${c.name}: ${c.fact}`} aria-label={`Citation ${c.n}: ${c.name}`}>{c.n}</a>))}{" "}</span>);
      i++;
    }
    return <p key={p}>{parts}{rest}</p>;
  });
}

/** Closed until asked for. Lists every source behind the message, and which sentences rest on it. */
function Citations({ cites, lang }: { cites: Citation[]; lang: string }) {
  return (
    <details className="cites" lang="en">
      <summary><span className="show">Show citations</span><span className="hide">Hide citations</span> ({cites.length})</summary>
      <ol>
        {cites.map((c) => (
          <li key={c.id}>
            <p className="source"><span className="tag" aria-hidden="true">{c.n}</span><b>{c.name}</b></p>
            <p className="note">{c.kind}</p>
            <dl>
              <div><dt>The message says</dt>{c.usedFor.map((t, i) => <dd key={i} lang={lang}>“{t}”</dd>)}</div>
              <div><dt>The fact we hold from this source</dt><dd>{c.fact} <span className="note">(evidence {c.id})</span></dd></div>
              <div><dt>Read the source</dt><dd><a href={c.source} target="_blank" rel="noreferrer">{c.source}</a></dd></div>
            </dl>
          </li>
        ))}
      </ol>
      <p className="note">Facts are in our own words, not quoted from the source.</p>
    </details>
  );
}

export function Mail({ m, view }: { m: Message; view: View }) {
  const agent = m.from === "agent", lang = m.language ?? view.language;
  const cites = agent ? citations(m, view.evidence) : [];
  return (
    <article className={agent ? "mail sv-enter" : "mail you"} lang={agent ? lang : undefined}>
      <header lang="en"><b>{agent ? "AI agent for Sarvam's Cowork team" : `${view.role} (simulated)`}</b><span className="note">Day {m.day}</span></header>
      <div className={`sv-bubble ${agent ? "sv-bubble--agent" : "sv-bubble--user"}`}>{agent ? <AgentText m={m} cites={cites} /> : m.text}</div>
      {m.links?.map((l) => <p key={l.href} lang="en"><a className="sv-btn sv-btn--outline page" href={l.href} target="_blank" rel="noreferrer">{l.label}</a></p>)}
      {cites.length > 0 && <Citations cites={cites} lang={lang} />}
    </article>
  );
}

export function Booked({ view }: { view: View }) {
  const h = view.handoff;
  if (!h) return null;
  return (
    <>
      <section className="booked" aria-label="Meeting booked">
        <h2>Meeting booked</h2>
        <p className="slot">{h.slot}</p>
        <p>20 minutes with Sarvam&apos;s {h.route} team. This is a mock booking and no invitation was sent.</p>
      </section>
      <section className="handoff">
        <h2>Handoff note for the Sarvam rep</h2>
        <dl>
          <div><dt>Prospect</dt><dd>{h.role} (simulated), {h.account}. Score {h.score} of 12.</dd></div>
          {h.lines.map((l) => <div key={l.label}><dt>{l.label}</dt><dd>{l.text}</dd></div>)}
          {h.bringToMeeting.length > 0 && <div><dt>Bring answers to</dt><dd>{h.bringToMeeting.join("; ")}</dd></div>}
        </dl>
      </section>
    </>
  );
}

export function Thinking({ view, live }: { view: View; live?: boolean }) {
  const last = view.messages.findLast((m) => m.from === "agent");
  const cites = citations(last, view.evidence);
  const reached = PATH.indexOf(view.stage);
  return (
    <aside className="side sheet" aria-label="What the agent is thinking">
      <section>
        <div className="who"><span className={live ? "sv-orb sv-orb--live" : "sv-orb"} aria-hidden="true" /><h2>What the agent is thinking</h2></div>
        {view.email && <p className="note team">For Sarvam's team only. The prospect would not see this.</p>}
      </section>
      <section>
        <h3>Stage</h3>
        <ol className="path">
          {PATH.map((s, i) => <li key={s} className={s === view.stage ? `sv-badge sv-badge--sm ${stageBadge(s)}` : i < reached ? "done" : ""} aria-current={s === view.stage ? "step" : undefined}>{STAGE_LABEL[s]}</li>)}
          {reached < 0 && <li className={`sv-badge sv-badge--sm ${stageBadge(view.stage)}`} aria-current="step">{STAGE_LABEL[view.stage]}</li>}
        </ol>
        {view.step === "MATERIAL_SENT" && <p><b>Material sent.</b> {view.condition ? `Waiting on: ${view.condition}.` : "Waiting for their view of it."}</p>}
        <p>{view.lastReason}</p>
      </section>
      <section>
        <h3>Next</h3>
        <p>{view.nextAction}</p>
      </section>
      <section>
        <h3>Scorecard: {view.score} of 12</h3>
        <table className="score"><tbody>
          {(Object.keys(FIELD_LABEL) as ScoreField[]).map((f) => (
            <tr key={f}><th scope="row">{FIELD_LABEL[f]}</th><td className="val">{view.scorecard[f].value ?? "–"}/2</td><td className="note">{view.scorecard[f].basis}</td></tr>
          ))}
        </tbody></table>
      </section>
      <section>
        <h3>Evidence in the last message</h3>
        {cites.length ? (
          <ul className="evidence">{cites.map((c) => (
            <li key={c.id}><span className="tag">{c.n}</span>{c.fact} <a href={c.source} target="_blank" rel="noreferrer">{c.name}</a></li>))}</ul>
        ) : <p className="note">No facts were used in it.</p>}
      </section>
      {view.unknowns.length > 0 && (
        <section>
          <h3>Questions noted for the Sarvam team</h3>
          <ul>{view.unknowns.map((u) => <li key={u}>{u}</li>)}</ul>
        </section>
      )}
      {last && (
        <section>
          <h3>Claim check</h3>
          <p>{CHECK[last.check ?? "passed"]}</p>
          {!!last.checkNotes?.length && <ul>{last.checkNotes.map((n, i) => <li key={i} className="note">{n}</li>)}</ul>}
          <p className="note">Written by {author(last.author)}. This conversation has cost ${view.costUsd.toFixed(3)}.</p>
        </section>
      )}
      {view.plan && (
        <section>
          <h3>Opening plan</h3>
          <p className="note">{view.plan.trigger} {view.plan.pain}</p>
        </section>
      )}
    </aside>
  );
}

import { connection } from "next/server";
import { sourceInfo } from "@/lib/citations";
import { lastRun } from "@/lib/lastRun";
import { icp } from "@/lib/leadSource";
import { LEAD_TOTAL, TESTS, type LeadCompany, type LeadScore, type Test } from "@/lib/leads";
import { compare, type Compared } from "@/lib/thesis";

export const metadata = { title: "Leads: Cowork outreach agent (demo)" };

const TEST_NAME: Record<Test, string> = { link: "Sarvam link", deadline: "Deadline", need: "Need", room: "Room for Cowork" };
const KIND = { bank: "Bank", nbfc: "Finance company", insurer: "Insurer", other: "Company" };
const FROM: Record<Compared["from"], string> = { thesis: "Thesis", agent: "Agent", both: "Both" };
const list = (names: string[]) => new Intl.ListFormat("en-GB").format(names);
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Score({ score }: { score: LeadScore }) {
  return (
    <table className="score"><tbody>{TESTS.map((t) => (
      <tr key={t}><th scope="row">{TEST_NAME[t]}</th><td className="val">{score.tests[t].value} of 2</td><td>{score.tests[t].reason}</td></tr>))}</tbody></table>
  );
}

function Detail({ c }: { c: LeadCompany }) {
  const ok = c.facts.filter((f) => f.status === "verified"), failed = c.facts.filter((f) => f.status === "unverified").length, internal = c.facts.filter((f) => f.status === "internal_only").length;
  return (
    <>
      {c.score && <Score score={c.score} />}
      <h4>Facts that passed every check</h4>
      {ok.length ? <ul className="evidence">{ok.map((f) => (
        <li key={f.id}>{f.fact} <a href={f.source_url} target="_blank" rel="noopener noreferrer">{sourceInfo(f.source_url).name}</a></li>))}</ul> : <p>None.</p>}
      {failed > 0 && <p className="note">{count(failed, "other fact")} failed a check, so {failed === 1 ? "it is" : "they are"} not shown or used.</p>}
      {internal > 0 && <p className="note">{count(internal, "fact")} about rulings or penalties {internal === 1 ? "is" : "are"} kept internal and never used in a message.</p>}
      <h4>Job titles that own this work</h4>
      <ul className="plain">{c.roles.map((r) => <li key={r.title}><b>{r.title}.</b> {r.why}</li>)}</ul>
      {c.not_found.length > 0 && <><h4>Looked for and not found</h4><ul className="plain">{c.not_found.map((n) => <li key={n}>{n}</li>)}</ul></>}
    </>
  );
}

export default async function Page() {
  await connection();
  const run = await lastRun(), cmp = compare(run);
  const leads = run.companies.filter((c) => c.score?.lead), rest = run.companies.filter((c) => !c.score?.lead);
  const when = new Date(run.finishedAt ?? run.startedAt).toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const row = (id: string) => cmp.rows.find((r) => r.name === id);
  const missedNbfc = cmp.thesisOnly.filter((a) => a.type === "nbfc"), noNbfc = !run.companies.some((c) => c.type === "nbfc");
  const notPassing = cmp.rows.filter((r) => r.from === "thesis" && !r.score.lead);
  const agentLinks = run.companies.filter((c) => (c.score?.tests.link.value ?? 0) > 0).length;
  const thesisLinks = cmp.thesisOnly.filter((a) => (row(a.name)?.score.tests.link.value ?? 0) > 0).map((a) => a.name);
  return (
    <>
      <h1>{leads.length ? `The agent found ${count(leads.length, "lead")}` : "The agent found no leads"}</h1>
      <p className="lede">It searched the public web, researched {count(run.companies.length, "company", "companies")}, checked each fact against its source in code, and scored them on four tests.</p>
      <p className="lede"><b>Companies and facts are real and public. Nobody is contacted.</b> This page shows that the agent can find leads. It stops there: no message is written to these companies, not even a simulated one, and no person is looked up.</p>
      <dl className="totals">{([["Found", run.found], ["Researched", run.companies.length], ["Facts kept", run.companies.flatMap((c) => c.facts).filter((f) => f.status === "verified").length], ["Facts rejected", run.companies.flatMap((c) => c.facts).filter((f) => f.status === "unverified").length], ["Leads", leads.length], ["Run cost", `$${run.costUsd.toFixed(2)}`]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="note" style={{ marginTop: ".6rem" }}>Last completed run: {when}, India time. {run.note}</p>

      <section className="leads">
        <h2>Leads</h2>
        {leads.length === 0 && <p>No company passed in this run.</p>}
        {leads.map((c) => (
          <article key={c.id} className="company">
            <header><h3>{c.company}</h3><span className="sv-badge sv-badge--sm sv-badge--indigo">{KIND[c.type]}</span><b className="total">{c.score!.total} of 8</b></header>
            <Detail c={c} />
          </article>))}
      </section>

      <section className="leads">
        <h2>Researched, but not now</h2>
        {rest.map((c) => (
          <details key={c.id} className="company">
            <summary><b>{c.company}</b><span>{c.score ? c.score.verdict : "Research failed, so it has no score."}</span></summary>
            {c.status === "done" && <Detail c={c} />}
          </details>))}
      </section>

      <section className="leads">
        <h2>Found, but not researched</h2>
        <ul className="plain">{run.rejected.map((r) => <li key={r.name}><b>{r.name}.</b> {/^Ranked below/.test(r.reason) ? r.reason.split(". ")[0] + " on fit." : r.reason}</li>)}</ul>
        <p className="note">The ranking is a model&apos;s reading of the first search, before any fact was checked.</p>
      </section>

      <section className="leads">
        <h2>Compared with the thesis</h2>
        <p>{cmp.both.length ? `The agent found ${cmp.both.length} of the ${cmp.both.length + cmp.thesisOnly.length} thesis accounts by itself.` : `The agent found none of the ${cmp.thesisOnly.length} thesis accounts by itself.`} It was not given their names, so this is a fair test of the search.</p>
        <dl className="buckets">
          <div><dt>Found by the agent and in the thesis</dt><dd>{cmp.both.length ? list(cmp.both) : "None"}</dd></div>
          <div><dt>Found only by the agent</dt><dd>{cmp.agentOnly.length ? list(cmp.agentOnly) : "None"}</dd></div>
          <div><dt>In the thesis but not found</dt><dd>{cmp.thesisOnly.length ? list(cmp.thesisOnly.map((a) => a.name)) : "None"}</dd></div>
        </dl>
        <p>This table puts both lists through the same scorecard. A lead needs {LEAD_TOTAL} of 8, a deadline that applies directly, and a verified need.</p>
        <div className="scroll sheet" style={{ marginTop: 0 }}><table className="list compare">
          <thead><tr><th>Company</th><th>List</th>{TESTS.map((t) => <th key={t}>{TEST_NAME[t]}</th>)}<th>Total</th><th>Passes</th></tr></thead>
          <tbody>{cmp.rows.map((r) => (
            <tr key={r.name}><td data-label="Company"><b>{r.name}</b></td><td data-label="List">{FROM[r.from]}</td>
              {TESTS.map((t) => <td key={t} data-label={TEST_NAME[t]} className="num">{r.score.tests[t].value}</td>)}
              <td data-label="Total" className="num"><b>{r.score.total}</b></td><td data-label="Passes">{r.score.lead ? "Yes" : "No"}</td></tr>))}</tbody>
        </table></div>
        <h3>What this does and does not show</h3>
        <ul className="plain">
          {missedNbfc.length > 0 && noNbfc && <li><b>The search has a blind spot.</b> The agent researched no finance company, which is what {list(missedNbfc.map((a) => a.name))} is.</li>}
          {thesisLinks.length > 0 && agentLinks === 0 && <li><b>The thesis is stronger on relationships.</b> {list(thesisLinks)} already {thesisLinks.length === 1 ? "works" : "work"} with Sarvam. The agent found no Sarvam link for any company it researched.</li>}
          {notPassing.map((r) => <li key={r.name}><b>{r.name} would not pass the agent&apos;s own rule today.</b> {r.score.tests.need.value === 0 ? r.score.tests.need.reason : r.score.verdict}</li>)}
          {row("IDFC FIRST Bank")?.from === "thesis" && <li><b>IDFC FIRST Bank&apos;s 8 is generous.</b> Nobody searched it for staff AI tools, and although its Ombudsman complaints rose in 2025-26, its complaints overall fell.</li>}
          <li><b>The two lists were not checked the same way.</b> A person collected the thesis facts and read them for this table. The agent&apos;s facts went through the checks in code.</li>
          <li><b>A low score can mean the agent could not read the page.</b> Some annual reports came back cut off before the complaint figures, and those facts were rejected.</li>
          <li><b>This is one run.</b> Another could name different companies. It is not a reason to change the order of the thesis accounts.</li>
        </ul>
        <details className="company"><summary><b>Why each thesis account scores what it does</b></summary>
          {cmp.rows.filter((r) => r.from === "thesis").map((r) => <div key={r.name}><h4>{r.name}, {r.score.total} of 8</h4><Score score={r.score} /></div>)}
        </details>
      </section>

      <section className="leads">
        <h2>What the agent was asked to find</h2>
        <ul className="plain">
          <li>{icp.country}: {list(icp.types)}</li>
          {icp.must.map((m) => <li key={m}>{m}</li>)}
          <li>Not yet: {list(icp.not_yet.names)}. {icp.not_yet.reason}.</li>
          <li>Out of scope: {icp.out_of_scope.what.toLowerCase()}. {icp.out_of_scope.reason}.</li>
        </ul>
      </section>
    </>
  );
}

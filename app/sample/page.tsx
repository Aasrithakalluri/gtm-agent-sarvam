import Link from "next/link";

export const metadata = { title: "Sample output: Cowork outreach agent (demo)" };

interface Case {
  name: string; question: string; papers: [string, string][];
  timeline: [string, string, string][]; clauses: [string, string, string, string][]; missing: string[]; note: string[]; open: string[];
}
const CASES: Record<"loan" | "claim", Case> = {
  loan: {
    name: "Late fee charged twice on a vehicle loan",
    question: "The customer says one late instalment was charged two fees, and that a call agent promised a refund.",
    papers: [["D1", "Complaint email"], ["D2", "Loan account statement"], ["D3", "Schedule of charges"], ["D4", "Note of a call in Hindi"], ["D5", "Branch payment receipt"]],
    timeline: [
      ["5 August", "Instalment due. The automatic payment fails.", "D2"], ["7 August", "Customer pays the instalment at the branch.", "D2, D5"],
      ["8 August", "First late fee of ₹590 charged.", "D2"], ["12 August", "Second late fee of ₹590 charged for the same instalment.", "D2"],
      ["14 August", "Call note says one fee \"will be looked at\".", "D4"], ["2 September", "Complaint received.", "D1"],
    ],
    clauses: [
      ["Clause 4.1", "A late fee applies if an instalment is unpaid on its due date.", "Supports the first fee", "D2, D3"],
      ["Clause 4.2", "Only one late fee may be charged for each instalment.", "Does not support the second fee", "D2, D3"],
      ["Clause 7.3", "A refund agreed on a call must be confirmed in writing.", "Unclear. No written confirmation in the file", "D3, D4"],
    ],
    missing: ["The bank's reason for the failed payment on 5 August", "The recording of the 14 August call. The file has only a note", "Any refund request raised after that call"],
    note: ["The first fee of ₹590 was charged correctly, because the instalment was unpaid on 5 August (clause 4.1).", "The second fee of ₹590 was for the same instalment, which clause 4.2 does not allow. We propose to refund it.", "The call note does not show that a refund of both fees was agreed."],
    open: ["The customer says there was enough money in the account on 5 August. Nothing in the file supports or contradicts this.", "Listen to the call before confirming what was said about the refund."],
  },
  claim: {
    name: "Health claim rejected for an undisclosed condition",
    question: "The insurer rejected a hospital claim because high blood pressure was not disclosed. The customer says it was diagnosed after the policy began.",
    papers: [["D1", "Rejection letter"], ["D2", "Proposal form"], ["D3", "Hospital discharge summary"], ["D4", "Policy wording"], ["D5", "Complaint letter in Marathi"]],
    timeline: [
      ["3 March", "Policy begins. The form answers \"No\" to existing illness.", "D2"], ["18 July", "Admitted to hospital with dengue.", "D3"],
      ["22 July", "Discharged. The summary mentions blood pressure medicine, with no start date.", "D3"], ["30 July", "Claim rejected for non-disclosure.", "D1"],
      ["11 August", "Complaint says the condition was found in May.", "D5"],
    ],
    clauses: [
      ["Clause 3.1", "Covers hospital stays longer than 24 hours.", "Met", "D3, D4"],
      ["Clause 6.2", "A claim may be refused if a condition known at the time of the proposal was not disclosed.", "Not shown. Nothing dates the diagnosis before 3 March", "D2, D3, D4"],
      ["Clause 6.5", "A rejection must name the clause it relies on.", "Not met. The letter gives a reason but no clause", "D1, D4"],
    ],
    missing: ["The first prescription or consultation for blood pressure", "The hospital's admission history", "Any record of what the customer was asked when the form was filled in"],
    note: ["The rejection relies on the condition being known on 3 March. The file does not show that.", "We propose to reopen the claim and ask for the first prescription.", "If the diagnosis came after 3 March, clause 6.2 does not apply and the claim should be paid under clause 3.1.", "Any new letter must name the clause it relies on."],
    open: ["The May diagnosis is the customer's statement. No document confirms it.", "Whether the condition had any bearing on a dengue admission is a medical question, so it is left to the officer."],
  },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ case?: string }> }) {
  const key = (await searchParams).case === "claim" ? "claim" : "loan";
  const c = CASES[key];
  return (
    <>
      <p className="offline"><b>Illustration written for this demo. Not real Cowork output.</b> The customer, documents and clauses are made up.</p>
      <h1 style={{ marginTop: "1rem" }}>{c.name}</h1>
      <p className="lede">{c.question}</p>
      <p className="note" style={{ marginTop: ".5rem" }}>In the file: {c.papers.map(([id, name]) => `${name} (${id})`).join(", ")}.</p>
      <div className="prose sample">
        <section>
          <h2>Timeline</h2>
          <table><thead><tr><th>Date</th><th>What happened</th><th>From</th></tr></thead><tbody>{c.timeline.map((r) => <tr key={r[0] + r[1]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody></table>
        </section>
        <section>
          <h2>Clause check</h2>
          <ul className="clauses">{c.clauses.map(([n, says, result, from]) => <li key={n}><b>{n}.</b> {says}<br /><b>{result}</b> ({from})</li>)}</ul>
        </section>
        <section><h2>Missing evidence</h2><ul>{c.missing.map((m) => <li key={m}>{m}</li>)}</ul></section>
        <section><h2>Draft decision note</h2>{c.note.map((n) => <p key={n}>{n}</p>)}</section>
        <section><h2>For the officer to settle</h2><ul>{c.open.map((n) => <li key={n}>{n}</li>)}</ul><p>The officer checks this against the file, makes the decision and signs.</p></section>
        <p>{key === "loan" ? <Link href="/sample?case=claim">See the made-up health claim</Link> : <Link href="/sample">See the made-up loan complaint</Link>}, or read the <Link href="/one-pager">one-page note</Link>.</p>
      </div>
    </>
  );
}

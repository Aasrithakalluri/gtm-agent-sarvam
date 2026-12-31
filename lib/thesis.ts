import { activeAccounts, regulation, ruleInForce, type Account } from "./data";
import { scoreLead, type LeadCompany, type LeadFact, type LeadRun, type LeadScore, type Test } from "./leads";
import { sameCompany } from "./leadSource";

/** Puts the hand-picked thesis accounts through the scorecard the agent uses, so the two lists can be compared. */

/** What each hand-checked fact shows, read by a person. A fact still waiting for confirmation is dropped before it gets here. */
const READ: Record<string, { kind: LeadFact["kind"] } & Partial<LeadFact["tags"]>> = {
  MF1: { kind: "link", link: "direct" }, MF2: { kind: "need", count: 43174 }, MF3: { kind: "room", room: "some_office_ai" },
  IF1: { kind: "need", count: 4824, trend: "rising" }, IF2: { kind: "need", count: 17170, trend: "falling" }, IF3: { kind: "link", link: "direct" },
  SG1: { kind: "need", count: 6779, trend: "rising" }, SG2: { kind: "need" }, SG3: { kind: "room", room: "some_office_ai" },
};
/** The scorecard speaks for a web search. These accounts never had one, so a gap has to be worded differently. */
const GAP: Partial<Record<Test, string>> = {
  link: "None in the hand-built evidence file.",
  need: "Its complaint figure is still waiting for a person to confirm it, so it does not count.",
  room: "None in the hand-built evidence file, but nobody searched for one the way the agent did.",
};

export function scoreAccount(a: Account): LeadScore {
  const facts = a.facts.flatMap((f): LeadFact[] => {
    const t = READ[f.id];
    return t ? [{ id: f.id, company: a.name, kind: t.kind, fact: f.fact, source_url: f.source, source_title: "", cited_text: "", period: "", found_at: "", status: "verified", problems: [],
      tags: { link: t.link ?? null, room: t.room ?? null, count: t.count ?? null, trend: t.trend ?? null } }] : [];
  });
  const rule = a.type === "insurer" ? regulation.find((r) => r.id === "R1") : ruleInForce(a);
  const s = scoreLead(facts, rule ?? null);
  for (const t of ["link", "need", "room"] as const) if (s.tests[t].value === (t === "room" ? 2 : 0)) s.tests[t].reason = GAP[t]!;
  return s;
}

export interface Compared { name: string; from: "thesis" | "agent" | "both"; score: LeadScore }
export function compare(run: LeadRun, accounts = activeAccounts) {
  const found = [...run.companies.map((c) => c.company), ...run.rejected.map((r) => r.name)];
  const inThesis = (n: string) => accounts.some((a) => sameCompany(a.name, n)), wasFound = (n: string) => found.some((f) => sameCompany(f, n));
  const scored = run.companies.filter((c): c is LeadCompany & { score: LeadScore } => !!c.score);
  const rows: Compared[] = [
    ...scored.map((c) => ({ name: c.company, from: inThesis(c.company) ? "both" as const : "agent" as const, score: c.score })),
    ...accounts.filter((a) => !scored.some((c) => sameCompany(c.company, a.name))).map((a) => ({ name: a.name, from: "thesis" as const, score: scoreAccount(a) })),
  ];
  return {
    both: found.filter(inThesis), agentOnly: found.filter((n) => !inThesis(n)), thesisOnly: accounts.filter((a) => !wasFound(a.name)),
    rows: rows.sort((a, b) => b.score.total - a.score.total || Number(b.score.lead) - Number(a.score.lead) || b.score.tests.need.value - a.score.tests.need.value),
  };
}

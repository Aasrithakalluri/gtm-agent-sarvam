import { activeAccounts, regulation, ruleInForce, type Account } from "./data";
import { LEAD_TOTAL, TESTS, type LeadCompany, type LeadRun, type LeadScore, type Test } from "./leads";
import { sameCompany } from "./leadSource";

/** The thesis accounts, scored by hand on the four tests the agent uses, so the two lists can be compared. */

/** Each score, with the ID of the fact behind it or a reason in words. The leads page shows these. No prompt or message can reach them. */
const BY_HAND: Record<string, Record<Exclude<Test, "deadline">, [0 | 1 | 2, string]>> = {
  "mahindra-finance": {
    link: [2, "MF1"], room: [1, "MF3"],
    need: [2, "Based on a public RBI order of February 2026 about late escalation of some rejected complaints. Never used in messages."],
  },
  "idfc-first": { link: [2, "IF3"], need: [2, "IF1"], room: [1, "Not confirmed. Ask which AI tools staff use today."] },
  "sbi-general": { link: [0, "None in the hand-built evidence file."], need: [2, "SG1"], room: [1, "SG3"] },
};

export function scoreAccount(a: Account): LeadScore {
  const hand = BY_HAND[a.id];
  if (!hand) throw new Error(`No hand score for ${a.id}`);
  const rule = a.type === "insurer" ? regulation.find((r) => r.id === "R1") : ruleInForce(a);
  const score = ([value, why]: [0 | 1 | 2, string]) => ({ value, reason: a.facts.find((f) => f.id === why)?.fact ?? why });
  const tests: LeadScore["tests"] = { link: score(hand.link), deadline: score([rule ? 2 : 0, rule?.fact ?? "No confirmed deadline."]), need: score(hand.need), room: score(hand.room) };
  const total = TESTS.reduce((n, t) => n + tests[t].value, 0), lead = total >= LEAD_TOTAL && tests.deadline.value === 2 && tests.need.value > 0;
  return { tests, total, lead, verdict: lead ? "Lead" : "Not now" };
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

import { z } from "zod";
import accountsJson from "../data/accounts.json";
import productJson from "../data/product.json";
import regulationJson from "../data/regulation.json";
import type { Evidence } from "./types";

const ACCOUNT_TYPES = ["insurer", "nbfc", "bank"] as const;
const Fact = z.object({ id: z.string(), fact: z.string(), source: z.url(), status: z.string().optional() });
const RegFact = Fact.extend({ applies_to: z.array(z.enum(ACCOUNT_TYPES)), in_force: z.boolean().optional() });
const AccountSchema = z.object({
  id: z.string(), name: z.string(), type: z.enum(ACCOUNT_TYPES), warm: z.boolean(),
  planned: z.string().optional(), facts: z.array(Fact), roles: z.array(z.string()), discovery_question: z.string().optional(),
});
export type Account = z.infer<typeof AccountSchema>;

/** A fact flagged for confirmation never reaches a model, a message or the page. */
export function usable<T extends { status?: string }>(facts: T[]): T[] {
  return facts.filter((f) => f.status !== "CONFIRM BEFORE USE");
}

export const accounts: Account[] = z.array(AccountSchema).parse(accountsJson).map((a) => ({ ...a, facts: usable(a.facts) }));
/** Accounts the agent works on now. The rest are shown with their label and cannot be started. */
export const activeAccounts = accounts.filter((a) => !a.planned);
export const product = usable(z.array(Fact).parse(productJson));
export const regulation = usable(z.array(RegFact).parse(regulationJson));

export function getAccount(id: string): Account {
  const account = accounts.find((a) => a.id === id);
  if (!account) throw new Error(`Unknown account: ${id}`);
  return account;
}

/** The published document a made-up case is built on. */
export const publishedSource = (a: Account) => (a.type === "insurer" ? "policy wording" : "grievance policy");

/** The binding rule a message to this kind of company should lead with. Undefined until a person has confirmed it. */
export const ruleInForce = (a: Account) => regulation.find((r) => r.applies_to.includes(a.type) && r.in_force);

/** The fact that links this company to Sarvam already. An opener has to mention it. */
export const relationshipFact = (a: Account) => (a.warm ? a.facts.find((f) => f.fact.includes("Sarvam")) : undefined);

/**
 * The fact a first message must lead with, before the link with Sarvam. Most openings have none and start with the link.
 * A Principal Nodal Officer answers Ombudsman complaints, so for that role the bank's own figures matter most.
 */
export const leadFact = (a: Account, role: string) => (a.id === "idfc-first" && /^principal nodal officer$/i.test(role.trim()) ? a.facts.find((f) => f.id === "IF1") : undefined);

/** The rule that goes with that lead: the bank's time limit for answering the RBI Ombudsman. Every other opening uses the rule in force. */
export const openingRule = (a: Account, role: string) => (leadFact(a, role) ? regulation.find((r) => r.id === "R5") : ruleInForce(a));

/** Facts that show complaints falling. They are no reason to meet, so they are given only to someone who asks. */
export const FALLING = ["IF2"];
/** Facts that show why the work is there, strongest first. A follow-up brings one of these before anything about the product. */
const NEED = ["IF1", "R5", "R4", "R3", "SG2", "MF4"];
/** The daily amount owed for ignoring an Ombudsman award. It reads as a threat, so no follow-up uses it. */
export const NOT_IN_FOLLOW_UPS = ["R2"];
/** SBI General's own account of where it uses AI. Its first follow-up starts here, to say that Cowork does a different job. */
export const OWN_AI = "SG3";
/** What a follow-up may add, given what they have already been told. */
export function followUpFacts(a: Account, used: string[]): string[] {
  const left = evidenceFor(a).map((e) => e.id).filter((id) => !used.includes(id) && !FALLING.includes(id) && !NOT_IN_FOLLOW_UPS.includes(id));
  if (left.includes(OWN_AI)) return [OWN_AI];
  const need = NEED.filter((id) => left.includes(id));
  return need.length ? need : left;
}

const strip = ({ id, fact, source }: Evidence): Evidence => ({ id, fact, source });

export function evidenceFor(account: Account): Evidence[] {
  return [...account.facts, ...regulation.filter((r) => r.applies_to.includes(account.type)), ...product].map(strip);
}
export const isAccountFact = (account: Account, id: string) => account.facts.some((f) => f.id === id);
export const isRegulationFact = (id: string) => regulation.some((r) => r.id === id);

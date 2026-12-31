import { getAccount } from "./data";
import type { Conversation, Material } from "./types";

/** Pages the agent can send. The app attaches the link, so a model never writes one. */
export function linkFor(c: Conversation, m: Material): { label: string; href: string } {
  if (m === "one_pager") return { label: "One-page note: what Cowork does with a disputed file", href: "/one-pager" };
  const claim = getAccount(c.accountId).type === "insurer";
  return { label: `Sample output: a made-up disputed ${claim ? "claim" : "loan complaint"}`, href: claim ? "/sample?case=claim" : "/sample" };
}
/** What each page says, for the writer and for simulated prospects, who cannot open a link. */
export const MATERIAL_SUMMARY: Record<Material, string> = {
  one_pager: "A one-page note on what Cowork does with one disputed file, where the officer decides, plans and hosting, and what is not yet known.",
  sample: "An illustration written for this demo, not real Cowork output: a made-up case with a timeline, a clause check, a list of missing evidence and a draft decision note, with open points marked for the officer.",
};

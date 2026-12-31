import type { Evidence, Message } from "./types";

/** Who published each source, in plain words. A reader should know what they are about to open. */
const SOURCES: Record<string, { name: string; kind: string }> = {
  "https://analyticsindiamag.com/enterprise-ai/what-indian-enterprises-actually-deployed-in-2026": { name: "Analytics India Magazine, on what Indian enterprises deployed in 2026", kind: "News article" },
  "https://www.techshotsapp.com/business/mahindra-finances-ai-system-samurai-now-powers-70-of-new-loan-approvals": { name: "TechShots, on Mahindra Finance's Samur.AI", kind: "News article" },
  "https://stockanalysis.com/quote/nse/M&MFIN/transcripts/710507-q2-26-27/": { name: "Mahindra Finance results call, Q2 2026-27, on StockAnalysis", kind: "Call transcript on a third-party site" },
  "https://www.idfcfirst.bank.in/content/dam/idfcfirstbank/pdf/annual-report/Integrated-Annual-Report-FY-2025-2026.pdf": { name: "IDFC FIRST Bank, Integrated Annual Report 2025-26", kind: "The company's own report (PDF)" },
  "https://www.sarvam.ai/partnerships/idfc-first": { name: "Sarvam, IDFC FIRST Bank partnership page", kind: "Sarvam's own page" },
  "https://content.sbigeneral.in/uploads/Annual_Report_FY_2025_2026_aa6c4fc273.pdf": { name: "SBI General Insurance, Annual Report 2025-26", kind: "The company's own report (PDF)" },
  "https://bfsi.eletsonline.com/sarvam-ai-partners-with-sbi-life-to-deploy-multilingual-ai-at-national-scale/": { name: "Elets BFSI, on Sarvam and SBI Life", kind: "News article" },
  "https://www.sbilife.co.in/en-IN/web/annual-reports-fy-2025-26": { name: "SBI Life, annual reports page for 2025-26", kind: "The company's own page" },
  "https://www.sarvam.ai/indus-cowork": { name: "Sarvam, Indus Cowork product page", kind: "Sarvam's own page" },
  "https://www.sarvam.ai/indus-cowork/plans": { name: "Sarvam, Indus Cowork plans page", kind: "Sarvam's own page" },
  "https://www.sarvam.ai/trust-center": { name: "Sarvam, Trust Center", kind: "Sarvam's own page" },
  "https://www.linkedin.com/company/sarvam-ai": { name: "Sarvam's LinkedIn page", kind: "Sarvam's own page" },
  "https://www.caalley.com/irdai_mc/MC_Protection_of_Policyholders_interests_2024.pdf": { name: "IRDAI master circular on protecting policyholders' interests, 2024", kind: "Regulator's document, copy hosted by caalley.com (PDF)" },
  "https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=13271": { name: "Reserve Bank of India, directions for banks", kind: "Regulator's own page" },
  "https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=13274": { name: "Reserve Bank of India, directions for finance companies", kind: "Regulator's own page" },
  "https://bandhan.bank.in/sites/default/files/2026-07/RBI-Integrated-Ombudsman-Scheme-2026.pdf": { name: "Reserve Bank Integrated Ombudsman Scheme 2026, clause 14(2)", kind: "Regulator's document, copy hosted by Bandhan Bank (PDF)" },
  "https://taxguru.in/rbi/rbi-issues-draft-directions-strengthen-grievance-redress-mechanism-banks-nbfcs.html": { name: "TaxGuru, on the RBI's draft complaint-handling rules", kind: "Article about the regulator's draft" },
};
/** Sites the research run used often, where the address alone does not say whose page it is. */
const SITES: Record<string, { name: string; kind: string }> = {
  "happyinsurance.in": { name: "HappyInsurance, an insurance broker's website", kind: "Broker's website, not the company's own page" },
  "d28c6jni2fmamz.cloudfront.net": { name: "Star Health, public disclosures to December 2025", kind: "The company's own filing (PDF)" },
  "bank.indusind.bank.in": { name: "IndusInd Bank, complaint disclosure 2025-26", kind: "The company's own page" },
};
const siteOf = (url: string) => { const h = new URL(url).hostname.replace(/^www\./, ""); return SITES[h] ?? { name: h, kind: "Web page" }; };
export const sourceInfo = (url: string) => SOURCES[url] ?? siteOf(url);

export interface Citation extends Evidence { n: number; name: string; kind: string; usedFor: string[] }

/** Every source behind a message, numbered in the order it is first used. A sentence with two sources appears under both. */
export function citations(m: Pick<Message, "sentences"> | undefined, evidence: Record<string, Evidence>): Citation[] {
  const found = new Map<string, Citation>();
  for (const s of m?.sentences ?? []) for (const id of new Set(s.evidence_ids)) {
    const e = evidence[id];
    if (!e) continue;
    if (!found.has(id)) found.set(id, { ...e, ...sourceInfo(e.source), n: found.size + 1, usedFor: [] });
    found.get(id)!.usedFor.push(s.text.trim());
  }
  return [...found.values()];
}

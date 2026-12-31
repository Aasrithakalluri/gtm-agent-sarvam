import type { Classification, Conversation, Language } from "./types";

export const LANGUAGE_NAME: Record<Language, string> = { en: "English", hi: "Hindi", mr: "Marathi", te: "Telugu" };

const count = (t: string, re: RegExp) => (t.match(re) ?? []).length;
/** Names that stay in English whatever language someone writes in, so they say nothing about it. */
const NAMES = /\b(?:Head|Chief|Principal)(?: of)?(?: [A-Z][a-z]+)+|\b(?:Indus Cowork|Cowork|Sarvam|Samur\.AI|Copilot|DPDP|CISO|AI)\b/g;
const MARATHI = /आहे|आहोत|नाही|नका|मला|तुम्ह|पाठव|थांबव/u;

/**
 * The language to answer in. Script settles most of it in code. The classifier separates Hindi from Marathi, and
 * spots Indian languages typed in English letters. A word or two, such as "ok", changes nothing.
 */
export function languageOf(c: Conversation, written: Classification["language_written"] | null, text: string): Language {
  const own = c.offeredSlots.reduce((t, s) => t.replaceAll(s.label, " "), text).replace(NAMES, " ");
  const latin = count(own, /\p{Script=Latin}/gu), telugu = count(own, /\p{Script=Telugu}/gu), devanagari = count(own, /\p{Script=Devanagari}/gu);
  if (telugu && telugu * 3 >= latin) return "te";
  if (devanagari && devanagari * 3 >= latin) {
    const now = c.language === "hi" || c.language === "mr" ? c.language : null;
    if (now && own.trim().split(/\s+/).length < 3) return now;
    return written === "hi" || written === "mr" ? written : now ?? (MARATHI.test(own) ? "mr" : "hi");
  }
  return written && written !== "other" && count(own, /\p{Script=Latin}+/gu) >= 3 ? written : c.language;
}

/** A question that is only about which language to use. */
export const asksForLanguage = (q: string) =>
  /\b(?:continue|write|reply|respond|answer|speak|talk|switch|chat|converse|communicate|message|conversation)\b.*\b(?:language|english|hindi|marathi|telugu|tamil|kannada|malayalam|bengali|bangla|gujarati|punjabi|odia|urdu|assamese)\b/i.test(q);

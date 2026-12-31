import { getAccount } from "./data";
import { LANGUAGE_NAME } from "./language";
import { callModel, type Meter } from "./llm";
import { MATERIAL_SUMMARY } from "./materials";
import { cleanRole } from "./state";
import { ProspectSchema, type Conversation, type Mood } from "./types";

/** Private circumstances for a simulated person. The agent never sees any of this. */
const NEEDS = ["disputed files pile up every week and there is a backlog", "a few disputed files a month need a full read", "disputed files are rare in your team"];
const TIMINGS = ["an internal review this quarter is making the backlog visible", "you may look at new tools later this year", "nothing is pushing you to change"];
const OWNERS = ["you own this process", "you own this process, with sign-off from your director", "you can introduce the person who owns it", "you share this with another team", "this belongs to the Head of Operations, not you"];
/** What it would take. Half can be won by good answers and half cannot, so a run shows both. Disclosed on the site. */
const BARS = [
  "if your main concern gets one straight, specific answer, a short demo on a made-up case is worth 20 minutes to you",
  "you would take a short demo if they admit what they do not know and need no customer data from you",
  "you want to see something in writing first, such as a one-page note or a sample output, and if it is honest and specific you will take a short demo the week after",
  "you are not going to take a meeting about this, whatever they say, though you may ask a question or two first",
];
const pick = <T,>(list: T[], seed: string, salt: number) => {
  let h = salt * 7919;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
};

const MOOD: Record<Mood, string> = {
  curious: "Open-minded and practical. You ask real questions.",
  sceptical: "You have seen many AI pitches. You want specifics, and you give credit when an answer is honest.",
  busy: "You have almost no time. You write one short line, and you often ignore messages altogether.",
  hostile: "You dislike cold outreach and say so. You may tell them to stop.",
};

export async function simulateReply(c: Conversation, meter: Meter): Promise<string | null> {
  const a = getAccount(c.accountId);
  const mood = c.mood ?? "curious";
  const turn = c.messages.filter((m) => m.from === "prospect").length;
  const tools = a.id === "mahindra-finance" ? "Your company built its own AI system, Samur.AI." : a.id === "sbi-life" ? "Your company already uses Sarvam for voice." : a.id === "idfc-first" ? "Your bank and Sarvam have announced a joint R&D lab, and your team has Microsoft Copilot licences." : "Your team has Microsoft Copilot licences.";
  const system = `You play an invented person who received an unsolicited message at work. You are the ${cleanRole(c.role)} at ${a.name}. Reply as this person would.

Temperament: ${MOOD[mood]}
Your situation, which you reveal only if it comes up naturally:
- ${pick(NEEDS, c.id, 1)}
- ${pick(TIMINGS, c.id, 2)}
- ${pick(OWNERS, c.id, 3)}
- ${tools}
- ${pick(BARS, c.id, 4)}

Behave realistically and stay true to your situation. Raise your main concern before agreeing to anything. If the bar above has been met, say so and propose a day. If it has not, or never will be, say that plainly. Ignore the message (silent) if this person would. Do not play along to be helpful, and do not invent a name or figures about the company.

Write 1 to 3 short sentences in ${LANGUAGE_NAME[c.language]}.`;
  const user = c.messages.map((m) => `${m.from === "agent" ? "THEM" : "YOU"} (day ${m.day}): ${JSON.stringify(m.text)}`).join("\n") + (c.materialsSent.length ? `\n\nYou have opened what they sent:\n${c.materialsSent.map((m) => `- ${MATERIAL_SUMMARY[m]}`).join("\n")}` : "") + `\n\nDay 0 was ${new Date(c.messages[0].at).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}. It is day ${c.day}. What do you do?`;
  const { data } = await callModel({ job: "prospect", system, user, schema: ProspectSchema, meter, fake: { turn, mood } });
  return data.silent || !data.text.trim() ? null : data.text.trim().slice(0, 1500);
}

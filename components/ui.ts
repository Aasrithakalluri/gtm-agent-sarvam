import type { Language } from "@/lib/types";
import type { Step } from "@/lib/llm";

/** Everything in the reply area, in the language of the conversation. */
interface Words {
  reply: (role: string) => string; send: string; silent: (days: number) => string; privacy: string; left: (n: number) => string;
  another: string; replyIn: string; match: string; steps: Record<Step, string>; waiting: string;
}
export const UI: Record<Language, Words> = {
  en: {
    reply: (r) => `Your reply as the ${r}`, send: "Send reply", silent: (d) => `Stay silent (skip ${d} days)`, privacy: "Please do not enter real personal data.", left: (n) => `${n} characters left.`,
    another: "Try another company or mood", waiting: "Waiting for a reply that is not coming", replyIn: "The agent replies in", match: "The language I write in",
    steps: { reading: "Reading your reply", planning: "Planning from the evidence", writing: "Writing", translating: "Translating", checking: "Checking each claim", rewriting: "Rewriting what failed the check" },
  },
  hi: {
    reply: (r) => `${r} के रूप में आपका जवाब`, send: "जवाब भेजें", silent: (d) => `जवाब न दें (${d} दिन आगे बढ़ें)`, privacy: "कृपया असली व्यक्तिगत जानकारी न लिखें।", left: (n) => `${n} अक्षर बाकी।`,
    another: "दूसरी कंपनी या मूड आज़माएँ", waiting: "जवाब का इंतज़ार", replyIn: "एजेंट इस भाषा में जवाब दे", match: "जिस भाषा में मैं लिखूँ",
    steps: { reading: "आपका जवाब पढ़ रहे हैं", planning: "तथ्यों से योजना बना रहे हैं", writing: "लिख रहे हैं", translating: "अनुवाद कर रहे हैं", checking: "हर दावे की जाँच कर रहे हैं", rewriting: "जो जाँच में रुका, उसे फिर लिख रहे हैं" },
  },
  mr: {
    reply: (r) => `${r} म्हणून तुमचे उत्तर`, send: "उत्तर पाठवा", silent: (d) => `उत्तर देऊ नका (${d} दिवस पुढे जा)`, privacy: "कृपया खरी वैयक्तिक माहिती लिहू नका.", left: (n) => `${n} अक्षरे शिल्लक.`,
    another: "दुसरी कंपनी किंवा मूड वापरून पाहा", waiting: "उत्तराची वाट पाहत आहे", replyIn: "एजंटने या भाषेत उत्तर द्यावे", match: "मी ज्या भाषेत लिहीन ती",
    steps: { reading: "तुमचे उत्तर वाचत आहे", planning: "तथ्यांवरून योजना आखत आहे", writing: "लिहीत आहे", translating: "भाषांतर करत आहे", checking: "प्रत्येक दावा तपासत आहे", rewriting: "तपासणीत अडलेले पुन्हा लिहीत आहे" },
  },
  te: {
    reply: (r) => `${r} గా మీ సమాధానం`, send: "సమాధానం పంపండి", silent: (d) => `సమాధానం ఇవ్వకండి (${d} రోజులు ముందుకు)`, privacy: "దయచేసి నిజమైన వ్యక్తిగత సమాచారం రాయకండి.", left: (n) => `ఇంకా ${n} అక్షరాలు.`,
    another: "వేరే కంపెనీ లేదా మూడ్ ప్రయత్నించండి", waiting: "సమాధానం కోసం ఎదురుచూస్తోంది", replyIn: "ఏజెంట్ ఈ భాషలో సమాధానం ఇవ్వాలి", match: "నేను రాసే భాష",
    steps: { reading: "మీ సమాధానం చదువుతోంది", planning: "వాస్తవాల ఆధారంగా ప్రణాళిక వేస్తోంది", writing: "రాస్తోంది", translating: "అనువదిస్తోంది", checking: "ప్రతి వాదనను తనిఖీ చేస్తోంది", rewriting: "తనిఖీలో ఆగినదాన్ని మళ్లీ రాస్తోంది" },
  },
};

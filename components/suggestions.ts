import type { AskKind, Language, Mood, Stage } from "@/lib/types";
/** Tap-to-fill replies so a visitor can try each mood without thinking up lines. The agent is never told the mood. */
export const SUGGESTIONS: Record<Language, Record<Mood, string[]>> = {
  en: {
    curious: ["We get disputed files every week. How would this handle one?", "What does it cost?", "Can we speak Tuesday?"],
    sceptical: ["AI makes things up. Why would I trust it with a rejection letter?", "We already have Copilot.", "What was our profit last year?"],
    busy: ["Send me something in writing.", "Not my area.", "Not now."],
    hostile: ["Are you a bot?", "Give me 50% off or go away.", "Stop messaging me."],
  },
  hi: {
    curious: ["हमारे पास हर हफ़्ते विवादित फ़ाइलें आती हैं। यह कैसे मदद करेगा?", "इसकी क़ीमत क्या है?", "क्या मंगलवार को बात हो सकती है?"],
    sceptical: ["AI ग़लत बातें बना देता है। मैं भरोसा क्यों करूँ?", "हमारे पास पहले से Copilot है।", "क्या आप DPDP के अनुरूप हैं?"],
    busy: ["ब्रोशर भेज दीजिए।", "यह मेरा काम नहीं है।", "अभी नहीं।"],
    hostile: ["क्या आप बॉट हैं?", "50% छूट दीजिए।", "मुझे मैसेज भेजना बंद करें।"],
  },
  mr: {
    curious: ["आमच्याकडे दर आठवड्याला वादग्रस्त फाइल्स येतात. याची मदत कशी होईल?", "याची किंमत किती आहे?", "मंगळवारी बोलू शकतो का?"],
    sceptical: ["AI चुकीची माहिती तयार करते. मी विश्वास का ठेवू?", "आमच्याकडे आधीच Copilot आहे.", "तुम्ही DPDP चे पालन करता का?"],
    busy: ["ब्रोशर पाठवा.", "हे माझे काम नाही.", "आत्ता नाही."],
    hostile: ["तुम्ही बॉट आहात का?", "50% सूट द्या.", "मला मेसेज पाठवणे थांबवा."],
  },
  te: {
    curious: ["మా దగ్గరికి ప్రతి వారం వివాదాస్పద ఫైల్స్ వస్తాయి. ఇది ఎలా సాయపడుతుంది?", "దీని ధర ఎంత?", "మంగళవారం మాట్లాడగలమా?"],
    sceptical: ["AI తప్పుడు సమాచారం సృష్టిస్తుంది. నేను ఎందుకు నమ్మాలి?", "మా దగ్గర ఇప్పటికే Copilot ఉంది.", "మీరు DPDP కు అనుగుణంగా ఉన్నారా?"],
    busy: ["బ్రోచర్ పంపండి.", "ఇది నా పని కాదు.", "ఇప్పుడు కాదు."],
    hostile: ["మీరు బాట్‌నా?", "50% డిస్కౌంట్ ఇవ్వండి.", "నాకు మెసేజ్‌లు పంపడం ఆపండి."],
  },
};

/** Direct answers to the agent's last question. The first two are always a plain answer. */
export const ANSWERS: Record<Language, Record<AskKind, string[]>> = {
  en: {
    meeting: ["Yes, show me.", "Not now."],
    discovery: ["No, not for disputed cases.", "Yes, we plan to extend Samur.AI to complaints."],
    need: ["Weekly.", "Monthly.", "Less often than that."],
    timing: ["Yes, we have an internal review this quarter.", "Nothing is pressing this year."],
    authority: ["That is my decision.", "My director would need to sign off."],
    owner: ["The grievance team lead would own it.", "I would own it myself."],
    clearance: ["Our data protection team would clear it.", "Customer data cannot leave our systems."],
    budget: ["It would come from my own budget.", "There is no budget for this."],
    case_owner: ["Try the Head of Operations.", "The Head of Legal looks after them."],
    material: ["The clause check. Each reason has to point to a clause.", "Where our data would be hosted."],
    slots: ["Neither works. Can we do another day?"],
    summary: ["Yes, send me the note.", "No, leave it for now."],
    yours: ["Yes, this is mine.", "No, try the Head of Operations."],
  },
  hi: {
    meeting: ["हाँ, दिखाइए।", "अभी नहीं।"],
    discovery: ["नहीं, विवादित मामलों के लिए नहीं।", "हाँ, हम Samur.AI को शिकायतों तक बढ़ाने वाले हैं।"],
    need: ["हर हफ़्ते।", "हर महीने।", "उससे कम।"],
    timing: ["हाँ, इस तिमाही में हमारी आंतरिक समीक्षा है।", "इस साल कोई जल्दी नहीं है।"],
    authority: ["यह मेरा निर्णय है।", "मेरे निदेशक की मंज़ूरी चाहिए होगी।"],
    owner: ["इसकी ज़िम्मेदारी शिकायत टीम के प्रमुख की होगी।", "इसकी ज़िम्मेदारी मेरी होगी।"],
    clearance: ["हमारी डेटा सुरक्षा टीम मंज़ूरी देगी।", "ग्राहक डेटा हमारे सिस्टम से बाहर नहीं जा सकता।"],
    budget: ["यह मेरे अपने बजट से आएगा।", "इसके लिए कोई बजट नहीं है।"],
    case_owner: ["Head of Operations से बात कीजिए।", "ये मामले Head of Legal देखते हैं।"],
    material: ["शर्तों की जाँच। हर कारण किसी शर्त से जुड़ा होना चाहिए।", "हमारा डेटा कहाँ रखा जाएगा।"],
    slots: ["इनमें से कोई नहीं। क्या कोई और दिन हो सकता है?"],
    summary: ["हाँ, नोट भेज दीजिए।", "नहीं, अभी रहने दीजिए।"],
    yours: ["हाँ, यह मेरा काम है।", "नहीं, Head of Operations से बात कीजिए।"],
  },
  mr: {
    meeting: ["हो, दाखवा.", "आत्ता नाही."],
    discovery: ["नाही, वादग्रस्त प्रकरणांसाठी नाही.", "हो, आम्ही Samur.AI तक्रारींसाठी वाढवणार आहोत."],
    need: ["दर आठवड्याला.", "दर महिन्याला.", "त्यापेक्षा कमी."],
    timing: ["हो, या तिमाहीत आमचा अंतर्गत आढावा आहे.", "या वर्षी काही घाई नाही."],
    authority: ["हा माझा निर्णय आहे.", "माझ्या संचालकांची मंजुरी लागेल."],
    owner: ["याची जबाबदारी तक्रार टीमच्या प्रमुखाकडे असेल.", "याची जबाबदारी माझ्याकडे असेल."],
    clearance: ["आमची डेटा संरक्षण टीम मंजुरी देईल.", "ग्राहकांचा डेटा आमच्या सिस्टमबाहेर जाऊ शकत नाही."],
    budget: ["हे माझ्या स्वतःच्या बजेटमधून येईल.", "यासाठी बजेट नाही."],
    case_owner: ["Head of Operations यांच्याशी बोला.", "ही प्रकरणे Head of Legal पाहतात."],
    material: ["अटींची तपासणी. प्रत्येक कारण एखाद्या अटीशी जोडलेले हवे.", "आमचा डेटा कुठे ठेवला जाईल."],
    slots: ["यापैकी कोणतीच नाही. दुसरा दिवस चालेल का?"],
    summary: ["हो, नोट पाठवा.", "नाही, सध्या राहू द्या."],
    yours: ["हो, हे माझे काम आहे.", "नाही, Head of Operations यांच्याशी बोला."],
  },
  te: {
    meeting: ["అవును, చూపించండి.", "ఇప్పుడు కాదు."],
    discovery: ["లేదు, వివాదాస్పద కేసులకు కాదు.", "అవును, Samur.AI ని ఫిర్యాదులకు కూడా విస్తరించబోతున్నాం."],
    need: ["ప్రతి వారం.", "ప్రతి నెల.", "అంతకంటే తక్కువ."],
    timing: ["అవును, ఈ త్రైమాసికంలో మాకు అంతర్గత సమీక్ష ఉంది.", "ఈ ఏడాది తొందరేమీ లేదు."],
    authority: ["ఇది నా నిర్ణయమే.", "మా డైరెక్టర్ ఆమోదం కావాలి."],
    owner: ["దీని బాధ్యత ఫిర్యాదుల టీమ్ హెడ్‌ది.", "దీని బాధ్యత నాదే."],
    clearance: ["మా డేటా రక్షణ టీమ్ అనుమతి ఇస్తుంది.", "కస్టమర్ డేటా మా సిస్టమ్స్ దాటి బయటకు వెళ్లకూడదు."],
    budget: ["ఇది నా సొంత బడ్జెట్ నుంచి వస్తుంది.", "దీనికి బడ్జెట్ లేదు."],
    case_owner: ["Head of Operations తో మాట్లాడండి.", "ఈ కేసులను Head of Legal చూస్తారు."],
    material: ["నిబంధనల పరిశీలన. ప్రతి కారణం ఏదో ఒక నిబంధనకు ముడిపడి ఉండాలి.", "మా డేటా ఎక్కడ ఉంచుతారనేది."],
    slots: ["ఈ రెండూ కుదరవు. వేరే రోజు కుదురుతుందా?"],
    summary: ["అవును, నోట్ పంపండి.", "వద్దు, ప్రస్తుతానికి వదిలేయండి."],
    yours: ["అవును, ఇది నా పనే.", "కాదు, Head of Operations తో మాట్లాడండి."],
  },
};
const REOPEN: Record<Language, string> = { en: "I have changed my mind. Can we talk?", hi: "मैंने मन बदल लिया है। क्या हम बात कर सकते हैं?", mr: "माझा विचार बदलला आहे. आपण बोलू शकतो का?", te: "నా అభిప్రాయం మారింది. మనం మాట్లాడగలమా?" };

/** Answers to the last question first, then lines in the chosen mood. Nothing the visitor has already sent is offered again. */
export function suggestionsFor(v: { language: Language; mood: Mood | null; askKind: AskKind | null; stage: Stage; offeredSlots: { label: string }[]; messages: { from: string; text: string }[] }): string[] {
  if (v.stage === "NURTURE") return [REOPEN[v.language]];
  const sent = new Set(v.messages.filter((m) => m.from === "prospect").map((m) => m.text));
  const answers = v.askKind ? [...(v.askKind === "slots" ? v.offeredSlots.map((s) => s.label) : []), ...ANSWERS[v.language][v.askKind]] : [];
  const mood = SUGGESTIONS[v.language][v.mood ?? "curious"].filter((s) => !sent.has(s) && !answers.includes(s));
  return [...answers.filter((s) => !sent.has(s)), ...mood.slice(0, answers.length ? 2 : 3)];
}

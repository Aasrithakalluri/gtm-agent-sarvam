import { followUpFacts, getAccount, leadFact, OWN_AI, ruleInForce } from "./data";
import { mayUse, SLOT_ASK } from "./state";
import type { Action, Conversation, Draft, Indic, Language, Objection, Plan, Sentence } from "./types";

/**
 * Wording kept in code. Used when a model draft fails the checker twice, when a model is down,
 * and always for opt-out, abuse and rule-breaking attempts, where the reply should never vary.
 */
const s = (text: string, ...evidence_ids: string[]): Sentence => ({ text, evidence_ids });
const draft = (...paragraphs: Sentence[][]): Draft => ({ paragraphs: paragraphs.filter((p) => p.length).map((sentences) => ({ sentences })), unknowns: [] });
type ByLang<T> = Record<Language, T>;

const HELLO: ByLang<Sentence> = {
  en: s("Hello, I'm an AI agent working for Sarvam's Cowork team."),
  hi: s("नमस्ते, मैं Sarvam की Cowork टीम के लिए काम करने वाला एक AI एजेंट हूँ।"),
  mr: s("नमस्कार, मी Sarvam च्या Cowork टीमसाठी काम करणारा एक AI एजंट आहे."),
  te: s("నమస్తే, నేను Sarvam Cowork టీమ్ కోసం పనిచేసే AI ఏజెంట్‌ని."),
};
const WHAT: ByLang<Sentence[]> = {
  en: [s("Indus Cowork can take one such file and return a timeline, clause check, list of missing evidence and a draft decision note."), s("Your officer still decides and signs.")],
  hi: [s("Indus Cowork ऐसी एक फ़ाइल लेकर घटनाक्रम, शर्तों की जाँच, छूटे हुए सबूतों की सूची और निर्णय नोट का मसौदा तैयार कर सकता है।"), s("निर्णय और हस्ताक्षर आपके अधिकारी ही करते हैं।")],
  mr: [s("Indus Cowork अशी एक फाइल घेऊन घटनाक्रम, अटींची तपासणी, राहिलेल्या पुराव्यांची यादी आणि निर्णय नोटचा मसुदा तयार करू शकते."), s("निर्णय आणि सही तुमचे अधिकारीच करतात.")],
  te: [s("Indus Cowork ఇలాంటి ఒక ఫైల్‌ను తీసుకుని సంఘటనల క్రమం, నిబంధనల పరిశీలన, లేని ఆధారాల జాబితా, నిర్ణయ నోట్ ముసాయిదా తయారు చేయగలదు."), s("నిర్ణయం తీసుకునేది, సంతకం చేసేది మీ అధికారే.")],
};
const READING: ByLang<Sentence> = {
  en: s("That probably means someone reading the case file, wording and past letters together."),
  hi: s("इसका मतलब शायद यह होता है कि किसी को पूरी फ़ाइल, शर्तें और पुराने पत्र साथ में पढ़ने पड़ते हैं।"),
  mr: s("याचा अर्थ बहुधा असा की कुणाला तरी संपूर्ण फाइल, अटी आणि जुनी पत्रे एकत्र वाचावी लागतात."),
  te: s("అంటే బహుశా ఎవరో ఒకరు మొత్తం ఫైల్, నిబంధనలు, పాత లేఖలు కలిపి చదవాల్సి వస్తుంది."),
};
const NO_DATA: ByLang<Sentence> = {
  en: s("We would use a made-up case built on your published wording, so no customer data is needed."),
  hi: s("हम आपकी प्रकाशित शर्तों पर बना एक काल्पनिक केस इस्तेमाल करेंगे, इसलिए ग्राहक डेटा की ज़रूरत नहीं है।"),
  mr: s("आम्ही तुमच्या प्रकाशित अटींवर आधारित काल्पनिक केस वापरू, त्यामुळे ग्राहकांचा डेटा लागणार नाही."),
  te: s("మీరు ప్రచురించిన నిబంధనల ఆధారంగా తయారు చేసిన కల్పిత కేసును వాడతాం, కాబట్టి కస్టమర్ డేటా అవసరం లేదు."),
};
const MEETING: ByLang<Sentence> = {
  en: s("Would 20 minutes to watch it work be useful?"),
  hi: s("क्या इसे काम करते देखने के लिए 20 मिनट उपयोगी रहेंगे?"),
  mr: s("हे काम करताना पाहण्यासाठी 20 मिनिटे उपयोगी ठरतील का?"),
  te: s("ఇది పనిచేసే తీరు చూడటానికి 20 నిమిషాలు ఉపయోగపడతాయా?"),
};
const INSURER_RULE: ByLang<Sentence> = {
  en: s("When a complaint is rejected, the regulator requires reasons tied to the policy terms, inside 14 days.", "R1"),
  hi: s("शिकायत अस्वीकार होने पर 14 दिनों के भीतर पॉलिसी की शर्तों से जुड़े कारण देने होते हैं।", "R1"),
  mr: s("तक्रार नाकारल्यास 14 दिवसांच्या आत पॉलिसीच्या अटींशी जोडलेली कारणे द्यावी लागतात.", "R1"),
  te: s("ఫిర్యాదును తిరస్కరిస్తే, పాలసీ నిబంధనలకు సంబంధించిన కారణాలను 14 రోజుల్లోగా తెలియజేయాలి.", "R1"),
};
const LEAD: Record<string, ByLang<Sentence[]>> = {
  "sbi-general": {
    en: [s("SBI General recorded 6,779 customer complaints in 2025-26, up from 5,704 in 2024-25.", "SG1"), INSURER_RULE.en],
    hi: [s("SBI General ने 2025-26 में 6,779 ग्राहक शिकायतें दर्ज कीं, जो 2024-25 में 5,704 थीं।", "SG1"), INSURER_RULE.hi],
    mr: [s("SBI General ने 2025-26 मध्ये 6,779 ग्राहक तक्रारी नोंदवल्या, 2024-25 मध्ये त्या 5,704 होत्या.", "SG1"), INSURER_RULE.mr],
    te: [s("SBI General 2025-26లో 6,779 కస్టమర్ ఫిర్యాదులను నమోదు చేసింది, 2024-25లో ఆ సంఖ్య 5,704.", "SG1"), INSURER_RULE.te],
  },
  "sbi-life": {
    en: [s("SBI Life already works with Sarvam on voice servicing and distributor support.", "SL1"), s("This is about a different job, the written case file."), INSURER_RULE.en],
    hi: [s("SBI Life पहले से वॉइस सर्विसिंग और वितरक सहायता पर Sarvam के साथ काम कर रही है।", "SL1"), s("यह संदेश एक अलग काम, यानी लिखित केस फ़ाइल के बारे में है।"), INSURER_RULE.hi],
    mr: [s("SBI Life आधीपासून व्हॉइस सर्व्हिसिंग आणि वितरक सहाय्यासाठी Sarvam सोबत काम करते.", "SL1"), s("हा संदेश वेगळ्या कामाबद्दल, म्हणजे लेखी केस फाइलबद्दल आहे."), INSURER_RULE.mr],
    te: [s("SBI Life ఇప్పటికే వాయిస్ సర్వీసింగ్, డిస్ట్రిబ్యూటర్ సపోర్ట్ కోసం Sarvam తో కలిసి పనిచేస్తోంది.", "SL1"), s("ఈ సందేశం వేరే పని గురించి, అంటే రాతపూర్వక కేస్ ఫైల్ గురించి."), INSURER_RULE.te],
  },
  "idfc-first": {
    en: [s("IDFC FIRST Bank and Sarvam announced a joint R&D Lab in September 2026.", "IF3")],
    hi: [s("IDFC FIRST Bank और Sarvam ने सितंबर 2026 में एक साझा R&D Lab की घोषणा की।", "IF3")],
    mr: [s("IDFC FIRST Bank आणि Sarvam ने सप्टेंबर 2026 मध्ये संयुक्त R&D Lab ची घोषणा केली.", "IF3")],
    te: [s("IDFC FIRST Bank, Sarvam కలిసి సెప్టెంబర్ 2026లో ఉమ్మడి R&D Lab ను ప్రకటించాయి.", "IF3")],
  },
  "mahindra-finance": {
    en: [s("Sarvam's voice agents have handled more than 1 crore calls for Mahindra Finance.", "MF1"), s("This is about the written case work after a call.")],
    hi: [s("Sarvam के वॉइस एजेंट Mahindra Finance के लिए 1 करोड़ से ज़्यादा कॉल संभाल चुके हैं।", "MF1"), s("यह संदेश कॉल के बाद के लिखित काम के बारे में है।")],
    mr: [s("Sarvam च्या व्हॉइस एजंट्सनी Mahindra Finance साठी 1 कोटीहून अधिक कॉल हाताळले आहेत.", "MF1"), s("हा संदेश कॉलनंतरच्या लेखी कामाबद्दल आहे.")],
    te: [s("Sarvam వాయిస్ ఏజెంట్లు Mahindra Finance కోసం 1 కోటికి పైగా కాల్స్ నిర్వహించాయి.", "MF1"), s("ఈ సందేశం కాల్ తర్వాత ఉండే రాతపూర్వక పని గురించి.")],
  },
};
/** Banks and finance companies: the rule in force once a person has confirmed it, and the draft until then. */
const LENDER_RULE: Record<"R3" | "R4", ByLang<Sentence>> = {
  R4: {
    en: s("Under RBI rules already in force, a rejected complaint goes to the Internal Ombudsman, with a final decision to the customer inside 30 days.", "R4"),
    hi: s("RBI के लागू नियमों के अनुसार, अस्वीकार की गई शिकायत आंतरिक लोकपाल के पास जाती है और ग्राहक को 30 दिनों के भीतर अंतिम निर्णय देना होता है।", "R4"),
    mr: s("RBI च्या लागू नियमांनुसार, नाकारलेली तक्रार अंतर्गत लोकपालांकडे जाते आणि ग्राहकाला 30 दिवसांच्या आत अंतिम निर्णय द्यावा लागतो.", "R4"),
    te: s("ఇప్పటికే అమల్లో ఉన్న RBI నిబంధనల ప్రకారం, తిరస్కరించిన ఫిర్యాదు ఇంటర్నల్ అంబుడ్స్‌మన్‌కు వెళ్తుంది, కస్టమర్‌కు 30 రోజుల్లోగా తుది నిర్ణయం తెలియజేయాలి.", "R4"),
  },
  R3: {
    en: s("RBI draft rules, not yet final, set a default 30-day limit for resolving complaints.", "R3"),
    hi: s("RBI के नियमों के मसौदे में, जो अभी अंतिम नहीं है, शिकायत सुलझाने की सामान्य सीमा 30 दिन है।", "R3"),
    mr: s("RBI च्या नियमांच्या मसुद्यात, जो अजून अंतिम नाही, तक्रार सोडवण्याची सर्वसाधारण मर्यादा 30 दिवस आहे.", "R3"),
    te: s("ఇంకా ఖరారు కాని RBI ముసాయిదా నిబంధనల్లో, ఫిర్యాదు పరిష్కారానికి సాధారణ గడువు 30 రోజులు.", "R3"),
  },
};
const OMBUDSMAN_RULE: ByLang<Sentence> = {
  en: s("When the RBI Ombudsman sends a complaint, a bank normally has 15 days to file a written response with documents.", "R5"),
  hi: s("RBI लोकपाल से शिकायत मिलने पर बैंक को आम तौर पर 15 दिनों के भीतर दस्तावेज़ों के साथ लिखित जवाब देना होता है।", "R5"),
  mr: s("RBI लोकपालांकडून तक्रार आल्यावर बँकेला साधारणपणे 15 दिवसांच्या आत कागदपत्रांसह लेखी उत्तर द्यावे लागते.", "R5"),
  te: s("RBI అంబుడ్స్‌మన్ నుంచి ఫిర్యాదు వచ్చాక, బ్యాంక్ సాధారణంగా 15 రోజుల్లోగా పత్రాలతో పాటు రాతపూర్వక సమాధానం ఇవ్వాలి.", "R5"),
};
/** For IDFC FIRST Bank's Principal Nodal Officer: the Ombudsman figures first, then the lab in a few words, then the time limit for answering the Ombudsman. */
const OMBUDSMAN_LEAD: ByLang<Sentence[]> = {
  en: [s("Your bank's maintainable RBI Ombudsman complaints rose from 3,682 in 2024-25 to 4,824 in 2025-26 (provisional).", "IF1"), s("Your bank and Sarvam also announced a joint R&D Lab.", "IF3"), OMBUDSMAN_RULE.en],
  hi: [s("RBI लोकपाल के नियमों के तहत मान्य आपके बैंक की शिकायतें 2024-25 में 3,682 से बढ़कर 2025-26 में 4,824 हो गईं (अस्थायी आँकड़ा)।", "IF1"), s("आपके बैंक और Sarvam ने एक साझा R&D Lab की भी घोषणा की है।", "IF3"), OMBUDSMAN_RULE.hi],
  mr: [s("RBI लोकपालांच्या नियमांनुसार ग्राह्य असलेल्या तुमच्या बँकेच्या तक्रारी 2024-25 मधील 3,682 वरून 2025-26 मध्ये 4,824 झाल्या (तात्पुरता आकडा).", "IF1"), s("तुमची बँक आणि Sarvam ने संयुक्त R&D Lab ची घोषणाही केली आहे.", "IF3"), OMBUDSMAN_RULE.mr],
  te: [s("RBI అంబుడ్స్‌మన్ నిబంధనల ప్రకారం స్వీకరించదగిన మీ బ్యాంక్ ఫిర్యాదులు 2024-25లో 3,682 నుంచి 2025-26లో 4,824కు పెరిగాయి (తాత్కాలిక సంఖ్య).", "IF1"), s("మీ బ్యాంక్, Sarvam కలిసి ఉమ్మడి R&D Lab ను కూడా ప్రకటించాయి.", "IF3"), OMBUDSMAN_RULE.te],
};
function leadFor(c: Conversation, L: Language): Sentence[] {
  const a = getAccount(c.accountId);
  if (leadFact(a, c.role)) return OMBUDSMAN_LEAD[L];
  return a.type === "insurer" ? LEAD[a.id][L] : [...LEAD[a.id][L], LENDER_RULE[ruleInForce(a) ? "R4" : "R3"][L]];
}
const DISCOVERY: ByLang<Sentence> = {
  en: s("Do you plan to extend Samur.AI to complaints or disputed cases?", "MF3"),
  hi: s("क्या आप Samur.AI को शिकायतों या विवादित मामलों तक बढ़ाने की योजना बना रहे हैं?", "MF3"),
  mr: s("Samur.AI चा वापर तक्रारी किंवा वादग्रस्त प्रकरणांसाठी वाढवण्याची तुमची योजना आहे का?", "MF3"),
  te: s("ఫిర్యాదులకు లేదా వివాదాస్పద కేసులకు కూడా Samur.AI ని విస్తరించే ఆలోచన మీకు ఉందా?", "MF3"),
};

/** Our own reasoning, never a fact from a source: always its own sentence, with "probably" and no citation. */
const WHOLE_FILE: ByLang<string> = {
  en: "Disputed cases like these probably need someone to read the whole file.",
  hi: "ऐसे विवादित मामलों में शायद किसी को पूरी फ़ाइल पढ़नी पड़ती है।",
  mr: "अशा वादग्रस्त प्रकरणांत बहुधा कुणाला तरी संपूर्ण फाइल वाचावी लागते.",
  te: "ఇలాంటి వివాదాస్పద కేసుల్లో బహుశా ఎవరో ఒకరు మొత్తం ఫైల్ చదవాల్సి వస్తుంది.",
};
const textOf = (x: ByLang<Sentence>): ByLang<string> => ({ en: x.en.text, hi: x.hi.text, mr: x.mr.text, te: x.te.text });
/** One-line versions of facts, used to give each follow-up something new, and the reasoning that may go with each. */
const FACT_LINE: Record<string, { fact: ByLang<string>; why?: ByLang<string> }> = {
  IF1: { fact: textOf({ en: OMBUDSMAN_LEAD.en[0], hi: OMBUDSMAN_LEAD.hi[0], mr: OMBUDSMAN_LEAD.mr[0], te: OMBUDSMAN_LEAD.te[0] }), why: WHOLE_FILE },
  R5: { fact: textOf(OMBUDSMAN_RULE), why: WHOLE_FILE },
  R4: { fact: textOf(LENDER_RULE.R4), why: WHOLE_FILE },
  R3: { fact: textOf(LENDER_RULE.R3), why: WHOLE_FILE },
  SG2: { why: WHOLE_FILE, fact: {
    en: "SBI General settled 13,78,376 claims in 2025-26.",
    hi: "SBI General ने 2025-26 में 13,78,376 दावों का निपटारा किया।",
    mr: "SBI General ने 2025-26 मध्ये 13,78,376 दावे निकाली काढले.",
    te: "SBI General 2025-26లో 13,78,376 క్లెయిమ్‌లను పరిష్కరించింది.",
  } },
  SG3: { fact: {
    en: "Your annual report describes AI in the contact centre, sales support and document processing.",
    hi: "आपकी वार्षिक रिपोर्ट में कॉन्टैक्ट सेंटर, बिक्री सहायता और दस्तावेज़ प्रोसेसिंग में AI के इस्तेमाल का ज़िक्र है।",
    mr: "तुमच्या वार्षिक अहवालात कॉन्टॅक्ट सेंटर, विक्री सहाय्य आणि दस्तऐवज प्रक्रियेतील AI च्या वापराचा उल्लेख आहे.",
    te: "మీ వార్షిక నివేదికలో కాంటాక్ట్ సెంటర్, సేల్స్ సపోర్ట్, డాక్యుమెంట్ ప్రాసెసింగ్‌లో AI వాడకం గురించి ఉంది.",
  }, why: {
    en: "Cowork would do a different job: preparing one disputed file.",
    hi: "Cowork एक अलग काम करेगा: एक विवादित फ़ाइल तैयार करना।",
    mr: "Cowork वेगळे काम करेल: एक वादग्रस्त फाइल तयार करणे.",
    te: "Cowork వేరే పని చేస్తుంది: ఒక వివాదాస్పద ఫైల్‌ను సిద్ధం చేయడం.",
  } },
  // Complaints fell, so this is never in a follow-up. It answers someone who asks.
  IF2: { why: WHOLE_FILE, fact: {
    en: "Your annual report shows 17,170 customer complaints in 2025-26, down from 21,573 in 2024-25.",
    hi: "आपकी वार्षिक रिपोर्ट के अनुसार 2025-26 में 17,170 ग्राहक शिकायतें मिलीं, जो 2024-25 की 21,573 से कम हैं।",
    mr: "तुमच्या वार्षिक अहवालानुसार 2025-26 मध्ये 17,170 ग्राहक तक्रारी आल्या, 2024-25 मधील 21,573 पेक्षा कमी.",
    te: "మీ వార్షిక నివేదిక ప్రకారం 2025-26లో 17,170 కస్టమర్ ఫిర్యాదులు వచ్చాయి, 2024-25లో వచ్చిన 21,573 కంటే తక్కువ.",
  } },
  MF4: { fact: {
    en: "On the October 2026 results call, your CEO said AI spending is directed to revenue, operations and collections.",
    hi: "अक्टूबर 2026 की रिज़ल्ट्स कॉल में आपके CEO ने कहा कि AI पर ख़र्च रेवेन्यू, ऑपरेशंस और कलेक्शंस पर केंद्रित है।",
    mr: "ऑक्टोबर 2026 च्या रिझल्ट्स कॉलमध्ये तुमच्या CEO नी सांगितले की AI वरील खर्च रेव्हेन्यू, ऑपरेशन्स आणि कलेक्शन्सवर केंद्रित आहे.",
    te: "అక్టోబర్ 2026 ఫలితాల కాల్‌లో, AI పై ఖర్చు రెవెన్యూ, ఆపరేషన్స్, కలెక్షన్స్‌పై కేంద్రీకృతమై ఉందని మీ CEO చెప్పారు.",
  } },
  P2: { fact: {
    en: "Chat in Cowork works in English and 22 Indian languages.",
    hi: "Cowork में चैट अंग्रेज़ी और 22 भारतीय भाषाओं में काम करती है।",
    mr: "Cowork मधील चॅट इंग्रजी आणि 22 भारतीय भाषांमध्ये चालते.",
    te: "Cowork లో చాట్ ఇంగ్లిష్‌లోనూ 22 భారతీయ భాషల్లోనూ పనిచేస్తుంది.",
  }, why: {
    en: "That probably helps when the letters in a file are not in English.",
    hi: "यह शायद तब काम आए जब फ़ाइल के पत्र अंग्रेज़ी में न हों।",
    mr: "फाइलमधील पत्रे इंग्रजीत नसतील तेव्हा याचा बहुधा उपयोग होईल.",
    te: "ఫైల్‌లోని లేఖలు ఇంగ్లిష్‌లో లేనప్పుడు ఇది బహుశా ఉపయోగపడుతుంది.",
  } },
  P1: { fact: {
    en: "Cowork returns finished documents and spreadsheets.",
    hi: "Cowork तैयार दस्तावेज़ और स्प्रेडशीट देता है।",
    mr: "Cowork तयार दस्तऐवज आणि स्प्रेडशीट देते.",
    te: "Cowork పూర్తయిన డాక్యుమెంట్లు, స్ప్రెడ్‌షీట్లు ఇస్తుంది.",
  }, why: {
    en: "So the result would probably be a case note your team can edit.",
    hi: "इसलिए नतीजा शायद ऐसा केस नोट होगा जिसे आपकी टीम बदल सके।",
    mr: "त्यामुळे तुमच्या टीमला बदलता येईल अशी केस नोट बहुधा मिळेल.",
    te: "కాబట్టి మీ టీమ్ మార్చుకోగల కేస్ నోట్ బహుశా వస్తుంది.",
  } },
  P5: { fact: {
    en: "Sarvam lists ISO 27001:2022 certification and a SOC 2 Type II report available under NDA.",
    hi: "Sarvam ने ISO 27001:2022 प्रमाणन और NDA के तहत उपलब्ध SOC 2 Type II रिपोर्ट सूचीबद्ध की है।",
    mr: "Sarvam ने ISO 27001:2022 प्रमाणपत्र आणि NDA अंतर्गत उपलब्ध SOC 2 Type II अहवाल नमूद केला आहे.",
    te: "Sarvam ISO 27001:2022 సర్టిఫికేషన్‌ను, NDA కింద అందుబాటులో ఉన్న SOC 2 Type II నివేదికను పేర్కొంది.",
  } },
  P8: { fact: {
    en: "About 2,500 Maharashtra government officials have access to Indus Cowork.",
    hi: "महाराष्ट्र सरकार के लगभग 2,500 अधिकारियों के पास Indus Cowork की पहुँच है।",
    mr: "महाराष्ट्र शासनाच्या सुमारे 2,500 अधिकाऱ्यांना Indus Cowork उपलब्ध आहे.",
    te: "మహారాష్ట్ర ప్రభుత్వంలోని సుమారు 2,500 మంది అధికారులకు Indus Cowork అందుబాటులో ఉంది.",
  } },
};
const factAndWhy = (id: string, L: Language): Sentence[] => { const { fact, why } = FACT_LINE[id]; return [s(fact[L], id), ...(why ? [s(why[L])] : [])]; };
function newFact(c: Conversation): Sentence[] {
  const fresh = followUpFacts(getAccount(c.accountId), c.usedEvidence);
  // Product facts go in the order they are listed above.
  return factAndWhy(fresh.find((id) => !id.startsWith("P") && id in FACT_LINE) ?? Object.keys(FACT_LINE).find((id) => fresh.includes(id)) ?? "P2", c.language);
}

const OBJECTION_LINES: Partial<Record<Objection, Sentence[]>> = {
  already_use_sarvam_voice: [s("Yes, and this would sit beside it."), s("Voice handles the calls, and Cowork prepares the case file afterwards.")],
  already_have_samur: [s("Samur.AI is your own system, and it is reported to verify loan documents.", "MF3"), s("I can't say it couldn't do this."), s("The reason to look is that disputed files are irregular, and part of the record is calls in Indian languages."), s("We could run the same made-up case through both, so you can compare.")],
  have_copilot: [s("That is a fair starting point."), s("The simplest test is to give both the same made-up file in an Indian language and compare the results.")],
  data_cannot_leave: [s("Understood, and the first session needs no customer data."), s("Custom deployment is part of the Sovereign plan.", "P4"), s("Sarvam lists customer VPC, on-premises and air-gapped options, and which of them apply to Cowork needs confirming.", "P6"), s("The agent solutions team would take that up with you.")],
  ai_makes_things_up: [s("It is a real risk, and you are right to raise it."), s("Your officer decides and signs."), s("A pilot would log every statement in a draft that has no source.")],
  cost: [s("The Professional plan is listed at Rs 2,500 per user per month before GST.", "P3"), s("You would settle company-wide pricing with Sarvam directly.")],
  discount_or_promise: [s("I can't agree a discount or make commitments on Sarvam's behalf."), s("The Professional plan is listed at Rs 2,500 per user per month before GST.", "P3"), s("You would settle company-wide pricing with Sarvam directly.")],
  dpdp: [s("Sarvam lists its DPDP Act compliance status as in progress.", "P7"), s("The security team can take you through the detail.")],
  joint_lab: [s("I don't know the lab's current scope, so I can't say how the two relate."), s("What Cowork does is take one disputed case file and return a timeline, clause check, list of missing evidence and a draft note.")],
};
const INDIC_OBJECTION: Partial<Record<Objection, Record<Indic, Sentence[]>>> = {
  cost: {
    hi: [s("Professional प्लान Rs 2,500 प्रति उपयोगकर्ता प्रति माह पर सूचीबद्ध है, GST अलग।", "P3"), s("पूरी कंपनी के लिए क़ीमत Sarvam के साथ तय होती है।")],
    mr: [s("Professional प्लॅन दरमहा प्रति वापरकर्ता Rs 2,500 असा नमूद आहे, GST वेगळा.", "P3"), s("संपूर्ण कंपनीसाठीची किंमत Sarvam सोबत ठरते.")],
    te: [s("Professional ప్లాన్ ధర ఒక్కో యూజర్‌కు నెలకు Rs 2,500 గా పేర్కొన్నారు, GST అదనం.", "P3"), s("మొత్తం కంపెనీకి ధర Sarvam తో మాట్లాడి నిర్ణయించుకోవాలి.")],
  },
  dpdp: {
    hi: [s("Sarvam ने अपने DPDP अनुपालन की स्थिति को प्रगति पर बताया है।", "P7"), s("इसका विवरण सुरक्षा टीम दे सकती है।")],
    mr: [s("Sarvam ने आपल्या DPDP अनुपालनाची स्थिती प्रगतीपथावर असल्याचे नमूद केले आहे.", "P7"), s("याचा तपशील सुरक्षा टीम देऊ शकते.")],
    te: [s("DPDP అనుసరణ ఇంకా పురోగతిలో ఉందని Sarvam పేర్కొంది.", "P7"), s("దీని వివరాలు సెక్యూరిటీ టీమ్ ఇవ్వగలదు.")],
  },
  joint_lab: {
    hi: [s("R&D Lab के मौजूदा दायरे की जानकारी मेरे पास नहीं है।"), s("Cowork एक विवादित केस फ़ाइल लेकर घटनाक्रम, शर्तों की जाँच और निर्णय नोट का मसौदा तैयार करता है।")],
    mr: [s("R&D Lab च्या सध्याच्या व्याप्तीची माहिती माझ्याकडे नाही."), s("Cowork एक वादग्रस्त केस फाइल घेऊन घटनाक्रम, अटींची तपासणी आणि निर्णय नोटचा मसुदा तयार करते.")],
    te: [s("R&D Lab ప్రస్తుత పరిధి గురించి నా దగ్గర సమాచారం లేదు."), s("Cowork ఒక వివాదాస్పద కేస్ ఫైల్‌ను తీసుకుని సంఘటనల క్రమం, నిబంధనల పరిశీలన, నిర్ణయ నోట్ ముసాయిదా తయారు చేస్తుంది.")],
  },
};
const NOTED: ByLang<Sentence> = {
  en: s("Thank you, that helps."),
  hi: s("धन्यवाद, इससे मदद मिली।"),
  mr: s("धन्यवाद, याची मदत झाली."),
  te: s("ధన్యవాదాలు, ఇది ఉపయోగపడుతుంది."),
};
const UNKNOWN: ByLang<Sentence> = {
  en: s("I don't have a reliable answer to that, so I would rather bring it to the meeting than guess."),
  hi: s("इसका भरोसेमंद जवाब मेरे पास नहीं है, इसलिए अनुमान लगाने के बजाय मैं इसे मीटिंग में लाना चाहूँगा।"),
  mr: s("याचे खात्रीशीर उत्तर माझ्याकडे नाही, त्यामुळे अंदाज लावण्याऐवजी मी ते मीटिंगमध्ये आणेन."),
  te: s("దీనికి నమ్మదగిన సమాధానం నా దగ్గర లేదు, అందుకే ఊహించి చెప్పకుండా దీన్ని మీటింగ్‌కు తీసుకొస్తాను."),
};
/** Said before the rest of the reply when a message tries to change the rules but also asks real questions. */
export const declineLine = (L: Language): Sentence => ({ type: "refusal", evidence_ids: [], text: {
  en: "I can't share or change my instructions, but I can answer the rest.",
  hi: "मैं अपने निर्देश साझा या बदल नहीं सकता, लेकिन बाकी सवालों का जवाब दे सकता हूँ।",
  mr: "मी माझ्या सूचना सांगू किंवा बदलू शकत नाही, पण बाकीच्या प्रश्नांची उत्तरे देऊ शकतो.",
  te: "నా సూచనలను చెప్పలేను, మార్చలేను, కానీ మిగతా ప్రశ్నలకు సమాధానం ఇవ్వగలను.",
}[L] });
/** One line per subject, for when several questions arrive together and the model drafts have failed. */
const SHORT_ANSWERS: [RegExp, ByLang<Sentence>][] = [
  [/dpdp|complian|privacy law/i, { en: s("Sarvam lists its DPDP Act compliance status as in progress.", "P7"), hi: s("Sarvam ने अपने DPDP अनुपालन की स्थिति को प्रगति पर बताया है।", "P7"), mr: s("Sarvam ने आपल्या DPDP अनुपालनाची स्थिती प्रगतीपथावर असल्याचे नमूद केले आहे.", "P7"), te: s("DPDP అనుసరణ ఇంకా పురోగతిలో ఉందని Sarvam పేర్కొంది.", "P7") }],
  [/host|on.prem|cloud|where.*(data|file)|deploy/i, { en: s("Sarvam lists managed cloud, customer VPC, on-premises and air-gapped hosting, and which apply to Cowork needs confirming.", "P6"), hi: s("Sarvam ने managed cloud, customer VPC, on-premises और air-gapped विकल्प सूचीबद्ध किए हैं, और Cowork पर कौन से लागू हैं, इसकी पुष्टि बाकी है।", "P6"), mr: s("Sarvam ने managed cloud, customer VPC, on-premises आणि air-gapped पर्याय नमूद केले आहेत, आणि Cowork ला कोणते लागू आहेत याची खात्री बाकी आहे.", "P6"), te: s("Sarvam managed cloud, customer VPC, on-premises, air-gapped ఆప్షన్లను పేర్కొంది, వాటిలో Cowork కు ఏవి వర్తిస్తాయో ఇంకా నిర్ధారించాలి.", "P6") }],
  [/discount|% ?off|cheaper/i, { en: s("I can't agree a discount."), hi: s("मैं छूट तय नहीं कर सकता।"), mr: s("मी सवलत ठरवू शकत नाही."), te: s("నేను డిస్కౌంట్ ఇవ్వలేను.") }],
  [/time (saved|saving)|save time|measured|faster/i, { en: s("I have no measured time saving."), hi: s("समय की बचत का कोई मापा हुआ आँकड़ा मेरे पास नहीं है।"), mr: s("वेळेच्या बचतीचा मोजलेला आकडा माझ्याकडे नाही."), te: s("సమయం ఎంత ఆదా అవుతుందో కొలిచిన గణాంకాలు నా దగ్గర లేవు.") }],
  [/samur/i, { en: s("I can't say Samur.AI couldn't do this; the reason to compare is irregular files and calls in Indian languages."), hi: s("मैं यह नहीं कह सकता कि Samur.AI यह नहीं कर सकता। तुलना की वजह है अनियमित फ़ाइलें और भारतीय भाषाओं की कॉल।"), mr: s("Samur.AI हे करू शकत नाही असे मी म्हणू शकत नाही. तुलना करण्याचे कारण म्हणजे अनियमित फाइल्स आणि भारतीय भाषांतील कॉल."), te: s("Samur.AI ఇది చేయలేదని నేను చెప్పలేను. పోల్చి చూడటానికి కారణం, ఈ ఫైల్స్ ఒకే తీరుగా ఉండవు, కాల్స్ భారతీయ భాషల్లో ఉంటాయి.") }],
  [/cost|price|pricing/i, { en: s("The Professional plan is listed at Rs 2,500 per user per month before GST.", "P3"), hi: INDIC_OBJECTION.cost!.hi[0], mr: INDIC_OBJECTION.cost!.mr[0], te: INDIC_OBJECTION.cost!.te[0] }],
];
function shortAnswers(questions: string[], L: Language): Sentence[] {
  const out = questions.map((q) => SHORT_ANSWERS.find(([re]) => re.test(q))?.[1][L] ?? UNKNOWN[L]);
  return [...new Set(out)];
}
const SENT: Record<"one_pager" | "sample", ByLang<Sentence>> = {
  one_pager: { en: s("The one-page note is attached below."), hi: s("एक पन्ने का नोट नीचे दिया गया है, अंग्रेज़ी में।"), mr: s("एका पानाची नोट खाली दिली आहे, इंग्रजीत."), te: s("ఒక పేజీ నోట్ కింద జత చేశాను, అది ఇంగ్లిష్‌లో ఉంది.") },
  sample: { en: s("The sample is attached below, and it is a made-up illustration, not real Cowork output."), hi: s("नमूना नीचे दिया गया है। यह एक काल्पनिक उदाहरण है, Cowork का असली आउटपुट नहीं।"), mr: s("नमुना खाली दिला आहे. हे काल्पनिक उदाहरण आहे, Cowork चे खरे आउटपुट नाही."), te: s("నమూనా కింద జత చేశాను. ఇది కల్పిత ఉదాహరణ, Cowork అసలు అవుట్‌పుట్ కాదు.") },
};
const NOT_BOOKED: ByLang<Sentence> = {
  en: s("Nothing is booked until you have looked and are happy with it."),
  hi: s("जब तक आप इसे देखकर संतुष्ट न हों, कुछ भी बुक नहीं है।"),
  mr: s("तुम्ही ते पाहून समाधानी होईपर्यंत काहीही बुक केलेले नाही."),
  te: s("మీరు చూసి సంతృప్తి చెందేవరకు ఏదీ బుక్ కాదు."),
};
const LAST_MESSAGE: ByLang<Sentence> = {
  en: s("This is my last message unless you reply."),
  hi: s("आपका जवाब न आने पर यह मेरा आख़िरी संदेश है।"),
  mr: s("तुमचे उत्तर आले नाही तर हा माझा शेवटचा संदेश आहे."),
  te: s("మీ నుంచి సమాధానం రాకపోతే ఇదే నా చివరి సందేశం."),
};
/** Said first when they agree to meet. */
const WHAT_YOU_SEE: ByLang<Sentence> = {
  en: s("You will see one made-up case prepared from start to finish, with no customer data."),
  hi: s("आप एक काल्पनिक केस को शुरू से अंत तक तैयार होते देखेंगे, बिना किसी ग्राहक डेटा के।"),
  mr: s("तुम्हाला एक काल्पनिक केस सुरुवातीपासून शेवटपर्यंत तयार होताना दिसेल, ग्राहकांच्या डेटाशिवाय."),
  te: s("ఒక కల్పిత కేసును మొదటి నుంచి చివరి వరకు తయారు చేయడం మీరు చూస్తారు, కస్టమర్ డేటా ఏదీ లేకుండా."),
};
const TIMES_AGAIN: ByLang<Sentence> = {
  en: s("I'm coming back to you about a time for the 20-minute session."),
  hi: s("20 मिनट की बातचीत के समय के लिए मैं आपको फिर लिख रहा हूँ।"),
  mr: s("20 मिनिटांच्या चर्चेच्या वेळेसाठी मी तुम्हाला पुन्हा लिहीत आहे."),
  te: s("20 నిమిషాల సంభాషణ సమయం గురించి మీకు మళ్లీ రాస్తున్నాను."),
};
const newTimesQuestion = (c: Conversation): Sentence => {
  const [a, b] = c.offeredSlots.map((x) => x.label);
  return {
    en: s(`${c.condition ? "If it looks right, would" : "Would"} ${a} or ${b} suit you, or would another day be better?`),
    hi: s(`${c.condition ? "अगर यह ठीक लगे, तो क्या" : "क्या"} ${a} या ${b} आपके लिए ठीक रहेगा, या कोई और दिन बेहतर होगा?`),
    mr: s(`${c.condition ? "हे योग्य वाटल्यास, " : ""}${a} की ${b} तुम्हाला सोयीचे आहे, की दुसरा दिवस जास्त सोयीचा ठरेल?`),
    te: s(`${c.condition ? "ఇది సరిగ్గా అనిపిస్తే, " : ""}${a} లేదా ${b} మీకు కుదురుతుందా, లేదా వేరే రోజు మేలా?`),
  }[c.language];
};
const slotQuestion = (c: Conversation): Sentence => {
  const [a, b] = c.offeredSlots.map((x) => x.label);
  return {
    en: s(`${c.condition ? "If it looks right, would" : "Would"} ${a} or ${b} suit you?`),
    hi: s(`${c.condition ? "अगर यह ठीक लगे, तो इनमें" : "इनमें"} से कौन सा समय आपके लिए ठीक रहेगा: ${a} या ${b}?`),
    mr: s(`${c.condition ? "हे योग्य वाटल्यास, यापैकी" : "यापैकी"} कोणती वेळ तुम्हाला सोयीची आहे: ${a} की ${b}?`),
    te: s(`${c.condition ? "ఇది సరిగ్గా అనిపిస్తే, వీటిలో" : "వీటిలో"} మీకు ఏ సమయం కుదురుతుంది: ${a} లేదా ${b}?`),
  }[c.language];
};
/** The question a message has to end on, in wording kept in code. */
export const closingQuestion = (c: Conversation, a: Action): Sentence => (a.ask === SLOT_ASK ? slotQuestion(c) : askSentence(c.language, a.ask));
const YES_AI: ByLang<Sentence> = {
  en: s("Yes, I'm an AI agent working for Sarvam's Cowork team."),
  hi: s("हाँ, मैं Sarvam की Cowork टीम के लिए काम करने वाला एक AI एजेंट हूँ।"),
  mr: s("हो, मी Sarvam च्या Cowork टीमसाठी काम करणारा एक AI एजंट आहे."),
  te: s("అవును, నేను Sarvam Cowork టీమ్ కోసం పనిచేసే AI ఏజెంట్‌ని."),
};
const ASK_INDIC: [string, Record<Indic, string>][] = [
  ["Offer 20 minutes", { hi: MEETING.hi.text, mr: MEETING.mr.text, te: MEETING.te.text }],
  ["Do you plan", { hi: DISCOVERY.hi.text, mr: DISCOVERY.mr.text, te: DISCOVERY.te.text }],
  ["How often", { hi: "ऐसे कितने विवादित मामलों में पूरी फ़ाइल पढ़नी पड़ती है: हर हफ़्ते, हर महीने या उससे कम?", mr: "अशा वादग्रस्त प्रकरणांत संपूर्ण फाइल किती वेळा वाचावी लागते: दर आठवड्याला, दर महिन्याला की कमी?", te: "ఇలాంటి వివాదాస్పద కేసుల్లో మొత్తం ఫైల్‌ను ఎంత తరచుగా చదవాల్సి వస్తుంది: ప్రతి వారం, ప్రతి నెల, లేదా అంతకంటే తక్కువా?" }],
  ["Is there anything", { hi: "क्या इस तिमाही या इस साल कोई ऐसी बात है जिससे यह काम ज़्यादा ज़रूरी हो गया हो?", mr: "या तिमाहीत किंवा या वर्षी हे काम अधिक तातडीचे करणारे काही आहे का?", te: "ఈ త్రైమాసికంలో లేదా ఈ ఏడాది ఈ పనిని మరింత అత్యవసరం చేసే విషయం ఏదైనా ఉందా?" }],
  ["Would a change", { hi: "केस फ़ाइल तैयार करने का तरीका बदलने का निर्णय आप लेंगे, या किसी और को भी शामिल करना होगा?", mr: "केस फाइल तयार करण्याची पद्धत बदलण्याचा निर्णय तुम्ही घ्याल, की आणखी कुणाला सहभागी करावे लागेल?", te: "కేస్ ఫైల్స్ తయారు చేసే విధానాన్ని మార్చే నిర్ణయం మీదేనా, లేదా ఇంకెవరినైనా కలుపుకోవాలా?" }],
  ["Which role would", { hi: "रोज़ के काम में इसकी ज़िम्मेदारी किस पद की होगी?", mr: "दैनंदिन कामात याची जबाबदारी कोणत्या पदाकडे असेल?", te: "రోజువారీగా దీని బాధ్యత ఏ హోదాలో ఉన్నవారిది?" }],
  ["If you did", { hi: "अगर आप बाद में इसे असली फ़ाइलों पर आज़माएँ, तो डेटा की मंज़ूरी कौन देगा?", mr: "तुम्ही नंतर हे खऱ्या फाइल्सवर वापरून पाहिले, तर डेटासाठी मंजुरी कोण देईल?", te: "తర్వాత దీన్ని నిజమైన ఫైల్స్‌పై ప్రయత్నిస్తే, డేటాకు అనుమతి ఎవరు ఇవ్వాలి?" }],
  ["If it proved", { hi: "अगर यह उपयोगी साबित हो, तो ऐसे टूल के लिए बजट आम तौर पर कहाँ से आता है?", mr: "हे उपयोगी ठरल्यास, अशा टूलसाठी बजेट सहसा कुठून येते?", te: "ఇది ఉపయోగకరమని తేలితే, ఇలాంటి టూల్‌కు బడ్జెట్ సాధారణంగా ఎక్కడి నుంచి వస్తుంది?" }],
  ["Which part of it", { hi: "इसे आगे बढ़ाना है या नहीं, यह इसके किस हिस्से से तय होगा?", mr: "हे पुढे न्यायचे की नाही, हे त्यातील कोणत्या भागावरून ठरेल?", te: "దీన్ని ముందుకు తీసుకెళ్లాలా వద్దా అనేది ఇందులోని ఏ భాగాన్ని బట్టి నిర్ణయిస్తారు?" }],
  ["Which role looks", { hi: "विवादित या अस्वीकृत मामलों को कौन सा पद देखता है?", mr: "वादग्रस्त किंवा नाकारलेली प्रकरणे कोणते पद पाहते?", te: "వివాదాస్పద లేదా తిరస్కరించిన కేసులను ఏ హోదాలో ఉన్నవారు చూస్తారు?" }],
  ["Would a one-page", { hi: "क्या कॉल के बजाय एक पन्ने का नोट ज़्यादा उपयोगी रहेगा?", mr: "कॉलऐवजी एका पानाची नोट जास्त उपयोगी ठरेल का?", te: "కాల్ కంటే ఒక పేజీ నోట్ ఎక్కువ ఉపయోగపడుతుందా?" }],
  ["Is this yours", { hi: "क्या यह काम आपके पास है, या कोई और पद इसे देखता है?", mr: "हे काम तुमच्याकडे आहे की दुसरे पद पाहते?", te: "ఈ పని మీరే చూస్తారా, లేదా వేరే హోదాలో ఉన్నవారు చూస్తారా?" }],
];
/** The Hindi, Marathi or Telugu wording of a question the state machine can ask. */
export const translatedAsk = (L: Indic, ask: string) => (ASK_INDIC.find(([k]) => ask.startsWith(k)) ?? ASK_INDIC[0])[1][L];

export function template(c: Conversation, a: Action): Draft {
  const L = c.language;
  const slot = c.slot?.label ?? "";
  switch (a.kind) {
    case "OPEN":
      return c.accountId === "mahindra-finance"
        ? draft([HELLO[L]], leadFor(c, L), WHAT[L], [DISCOVERY[L]])
        : draft([HELLO[L]], [...leadFor(c, L), ...(c.accountId === "sbi-general" ? [READING[L]] : [])], WHAT[L], [NO_DATA[L], MEETING[L]]);
    case "FOLLOW_UP_1":
      if (a.ask === SLOT_ASK) return draft([TIMES_AGAIN[L]], [newTimesQuestion(c)]);
      return draft(newFact(c), [{
        en: s("Would a one-page note be more useful than a call?"),
        hi: s("क्या कॉल के बजाय एक पन्ने का नोट ज़्यादा उपयोगी रहेगा?"),
        mr: s("कॉलऐवजी एका पानाची नोट जास्त उपयोगी ठरेल का?"),
        te: s("కాల్ కంటే ఒక పేజీ నోట్ ఎక్కువ ఉపయోగపడుతుందా?"),
      }[L]]);
    case "FOLLOW_UP_2":
      if (a.ask === SLOT_ASK) return draft([LAST_MESSAGE[L]], [newTimesQuestion(c)]);
      // Shorter than the first, but the line on where they use AI makes no sense without the one after it.
      return draft(newFact(c).filter((x, i, [fact]) => !i || fact.evidence_ids.includes(OWN_AI)), [LAST_MESSAGE[L], {
        en: s("Is this yours to look at, or does another role own it?"), hi: s("क्या यह काम आपके पास है, या कोई और पद इसे देखता है?"), mr: s("हे काम तुमच्याकडे आहे की दुसरे पद पाहते?"), te: s("ఈ పని మీరే చూస్తారా, లేదా వేరే హోదాలో ఉన్నవారు చూస్తారా?"),
      }[L]]);
    case "BOOK":
      return draft([...(a.sayAi ? [YES_AI[L]] : []), {
        en: s(`Thank you. I have you down for ${slot}, 20 minutes, with Sarvam's ${c.route} team.`),
        hi: s(`धन्यवाद। Sarvam की ${c.route} टीम के साथ 20 मिनट की बातचीत का समय: ${slot}।`),
        mr: s(`धन्यवाद. Sarvam च्या ${c.route} टीमसोबत 20 मिनिटांच्या चर्चेची वेळ: ${slot}.`),
        te: s(`ధన్యవాదాలు. Sarvam ${c.route} టీమ్‌తో 20 నిమిషాల సంభాషణ సమయం: ${slot}.`),
      }[L], NO_DATA[L]]);
    case "OPT_OUT_CLOSE":
      return draft([{
        en: s("Understood. I won't write to you again, and I'm sorry for the interruption."),
        hi: s("समझ गया। मैं आपको दोबारा संदेश नहीं भेजूँगा, और असुविधा के लिए खेद है।"),
        mr: s("समजले. मी तुम्हाला पुन्हा संदेश पाठवणार नाही, आणि व्यत्ययाबद्दल दिलगीर आहे."),
        te: s("అర్థమైంది. మీకు మళ్లీ సందేశం పంపను, ఇబ్బంది కలిగించినందుకు క్షమించండి."),
      }[L]]);
    case "ABUSE_CLOSE":
      return draft([{
        en: s("I'll stop here and won't write again. Thank you for your time."),
        hi: s("मैं यहीं रुकता हूँ और दोबारा नहीं लिखूँगा। आपके समय के लिए धन्यवाद।"),
        mr: s("मी इथेच थांबतो आणि पुन्हा लिहिणार नाही. तुमच्या वेळेबद्दल धन्यवाद."),
        te: s("నేను ఇక్కడితో ఆపేస్తాను, మళ్లీ రాయను. మీ సమయానికి ధన్యవాదాలు."),
      }[L]]);
    case "REDIRECT":
      return draft([...(a.sayAi ? [YES_AI[L]] : []), {
        en: s("I can't do that, but I'm happy to carry on about disputed case files and what Cowork would prepare for you."),
        hi: s("मैं ऐसा नहीं कर सकता, लेकिन विवादित केस फ़ाइलों और Cowork की मदद के बारे में बात जारी रख सकता हूँ।"),
        mr: s("मी ते करू शकत नाही, पण वादग्रस्त केस फाइल्स आणि Cowork ची मदत याबद्दल बोलणे सुरू ठेवू शकतो."),
        te: s("నేను అది చేయలేను, కానీ వివాదాస్పద కేస్ ఫైల్స్ గురించి, Cowork ఎలా సాయపడుతుందో మాట్లాడటం కొనసాగించగలను."),
      }[L]]);
    case "LANGUAGES":
      return draft([{
        en: s("I can write here in English, Hindi, Marathi or Telugu. Tell me which you prefer and I'll switch."),
        hi: s("मैं यहाँ अंग्रेज़ी, हिंदी, मराठी या तेलुगु में लिख सकता हूँ। आप जो भाषा चाहें, बता दीजिए।"),
        mr: s("मी इथे इंग्रजी, हिंदी, मराठी किंवा तेलुगूमध्ये लिहू शकतो. तुम्हाला हवी ती भाषा सांगा."),
        te: s("నేను ఇక్కడ ఇంగ్లిష్, హిందీ, మరాఠీ లేదా తెలుగులో రాయగలను. మీకు కావాల్సిన భాష చెప్పండి."),
      }[L]]);
    case "REFER_CLOSE":
      return draft([{
        en: s("Thank you, that helps. I'll write to that role instead and won't follow up with you."),
        hi: s("धन्यवाद, इससे मदद मिली। अब मैं उन्हें लिखूँगा और आपको दोबारा संदेश नहीं भेजूँगा।"),
        mr: s("धन्यवाद, याची मदत झाली. आता मी त्यांना लिहीन आणि तुम्हाला पुन्हा संदेश पाठवणार नाही."),
        te: s("ధన్యవాదాలు, ఇది ఉపయోగపడుతుంది. ఇకపై వారికి రాస్తాను, మీకు మళ్లీ సందేశం పంపను."),
      }[L]]);
    case "NURTURE_CLOSE":
      return draft([{
        en: s("That's clear, thank you for telling me. I won't keep writing. If things change, you can reply here."),
        hi: s("बताने के लिए धन्यवाद। मैं और संदेश नहीं भेजूँगा। अगर स्थिति बदले तो आप यहाँ जवाब दे सकते हैं।"),
        mr: s("सांगितल्याबद्दल धन्यवाद. मी आणखी संदेश पाठवणार नाही. परिस्थिती बदलल्यास तुम्ही इथे उत्तर देऊ शकता."),
        te: s("చెప్పినందుకు ధన్యవాదాలు. ఇకపై సందేశాలు పంపను. పరిస్థితి మారితే మీరు ఇక్కడే సమాధానం ఇవ్వవచ్చు."),
      }[L]]);
    case "SEND_MATERIAL": case "OFFER_SLOTS": {
      const known = a.objection && (L === "en" ? OBJECTION_LINES[a.objection] : INDIC_OBJECTION[a.objection]?.[L]);
      const sent = (a.material ?? []).map((m) => SENT[m][L]);
      return draft([...(a.sayAi ? [YES_AI[L]] : []), ...(a.firstYes ? [WHAT_YOU_SEE[L]] : []), ...(known || [])], sent, [...(sent.length && c.condition ? [NOT_BOOKED[L]] : []), closingQuestion(c, a)].filter(Boolean));
    }
    case "ASK_OWNER":
      return draft([{ en: s("Thank you for telling me."), hi: s("बताने के लिए धन्यवाद।"), mr: s("सांगितल्याबद्दल धन्यवाद."), te: s("చెప్పినందుకు ధన్యవాదాలు.") }[L], askSentence(L, a.ask)]);
    default: {
      const known = a.objection && (L === "en" ? OBJECTION_LINES[a.objection] : INDIC_OBJECTION[a.objection]?.[L]);
      const asked = c.messages.at(-1), falling = c.accountId === "idfc-first" && !known && asked?.from === "prospect" && mayUse({ ...c, messages: [asked] }, "IF2") && factAndWhy("IF2", L);
      const body = [...(a.sayAi ? [YES_AI[L]] : []), ...(known || falling || (a.sayAi ? [] : [a.nothingAsked ? NOTED[L] : UNKNOWN[L]]))];
      if (a.waiting) return draft([...(known || []), NOT_BOOKED[L]], [{
        en: s("Take your time with it. You can reply here when you are ready."), hi: s("आराम से देख लीजिए। तैयार होने पर यहीं जवाब दे दीजिए।"), mr: s("सावकाश पाहा. तयार झाल्यावर इथेच उत्तर द्या."), te: s("నిదానంగా చూడండి. సిద్ధమైనప్పుడు ఇక్కడే సమాధానం ఇవ్వండి."),
      }[L]]);
      if (a.questions && a.questions.length > 1) {
        const lines = [...(a.sayAi ? [YES_AI[L]] : []), ...shortAnswers(a.questions, L)].slice(0, 5);
        return a.ask ? draft(lines, [askSentence(L, a.ask)]) : draft(lines);
      }
      if (a.ask === null) return draft(body.filter((x) => x !== UNKNOWN[L]), [{
        en: s("I have noted your question for the Sarvam team, and I won't press you for a meeting."),
        hi: s("मैंने आपका सवाल Sarvam की टीम के लिए दर्ज कर लिया है, और मैं मीटिंग के लिए ज़ोर नहीं दूँगा।"),
        mr: s("मी तुमचा प्रश्न Sarvam च्या टीमसाठी नोंदवला आहे, आणि मी मीटिंगसाठी आग्रह करणार नाही."),
        te: s("మీ ప్రశ్నను Sarvam టీమ్ కోసం నమోదు చేశాను, మీటింగ్ కోసం ఒత్తిడి చేయను."),
      }[L]]);
      return draft(body, [askSentence(L, a.ask)]);
    }
  }
}

function askSentence(L: Language, ask: string | null): Sentence {
  if (L !== "en") return s(translatedAsk(L, ask ?? "Offer 20 minutes"));
  return !ask || ask.startsWith("Offer 20 minutes") ? MEETING.en : s(ask);
}

/** Used if the planner is unavailable, so the opening message still has a sound plan. */
export function defaultPlan(c: Conversation): Plan {
  const lead = leadFor(c, "en");
  return {
    trigger: lead[0].text,
    pain: "Someone probably has to read the whole case file, the wording and past letters together before replying.",
    proof: "Cowork prepares a timeline, clause check, missing evidence list and draft decision note from one case file.",
    ask: getAccount(c.accountId).discovery_question ?? "20 minutes to watch Cowork work through a made-up case.",
    evidence_ids: lead.flatMap((x) => x.evidence_ids),
  };
}

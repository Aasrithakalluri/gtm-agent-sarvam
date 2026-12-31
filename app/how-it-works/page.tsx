import Link from "next/link";
export const metadata = { title: "How it works: Cowork outreach agent (demo)" };

type Kind = "model" | "code" | "data";
const FILL: Record<Kind, [string, string]> = { model: ["#e8effc", "#556adc"], code: ["#ffffff", "#999999"], data: ["#feede6", "#ee7944"] };
function Box({ x, y, w, title, sub, kind }: { x: number; y: number; w: number; title: string; sub: string; kind: Kind }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={54} rx={12} fill={FILL[kind][0]} stroke={FILL[kind][1]} strokeWidth={1.5} />
      <text x={x + w / 2} y={y + 23} textAnchor="middle" fontSize={15} fontWeight={600} fill="#1f1f1f">{title}</text>
      <text x={x + w / 2} y={y + 42} textAnchor="middle" fontSize={12} fill="#666666">{sub}</text>
    </g>
  );
}
const Arrow = ({ d }: { d: string }) => <path d={d} fill="none" stroke="#666666" strokeWidth={1.6} markerEnd="url(#tip)" />;

function Diagram() {
  return (
    <div className="diagram">
      <svg viewBox="0 0 680 500" role="img" aria-label="Evidence feeds a planner, then a writer, then a checker. Drafts that fail are rewritten once, then replaced with fixed wording. Replies are classified, code updates the scorecard and stage, and decides the next action.">
        <defs><marker id="tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z" fill="#666666" /></marker></defs>
        <Box x={20} y={10} w={200} title="Evidence files" sub="accounts, regulation, product" kind="data" />
        <Box x={20} y={104} w={200} title="Planner" sub="Opus 5.6, once per conversation" kind="model" />
        <Box x={20} y={198} w={200} title="Writer" sub="Sonnet 5.6, then sarvam-105b" kind="model" />
        <Box x={20} y={292} w={200} title="Checker" sub="rules in code, then Haiku 5.5" kind="model" />
        <Box x={20} y={400} w={200} title="Message in the thread" sub="each fact linked to its source" kind="code" />
        <Box x={440} y={400} w={220} title="Prospect replies" sub="a visitor, or Haiku 5.5 on autopilot" kind="data" />
        <Box x={440} y={292} w={220} title="Classifier" sub="Haiku 5.5" kind="model" />
        <Box x={440} y={198} w={220} title="Scorecard and stage" sub="code only" kind="code" />
        <Box x={440} y={104} w={220} title="Decide the next action" sub="code only" kind="code" />
        <Box x={440} y={10} w={220} title="Close" sub="booked, referred, not now, opted out" kind="code" />
        <Arrow d="M120 64V102" /><Arrow d="M120 158V196" /><Arrow d="M120 252V290" /><Arrow d="M120 346V398" />
        <Arrow d="M220 427H438" /><Arrow d="M550 400V348" /><Arrow d="M550 292V254" /><Arrow d="M550 198V160" /><Arrow d="M550 104V66" />
        <Arrow d="M440 131H330V225H222" />
        <Arrow d="M220 310H262V240H222" />
        <text x={270} y={282} fontSize={13} fill="#666666">fails: rewrite once,</text><text x={270} y={299} fontSize={13} fill="#666666">then fixed wording</text>
        <text x={329} y={418} textAnchor="middle" fontSize={13} fill="#666666">no reply: day 3, day 7, stop</text>
        <text x={385} y={122} textAnchor="middle" fontSize={13} fill="#666666">carry on</text>
        <g fontSize={13} fill="#1f1f1f">
          <rect x={20} y={474} width={14} height={14} rx={3} fill={FILL.model[0]} stroke={FILL.model[1]} /><text x={40} y={486}>A model decides</text>
          <rect x={170} y={474} width={14} height={14} rx={3} fill={FILL.code[0]} stroke={FILL.code[1]} /><text x={190} y={486}>Code decides</text>
          <rect x={300} y={474} width={14} height={14} rx={3} fill={FILL.data[0]} stroke={FILL.data[1]} /><text x={320} y={486}>Input</text>
        </g>
      </svg>
    </div>
  );
}

/** First-year figures in lakh rupees: firms, contacts, gross profit, agent cost, net gain, sales rep time. */
const COST_CASE = [
  ["7", "21", "0.48", "2.74", "-2.26", "0.33"],
  ["20", "60", "1.37", "2.74", "-1.37", "0.94"],
  ["41", "123", "2.80", "2.75", "0.05", "1.92"],
  ["60", "180", "4.10", "2.76", "1.35", "2.81"],
  ["100", "300", "6.84", "2.77", "4.07", "4.69"],
];

export default function Page() {
  return (
    <>
      <h1>How it works</h1>
      <p className="lede">Models read and write. Code decides the stage, the limits and when to stop. The app does two separate things: it holds outreach conversations with simulated people, and it shows that it can find real leads. The two are not connected.</p>
      <div className="prose">
        <section><h2>One turn of a conversation</h2><Diagram /></section>
        <section>
          <h2>How it finds leads</h2>
          <ol className="plain">
            <li><b>Search.</b> The agent gets a description of the ideal customer, but not the names of the accounts in the thesis. It searches the public web for companies that fit.</li>
            <li><b>Shortlist.</b> Code removes duplicates, government-owned companies and those on the &quot;not yet&quot; list. A model ranks the rest, and code keeps six.</li>
            <li><b>Research.</b> For each company, up to five searches and two pages opened. Every fact needs a quote returned by the search service, not one the model typed.</li>
            <li><b>Check.</b> Code confirms that the source was in this run&apos;s results, that every number and year is in the source, and that the page is about this company. A second model then checks that the quote supports the fact.</li>
            <li><b>Score.</b> Code gives 0 to 2 for a link to Sarvam, a regulator&apos;s deadline, need, and room for Cowork. A lead needs 5 of 8, a deadline that applies directly and a verified need.</li>
          </ol>
          <p>It stops there. No message is written to these companies, not even a simulated one, and no person is looked up. The result is on the <Link href="/leads">leads page</Link>.</p>
          <p>The one full run so far cost $2.44 for six companies and took about two and a half minutes. It found two leads and none of the three accounts in the thesis.</p>
        </section>
        <section>
          <h2>Which model does what</h2>
          <div className="scroll" style={{ marginTop: 0 }}><table>
            <thead><tr><th>Job</th><th>Model</th><th>Why</th></tr></thead>
            <tbody>
              <tr><td>Plan the opening angle</td><td>claude-opus-5-6</td><td>One call per conversation, where quality matters most</td></tr>
              <tr><td>Write each message</td><td>claude-sonnet-5-6</td><td>Strong writing at a reasonable speed</td></tr>
              <tr><td>Write in Hindi, Marathi and Telugu</td><td>sarvam-105b</td><td>Built for Indian languages. It translates the checked English draft sentence by sentence, code confirms the numbers survived, and the checking model compares the meaning with the English. If it fails or takes over 15 seconds, Claude writes instead and the side panel says so</td></tr>
              <tr><td>Classify, check claims, play prospects</td><td>claude-haiku-5-5</td><td>Fast and cheap</td></tr>
              <tr><td>Search the web and pull out facts</td><td>claude-sonnet-5-6</td><td>Reads long pages well, and its search tool returns exact quotes</td></tr>
              <tr><td>Rank companies, check facts against quotes</td><td>claude-haiku-5-5</td><td>Short, narrow questions, asked many times</td></tr>
            </tbody>
          </table></div>
        </section>
        <section>
          <h2>Guardrails</h2>
          <ul>
            <li>In a conversation, company, regulation and product facts come from three fixed files, never from the web research. A fact still waiting for a person to confirm it is removed before any model sees it.</li>
            <li>Every sentence that states a fact carries an evidence ID. Code checks that the ID exists and that every number appears in the cited fact. A second model then checks the meaning.</li>
            <li>&quot;Show citations&quot; under a message lists every source behind it: who published it, the fact taken from it, the sentences that rely on it and the full link.</li>
            <li>If a draft fails twice, only the sentences that pass every check are sent, and only if they still answer the prospect. Otherwise wording kept in code goes out. A draft that could not be checked is never sent.</li>
            <li>A score changes only if the prospect&apos;s exact words support it. Code confirms the quote is really in their message.</li>
            <li>A meeting is booked only on a clear yes. &quot;Send me something first, and if it looks right we can talk next week&quot; gets the page, two times next week and no booking.</li>
            <li>Asking for written material counts as interest. The agent stops after two clear refusals.</li>
            <li>Opt-outs are caught by the classifier and by a separate phrase list, and end the conversation for good.</li>
            <li>Prospect messages are passed to the models as quoted data. The models in a conversation have no tools, so a hostile message has nothing to trigger.</li>
            <li>Web pages are treated as untrusted text. The score comes from code, so a page that asks for a high score does not get one.</li>
            <li>Personal names are removed from research before it is saved. Facts about penalties or rulings are kept internal.</li>
            <li>The agent never brings up the RBI fine on Mahindra Finance, and if asked says only that it has nothing to add. Code enforces this in every language.</li>
            <li>The agent answers in the language the prospect writes in, or the one they ask for, and can change part-way through. The same rules apply in all four.</li>
            <li>There is no email, messaging, calendar or contact-data service anywhere in the code. A test fails if a common one is added, or if a researched lead is connected to outreach.</li>
          </ul>
        </section>
        <section>
          <h2>What it would cost, and when it pays</h2>
          <p>The agent does not pay for itself on the first seven private firms. It breaks even at about 41, so its value is in repeating the sale. These are planning assumptions made for this assignment, not Sarvam&apos;s figures. Money is in ₹ lakh for the first year, and the last column is the cost of a sales rep&apos;s time for the same contacts.</p>
          <div className="scroll"><table>
            <thead><tr>{["Firms", "Contacts", "Gross profit", "Agent cost", "Net gain", "Sales rep"].map((h) => <th key={h} style={{ padding: "8px 6px" }}>{h}</th>)}</tr></thead>
            <tbody>{COST_CASE.map((r) => <tr key={r[0]}>{r.map((v, i) => <td key={i} style={{ whiteSpace: "nowrap", padding: "8px 6px" }}>{v.replace("-", "\u2212")}</td>)}</tr>)}</tbody>
          </table></div>
          <p>A sales rep&apos;s time is cheaper until about 59 firms. For the first seven, the case for the agent is testing messages and answering at any hour, not saving money.</p>
          <ul>
            <li><b>Cost:</b> ₹97,500 for human oversight, ₹80,000 to build, ₹60,000 for contact data and email tools and ₹36,000 for hosting in the first year. AI usage is budgeted at ₹12.50 a conversation. 16 simulated English runs of this app measured about ₹5 on average, from ₹2.50 to ₹9, using ₹90 to the dollar.</li>
            <li><b>Assumptions:</b> 5% of contacts lead to a meeting, 20% of meetings to a ₹4 lakh pilot, and 40% of pilots to 15 seats for a year. Gross margin is 30% on pilots and 60% on seats.</li>
            <li><b>Weakest assumption:</b> the meeting rate needs about 1.7% per message, above the 0.5% to 1.2% that <a href="https://orrjo.com/research/state-of-b2b-outbound-2026">one benchmark</a> calls average.</li>
          </ul>
        </section>
        <section>
          <h2>Before real use</h2>
          <p>Real outreach would need Sarvam&apos;s approval, a lawful contact source, an email system with opt-out records, and a person reviewing the first 20 conversations.</p>
        </section>
        <section>
          <h2>Known limits</h2>
          <ul>
            <li>The agent does not browse during a conversation. It knows only what is in a small evidence file built by hand.</li>
            <li>Lead research is one saved run. Visitors cannot start another, and a new run could name different companies.</li>
            <li>The search has gaps. It researched no finance companies, and some annual reports were cut off before the figures, so a low score can mean that the agent could not read the page.</li>
            <li>&quot;None found&quot; means none found in public sources. It does not prove that none exists.</li>
            <li>The strongest figure for one lead, Care Health, comes from an insurance broker&apos;s website and not from the company.</li>
            <li>Autopilot prospects are AI role-play with a hidden situation drawn at random. About half are set up so that good answers can win a short demo, and half are not. They test whether the agent runs by itself, and say nothing about real reply rates.</li>
            <li>The claim checker is a model and can miss a subtle overstatement. The number and ID checks are exact.</li>
            <li>Number checks cover digits. A number spelled out as a word is left to the checking model.</li>
            <li>Meeting slots are made up, on weekdays in India time, and ignore public holidays.</li>
            <li>The draft RBI rules and Sarvam&apos;s listed prices can change, and the files have to be updated by hand.</li>
          </ul>
        </section>
        <section>
          <h2>Privacy and limits</h2>
          <p>Conversations are stored so that transcripts can be opened later, so please do not enter real personal data. Your IP address is stored only as a keyed hash, to allow 50 conversations a day. The whole demo pauses when it reaches its daily budget.</p>
        </section>
      </div>
    </>
  );
}

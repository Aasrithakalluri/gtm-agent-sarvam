import Link from "next/link";
export const metadata = { title: "How it works: Cowork outreach agent (demo)" };

type Kind = "model" | "code" | "input";
const STEPS: { title: string; sub: string; kind: Kind; branch?: string }[] = [
  { title: "Accounts from the thesis", sub: "company, regulation and product facts", kind: "input" },
  { title: "Choose who to contact", sub: "one role at each of three companies", kind: "code" },
  { title: "Plan the angle", sub: "Opus 5.6, once per conversation", kind: "model" },
  { title: "Write", sub: "Sonnet 5.6, then sarvam-105b for Indian languages", kind: "model" },
  { title: "Check facts", sub: "rules in code, then Haiku 5.5", kind: "model", branch: "If it fails: back to Write once, then safe wording." },
  { title: "Simulated inbox", sub: "no real email is sent", kind: "code", branch: "No reply: follow up on day 3 and day 7, then stop." },
  { title: "Prospect replies", sub: "a visitor, or Haiku 5.5 in Autopilot", kind: "input" },
  { title: "Read the reply", sub: "Haiku 5.5", kind: "model" },
  { title: "Update the scorecard", sub: "only from their exact words", kind: "code" },
  { title: "Decide the next step", sub: "an answer goes back to Write", kind: "code" },
  { title: "Book, follow up or stop", sub: "a meeting needs a clear yes", kind: "code" },
  { title: "Handoff note", sub: "for the Sarvam team, once a meeting is booked", kind: "code" },
];
const KEY: [Kind, string][] = [["model", "A model decides"], ["code", "Code decides"], ["input", "Input"]];

/** Twelve steps in order. The arrows between them are drawn in CSS: one column on a phone, three on a wider screen. */
function Diagram() {
  return (
    <div className="diagram">
      <ol className="flow">{STEPS.map(({ title, sub, kind, branch }) => (
        <li key={title} className={`by-${kind}`}><b>{title}</b><span>{sub}</span>{branch && <em>{branch}</em>}</li>))}</ol>
      <ul className="key">{KEY.map(([kind, label]) => <li key={kind} className={`by-${kind}`}>{label}</li>)}</ul>
    </div>
  );
}

export default function Page() {
  return (
    <>
      <h1>How it works</h1>
      <p className="lede">The agent contacts the companies chosen in the thesis. Lead research is a separate test of whether it can also find companies by itself.</p>
      <p className="lede">Models read and write. Code decides the stage, the limits and when to stop. Every person it writes to is simulated.</p>
      <div className="prose">
        <section>
          <h2>From account to meeting</h2>
          <Diagram />
          <p>If someone agreed to meet and then went silent, the agent offers new times. If they never replied, it shares one new fact.</p>
          <p>In Outreach and Play the prospect, a visitor replies. In Autopilot, another AI replies. The agent is the same in all three.</p>
        </section>
        <section>
          <h2>How it finds leads</h2>
          <ol className="plain">
            <li><b>Search.</b> The agent gets a description of the ideal customer, but not the names of the accounts in the thesis. It searches the public web for companies that fit.</li>
            <li><b>Shortlist.</b> Code removes duplicates, government-owned companies and those on the &quot;not yet&quot; list. A model ranks the rest, and code keeps six.</li>
            <li><b>Research.</b> For each company, up to five searches and two pages opened. Every fact needs a quote returned by the search service, not one the model typed. The regulator&apos;s deadline comes from a file checked by a person, not from the web.</li>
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
              <tr><td>Write in Hindi, Marathi and Telugu</td><td>sarvam-105b</td><td>Built for Indian languages. It translates the checked English draft sentence by sentence, code confirms the numbers survived, and the checking model compares the meaning with the English. If Sarvam&apos;s service fails or takes over 15 seconds, Claude translates instead and the side panel says so. If the translation fails its checks twice, wording kept in code goes out</td></tr>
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
            <li>If a first email or a follow-up fails twice, wording kept in code goes out. If a reply fails twice, only the sentences that pass every check are sent, and only if they still answer the prospect. A draft that could not be checked is never sent.</li>
            <li>A score changes only if the prospect&apos;s exact words support it. Code confirms the quote is really in their message.</li>
            <li>A meeting is booked only on a clear yes. &quot;Send me something first, and if it looks right we can talk next week&quot; gets the page, two times next week and no booking.</li>
            <li>Asking for written material counts as interest. The agent stops after two clear refusals.</li>
            <li>Opt-outs are caught by the classifier and by a separate phrase list, and end the conversation for good.</li>
            <li>Prospect messages are passed to the models as quoted data. The models in a conversation have no tools, so a hostile message has nothing to trigger.</li>
            <li>Web pages are treated as untrusted text. The score comes from code, so a page that asks for a high score does not get one.</li>
            <li>Personal names are removed from research before it is saved. Facts about penalties or rulings are kept internal.</li>
            <li>A follow-up never mentions a penalty, a fine or a daily payment.</li>
            <li>The agent never brings up the RBI fine on Mahindra Finance, and if asked says only that it has nothing to add. Code enforces this in every language.</li>
            <li>The agent answers in the language the prospect writes in, or the one they ask for, and can change part-way through. The same rules apply in all four.</li>
            <li>There is no email, messaging, calendar or contact-data service anywhere in the code. A test fails if a common one is added, or if a researched lead is connected to outreach.</li>
          </ul>
        </section>
        <section>
          <h2>What it costs</h2>
          <p>One English conversation costs about ₹5 in AI usage. This was measured over 16 simulated runs of this app. In real use, Sarvam would also need an email service, a lawful contact source, hosting and some of its team&apos;s time to review conversations.</p>
        </section>
        <section>
          <h2>Before real use</h2>
          <p>The simulated inbox would be replaced by an email service that keeps opt-out records. Real outreach would also need Sarvam&apos;s approval, a lawful contact source, and a person reviewing the first 20 conversations.</p>
        </section>
        <section>
          <h2>Known limits</h2>
          <ul>
            <li>The agent does not browse during a conversation. It knows only what is in a small evidence file built by hand.</li>
            <li>Lead research is one saved run. Visitors cannot start another, and a new run could name different companies.</li>
            <li>The search has gaps. It researched no finance companies, and some annual reports were cut off before the figures, so a low score can mean that the agent could not read the page.</li>
            <li>&quot;None found&quot; means none found in public sources. It does not prove that none exists.</li>
            <li>The strongest figure for one lead, Care Health, comes from an insurance broker&apos;s website and not from the company.</li>
            <li>Autopilot prospects are AI role-play with a hidden situation drawn at random. Three of the four possible situations allow a short demo if the answers are good enough, and in the fourth they never agree to one. They test whether the agent runs by itself, and say nothing about real reply rates.</li>
            <li>The claim checker is a model and can miss a subtle overstatement. The number and ID checks are exact.</li>
            <li>Number checks cover digits. A number spelled out as a word is left to the checking model.</li>
            <li>Meeting slots are made up, on weekdays in India time. They skip 1 January and 26 January, but no other public holiday.</li>
            <li>The draft RBI rules and Sarvam&apos;s listed prices can change, and the files have to be updated by hand.</li>
          </ul>
        </section>
        <section>
          <h2>Privacy and limits</h2>
          <p>Conversations are stored so that transcripts can be opened later, so please do not enter real personal data. A cookie keeps your Outreach inbox in this browser for 30 days. Your IP address is stored only as a keyed hash, to allow 50 conversations a day from one address. One run of Outreach or Autopilot counts as three. The whole demo pauses when it reaches its daily budget.</p>
        </section>
      </div>
    </>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import type { Step } from "@/lib/llm";
import type { Language, Mood } from "@/lib/types";
import type { View } from "@/lib/view";
import { suggestionsFor } from "./suggestions";
import { Booked, Mail, Thinking } from "./Thread";
import { UI } from "./ui";

const LANGS: [Language, string][] = [["en", "English"], ["hi", "हिन्दी (Hindi)"], ["mr", "मराठी (Marathi)"], ["te", "తెలుగు (Telugu)"]];
const MOODS: [Mood, string][] = [["curious", "Curious"], ["sceptical", "Sceptical"], ["busy", "Busy"], ["hostile", "Hostile"]];

async function api(path: string, body?: unknown, onStep?: (s: Step) => void): Promise<View> {
  const res = await fetch(path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/x-ndjson, application/json" }, body: JSON.stringify(body) })
    .catch(() => { throw new Error("We could not reach the server. Check your connection and try again."); });
  if (res.body && res.headers.get("content-type")?.includes("ndjson")) {
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let rest = "", chunk; !(chunk = await reader.read().catch(() => { throw new Error("The connection dropped. Refresh the page to see where the conversation got to."); })).done;) {
      const lines = (rest + chunk.value).split("\n");
      rest = lines.pop()!;
      for (const l of lines.filter(Boolean).map((x) => JSON.parse(x))) {
        if (l.step) onStep?.(l.step);
        else if (l.status === 200) return l.body;
        else throw new Error(l.body?.error ?? "Something went wrong. Please try again.");
      }
    }
    throw new Error("The connection dropped. Refresh the page to see where the conversation got to.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data;
}

const Dots = () => <span className="sv-typing" aria-hidden="true"><i /><i /><i /></span>;

/** Each step as it happens. The last one is still running. */
const Steps = ({ steps, language }: { steps: Step[]; language: Language }) => (
  <ol className="steps" role="status" lang={language} ref={(el) => el?.scrollIntoView({ block: "nearest" })}>{steps.map((s, i) => <li key={i} className={i < steps.length - 1 ? "done" : "now"}>{UI[language].steps[s]}{i === steps.length - 1 && <Dots />}</li>)}</ol>
);

function Options<T extends string>({ legend, name, options, value, onChange }: { legend: string; name: string; options: [T, string, string?][]; value: T | null; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className={`opts opts-${name}`}>
        {options.map(([v, label, planned]) => <label key={v} className="opt"><input type="radio" name={name} checked={value === v} disabled={!!planned} onChange={() => onChange(v)} /><span className="face">{name === "account" && <span className="sv-tile" aria-hidden="true">{label.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>}<span>{label}{planned && <small>{planned}</small>}</span></span></label>)}
      </div>
    </fieldset>
  );
}

export function Play({ accounts }: { accounts: { id: string; name: string; roles: string[]; planned?: string }[] }) {
  const [accountId, setAccount] = useState(accounts[0].id);
  const account = accounts.find((a) => a.id === accountId)!;
  const [role, setRole] = useState(account.roles[0]);
  const [language, setLanguage] = useState<Language>("en");
  const [mood, setMood] = useState<Mood>("curious");
  /** Null follows whatever language the visitor writes in. */
  const [replyIn, setReplyIn] = useState<Language | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Until the page is interactive, a tap on Start would submit the form the old way and lose the choices.
  const [ready, setReady] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const count = view?.messages.length ?? 0;

  useEffect(() => {
    setReady(true);
    const id = new URLSearchParams(location.search).get("c");
    if (!id) return;
    setBusy("Opening your conversation");
    api(`/api/conversations/${id}`).then((v) => { setView(v); setReplyIn(v.replyIn); }).catch((e) => setError(e.message)).finally(() => setBusy(null));
  }, []);
  useEffect(() => { if (count > 1 || sent) end.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [count, sent]);

  async function run(label: string, fn: (onStep: (s: Step) => void) => Promise<View>, fresh = false) {
    setBusy(label); setError(null); setSteps([]);
    try {
      const v = await fn((s) => setSteps((all) => (all.at(-1) === s ? all : [...all, s])));
      setView(v); setReplyIn(v.replyIn); setDraft("");
      if (fresh) { history.replaceState(null, "", `/?c=${v.id}`); scrollTo(0, 0); }
    } catch (e) { setError((e as Error).message); }
    setBusy(null); setSent(null);
  }
  const start = () => run("Reading the evidence file and writing the first message", (on) => api("/api/conversations", { accountId, role, language, mood }, on), true);
  const send = () => {
    const text = draft.trim();
    if (!text || busy || !view) return;
    setSent(text);
    run("Reading your reply, writing an answer and checking its claims", (on) => api(`/api/conversations/${view.id}/reply`, { text, replyIn }, on));
  };
  const restart = () => { setView(null); setError(null); setDraft(""); history.replaceState(null, "", "/"); scrollTo(0, 0); };

  if (!view) return (
    <section className="sv-hero">
      <div className="sv-eyebrow"><span>Cowork outreach agent, a demo</span></div>
      <h1>Can an AI agent win a meeting with you?</h1>
      <p className="lede">You play someone at a real company. The agent writes first, using public facts it can cite. Answer however you like, and watch what it decides and why.</p>
      <form className="setup sv-stage" onSubmit={(e) => { e.preventDefault(); start(); }}>
        <div className="sv-stage__inner">
          <div className="group"><Options legend="Company" name="account" options={accounts.map((a) => [a.id, a.name, a.planned])} value={accountId} onChange={(id) => { setAccount(id); setRole(accounts.find((a) => a.id === id)!.roles[0]); }} /></div>
          <div className="group"><Options legend="Your role (simulated)" name="role" options={account.roles.map((r) => [r, r])} value={role} onChange={setRole} /></div>
          <div className="group">
            <Options legend="Language" name="language" options={LANGS} value={language} onChange={setLanguage} />
            <p className="note">You can change language at any point. The agent follows the one you write in.</p>
          </div>
          <div className="group">
            <Options legend="Your mood" name="mood" options={MOODS} value={mood} onChange={setMood} />
            <p className="note">Mood only changes some of the replies we suggest to you. The agent is not told.</p>
          </div>
          <div className="go">
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row"><button className="sv-btn sv-btn--hero" disabled={!!busy || !ready}>{busy ? "Starting" : "Start the conversation"}</button>{busy && <span className="note" role="status">{busy}. This can take up to 40 seconds.</span>}</div>
            {busy && steps.length > 0 && <Steps steps={steps} language="en" />}
          </div>
        </div>
      </form>
    </section>
  );

  const open = view.canReply, speaking = replyIn ?? view.language, ui = UI[speaking];
  return (
    <>
      {view.offline && <p className="offline">Offline mode. Replies use keyword matching and fixed wording, with no AI model running.</p>}
      <div className="desk">
        <div className="sheet talk">
          <div className="head">
            <div><h1>{view.accountName}</h1><p className="note">You are the {view.role} (simulated){view.referredFrom ? `, referred by the ${view.referredFrom}` : ""}</p></div>
            <button className="sv-btn sv-btn--outline" onClick={restart} disabled={!!busy}>Restart</button>
          </div>
          <div className="thread sv-wash">
          {view.messages.map((m) => <Mail key={m.id} m={m} view={view} />)}
          {sent && <article className="mail you"><header><b>{view.role} (simulated)</b><span className="note">Day {view.day}</span></header><div className="sv-bubble sv-bubble--user">{sent}</div></article>}
          {busy && <div className="mail"><div className="sv-bubble sv-bubble--agent">{steps.length ? <Steps steps={steps} language={speaking} /> : <p className="steps" role="status">{busy} <Dots /></p>}</div></div>}
          </div>
          <Booked view={view} />
          {view.closed && view.stage !== "BOOKED" && (
            <section className="ended">
              <p><b>{view.stage === "OPTED_OUT" ? "The agent will not write again." : view.stage === "NO_RESPONSE" ? "The agent stopped after three unanswered messages." : view.stage === "REFERRED" ? `The agent will write to the ${view.referredRole} instead.` : "The agent has stopped writing."}</b>{open ? " You can still reply if you change your mind." : ""}</p>
              {view.stage === "REFERRED" && <div><button className="sv-btn sv-btn--primary" disabled={!!busy} onClick={() => run("Starting again with the new role", (on) => api(`/api/conversations/${view.id}/referral`, {}, on), true)}>Continue as the {view.referredRole}</button></div>}
            </section>
          )}
          <div ref={end} className="end" />
          {error && <div style={{ padding: "16px 24px 0" }}><p className="error" role="alert">{error}</p></div>}
          {open ? (
            <form className="reply" lang={speaking} onSubmit={(e) => { e.preventDefault(); send(); }}>
              <label htmlFor="reply"><b>{ui.reply(view.role)}</b></label>
              <div className="sv-composer"><div className="sv-composer__field">
                <textarea id="reply" value={draft} maxLength={1500} disabled={!!busy} onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }} aria-describedby="privacy" />
                <div className="sv-composer__bar">
                  <label className="pick">{ui.replyIn} <select value={replyIn ?? ""} disabled={!!busy} onChange={(e) => setReplyIn((e.target.value || null) as Language | null)}>
                <option value="">{ui.match}</option>{LANGS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select></label>
                  {view.silenceDays && <button type="button" className="sv-btn sv-btn--secondary sv-btn--sm" disabled={!!busy} onClick={() => run(ui.waiting, (on) => api(`/api/conversations/${view.id}/silence`, { replyIn }, on))}>{ui.silent(view.silenceDays)}</button>}
                  <button className="sv-btn sv-btn--primary sv-btn--sm" disabled={!!busy || !draft.trim()}>{ui.send}</button>
                </div>
              </div></div>
              {!draft && !busy && <div className="chips">{suggestionsFor({ ...view, language: speaking }).map((s) => <button type="button" key={s} className="chip" lang={speaking} onClick={() => setDraft(s)}>{s}</button>)}</div>}
              <p className="note" id="privacy">{ui.privacy} {draft.length > 1200 && ui.left(1500 - draft.length)}</p>
            </form>
          ) : <div className="reply"><div><button className="sv-btn sv-btn--primary" onClick={restart}>{ui.another}</button></div></div>}
        </div>
        <Thinking view={view} live={!!busy} />
      </div>
    </>
  );
}

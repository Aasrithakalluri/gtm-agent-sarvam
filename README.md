# Cowork outreach agent

Live demo: https://cowork-outreach-demo.vercel.app

An AI agent for Sarvam's Indus Cowork that does two separate things:

- **It runs outreach conversations with simulated people.** It picks an angle from a fixed evidence file, writes to an invented person at a real company, handles replies, qualifies them, and books a mock meeting.
- **It shows that it can find real leads.** It searches the public web, checks each fact against its source, and scores companies. It stops there: researched companies are never written to, not even in a simulation.

Built for a hiring assignment. It is not an official Sarvam product. All people are simulated, and the code has no email, messaging, calendar or contact-data integration.

## Pages

- `/` lets you play the prospect, with a side panel that shows the agent's stage, scorecard, evidence and reasoning
- `/autopilot` runs a conversation at three companies with nobody typing, and features one booked run and one that did not book
- `/leads` shows the last research run: two leads, the companies that did not qualify and why, and a comparison with the accounts in the thesis
- `/one-pager` and `/sample` are the pages the agent sends when a prospect asks for something in writing. The sample is an illustration written for this demo, not real Cowork output.
- `/t/<id>` is the transcript of one conversation
- `/how-it-works` has the architecture, model choices, guardrails and limits

## Setup

You need Node 22 or later.

```
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev
```

Without `DATABASE_URL`, local runs keep data in memory. To work on the pages with no keys at all, run `npm run dev:offline`, which replaces the models with keyword matching and fixed wording.

| Command | What it does |
|---|---|
| `npm test` | Checks the rules held in code, using fake models. Free. |
| `npm run test:live` | Runs the acceptance tests, and one for each later fix, against the real models |
| `npm run check:chips` | Checks that the real classifier reads every suggested reply as intended |
| `npm run check:yes` | Replays short yes and no replies against the real models |
| `npm run check:indic` | Measures how often Sarvam's own Hindi, Marathi and Telugu wording passes the checks |
| `npm run check:meaning` | Checks that a translation which changes the meaning is caught |
| `npm run chat -- sbi-general` | Talks to the agent in the terminal |
| `npm run samples` | Saves sample transcripts and measured cost to `docs/` |
| `npm run leads:run` | Finds, researches, checks and scores six companies. Saves to `data/leads/run.json`, and to the database if there is one. The first run cost $2.44. |
| `npm run leads:find` | Only the search and shortlist |
| `npm run leads:research -- "IndusInd Bank" bank` | Researches one company, without checks or a score |
| `npm run db:migrate` | Creates the tables and loads the saved research run. Vercel does this on each deploy. |

What was tested, with results, dates and gaps, is in [docs/testing.md](docs/testing.md).

## Deploy

1. Create a Vercel project and add a Neon database to it, which sets `DATABASE_URL`.
2. Set `ANTHROPIC_API_KEY`, `SARVAM_API_KEY` and `IP_HASH_SECRET` in the project's environment variables.
3. Deploy. The build creates the tables first and fails if there is no database.
4. Set a monthly spend limit in both the Anthropic and Sarvam consoles.

## How it works

Models read and write. Code decides the stage, the limits and when to stop.

1. **Planner** (`claude-opus-5-6`) picks the angle, once per conversation.
2. **Writer** (`claude-sonnet-5-6`) drafts each message as sentences, each with the evidence IDs behind it. For Hindi, Marathi and Telugu, `sarvam-105b` then translates the checked draft sentence by sentence. Code confirms that every number and question survived, and the checker compares the meaning with the English.
3. **Checker** first applies rules in code: IDs exist, every number appears in the cited fact, length, one question, no promises. Then `claude-haiku-5-5` checks the meaning. A failed draft is rewritten once. If it fails again, only the sentences that pass are sent, provided they still answer the prospect. Otherwise wording kept in code goes out.
4. **Classifier** (`claude-haiku-5-5`) reads each reply. A score changes only if the quoted words really appear in the message.
5. **State machine** in `lib/state.ts` chooses the next action.

Lead research is a separate path, in `lib/leads.ts`:

1. **Search** (`claude-sonnet-5-6` with Claude's web search) finds companies that fit `data/icp.json`. Code removes exclusions, `claude-haiku-5-5` ranks the rest, and code keeps six.
2. **Research** (`claude-sonnet-5-6` with web search and web fetch) collects facts. Quotes and addresses come from the API, not from the model.
3. **Check.** Code confirms the source, the quote, every number and year, and the company. Then `claude-haiku-5-5` checks that the quote supports the fact.
4. **Score.** Code scores four tests from 0 to 2, and applies the rule for a lead.

| File | Holds |
|---|---|
| `data/accounts.json`, `product.json`, `regulation.json` | The only facts the agent can use in a conversation |
| `data/icp.json` | The ideal customer the search is given |
| `data/leads/run.json` | The saved research run, with every fact and why it passed or failed |
| `lib/state.ts` | Stages, limits, scorecard, next action |
| `lib/agent.ts` | One turn, from reply to checked message |
| `lib/checker.ts` | Claim and wording checks |
| `lib/citations.ts` | The numbered sources under each message. Add a name here when you add a source |
| `lib/language.ts` | Which language to answer in |
| `lib/llm.ts` | Every model call, prices, and the Sarvam fallback |
| `lib/service.ts` | Rate limits, spend cap, locking, campaigns |
| `lib/leadSource.ts`, `lib/research.ts` | Finding companies, and reading about one |
| `lib/leads.ts` | Fact checks, scorecard, and the run itself |
| `lib/thesis.ts` | Scores the thesis accounts the same way, for the comparison on `/leads` |

## Decisions the brief left open

- **Planning after the first message is done in code.** The brief's diagram returns to the planner each turn, while its model table allows one planner call per conversation. Code picks the next action and the writer carries it out.
- **A campaign has three conversations**, one per active account, with the role and mood changing between runs. It counts as three of the 20 conversations allowed per address each day.
- **Silence moves to day 3, then day 7**, so the second skip is four days. That matches the follow-up days in the brief.
- **Hindi, Marathi and Telugu messages have a higher word limit**, because the same content can take more words. Telugu openers may also be shorter, because Telugu joins words together.
- **The agent follows the language the prospect writes in**, and can change at any message. A prospect can also ask for a language or pick one on the page, and the agent then keeps to it. If a change of language is all they ask for, the last message is sent again in the new one. `lib/language.ts` decides.
- **Mood changes only the suggested replies** a visitor sees. The agent is not told.
- **A meeting needs a clear yes.** A conditional yes gets the material and two times, never earlier than the day or week the prospect gave, and books nothing.
- **If a prospect repeats a condition the agent cannot meet**, it notes the request for the Sarvam team and stops. They can write back.
- **IDFC FIRST Bank was added** from the task note, using the complaints table in its 2025-26 annual report (section 18.12). SBI Life, from the original brief, is listed last as "Planned for February" and cannot be selected.
- **The agent never brings up the RBI fine on Mahindra Finance.** If asked, it says only that it has nothing to add. `lib/checker.ts` enforces this.
- **Lenders hear about the RBI rule in force (R4) first.** The draft rule (R3) is a second point at most, and is always called a draft.

### For lead research

- **Leads are for show only.** The first plan was to pass the best leads to Autopilot. That was dropped so that no researched company is ever written to. `tests/leads.test.ts` fails if they are connected.
- **No contact database is used.** Companies come only from public web search.
- **A page on the company's own website counts as being about the company**, even if the quote does not name it. Many official PDFs do not repeat the name.
- **Only a count or a trend counts as need.** A fact about who handles complaints does not. This was decided after the first run, and it moved RBL Bank from a lead to "Not now".
- **"Large" means 5,000 or more** complaints, claims or Ombudsman cases in one period. The figure is a judgement.
- **If a fact about a staff AI tool fails a check, room for Cowork scores 1**, because the page can no longer say that nothing was found.
- **Research has its own budget**, `RESEARCH_SPEND_CAP_USD`, $5 a run by default. No new company is started once it is spent.

## Sample conversations and cost

- [A booked meeting](docs/transcript-booked.md)
- [An honest failure](docs/transcript-not-booked.md)
- [Cost per conversation](docs/cost.md), measured from real token usage

The business case, with its assumptions, is on `/how-it-works`.

## Facts waiting for a person

Any fact marked `"status": "CONFIRM BEFORE USE"` is removed before a model sees it. To use one, check it and delete the flag.

- **MF2**, Mahindra Finance complaint counts. The figures were not found on the cited page.
- **P9**, speech benchmark. The figures match the source, but its README says the test was commissioned expecting Sarvam to win, so "independent" may not be fair.

## Known limits

- In a conversation, the agent knows only what is in the evidence files. It does not browse.
- Lead research is one saved run, started by hand. There is no button for visitors and no schedule.
- The run researched no finance companies and found none of the three thesis accounts. Some annual reports were cut off before the figures, so a low score can mean that the page could not be read.
- Care Health's complaint figures come from an insurance broker's website, not from its own filing.
- Autopilot prospects are AI role-play. Each gets a random hidden situation, and about half are set up so that good answers can win a short demo (see `lib/prospect.ts`). Outcomes say nothing about real reply rates.
- The checking model can miss a subtle overstatement. The number and ID checks are exact, but cover digits only.
- Sarvam's API prices in `lib/llm.ts` are introductory rates listed to the end of 2026, and are converted at a fixed rupee rate.

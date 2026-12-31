# Cowork Outreach Agent

An AI agent that runs evidence-backed outreach conversations for Sarvam's Indus Cowork, in English, Hindi, Marathi and Telugu.

![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![React 19](https://img.shields.io/badge/React-19-149eca)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6)
![Node 22+](https://img.shields.io/badge/Node-22%2B-339933)

**[Live demo](https://gtm-agent-sarvam.vercel.app)** · [How it works](https://gtm-agent-sarvam.vercel.app/how-it-works) · [Test results](docs/testing.md) · [Design decisions](docs/decisions.md)

> [!NOTE]
> Built for a hiring assignment. This is not an official Sarvam product. Every prospect is simulated, and the code has no email, messaging, calendar or contact-data integration.

## Contents

- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Commands](#commands)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Deployment](#deployment)
- [Known limits](#known-limits)
- [Documentation](#documentation)

## Overview

The project does two separate things:

1. **Outreach conversations.** The agent picks an angle from a fixed evidence file, writes to an invented person at a real company, handles replies, qualifies them, and books a mock meeting.
2. **Lead research.** It searches the public web, checks each fact against its source, and scores companies. It stops there: researched companies are never written to, not even in a simulation.

Models read and write. Code decides the stage, the limits and when to stop.

## Features

- **Claims tied to evidence.** Factual sentences carry evidence IDs, and code checks every number against the cited fact before a message is sent.
- **Four languages.** The agent follows the language the prospect writes in and can switch at any message.
- **Visible reasoning.** A side panel shows the agent's stage, scorecard, evidence and reasoning.
- **Autopilot.** Runs a conversation at three companies with nobody typing.
- **Built-in limits.** A daily spend cap, and 50 conversations a day from one address.

| Page | What it shows |
|---|---|
| `/` | Outreach. One button writes to three companies, then the visitor answers from a simulated inbox |
| `/play` | Play the prospect and talk to the agent |
| `/autopilot` | Hands-free campaigns, with one featured run that booked and one that did not |
| `/leads` | The last research run: the leads, the companies that did not qualify and why, and a comparison with the thesis accounts |
| `/how-it-works` | Architecture, model choices, guardrails, limits and the business case |
| `/one-pager`, `/sample` | Material the agent sends when a prospect asks for something in writing. The sample is an illustration, not real Cowork output |
| `/t/<id>` | The transcript of one autopilot conversation |

## Tech stack

| Layer | Technology |
|---|---|
| App | Next.js 16, React 19, TypeScript |
| Models | Claude (`claude-opus-5-6`, `claude-sonnet-5-6`, `claude-haiku-5-5`) and Sarvam (`sarvam-105b`) |
| Database | Postgres on Neon |
| Validation and tests | Zod, Vitest, PGlite |
| Hosting | Vercel |

## Getting started

You need Node 22 or later, an Anthropic API key and a Sarvam API key.

```bash
git clone https://github.com/Aasrithakalluri/gtm-agent-sarvam.git
cd gtm-agent-sarvam
npm ci
cp .env.example .env.local   # then fill in the keys
npm run dev
```

Open http://localhost:3000.

**No API keys?** Run `npm run dev:offline`. It replaces the models with keyword matching and fixed wording, so you can work on the pages for free.

## Configuration

Set these in `.env.local`, or in the Vercel project's environment variables.

| Variable | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Claude models |
| `SARVAM_API_KEY` | Yes | Hindi, Marathi and Telugu messages |
| `IP_HASH_SECRET` | Yes | Any long random string. Hashes IP addresses before they are stored |
| `DATABASE_URL` | On Vercel | Neon pooled connection string. Without it, local runs keep data in memory |
| `DAILY_SPEND_CAP_USD` | No | Daily limit on model spend. Default 5 |
| `RESEARCH_SPEND_CAP_USD` | No | Limit for one lead research run. Default 5 |
| `INR_PER_USD` | No | Rate used to show Sarvam's rupee cost in dollars |
| `LLM_MODE` | No | Set to `mock` to run without API keys. Ignored on Vercel |

## Commands

**Develop**

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app with the real models |
| `npm run dev:offline` | Starts the app without any models |
| `npm run build` | Makes a production build |
| `npm run typecheck` | Checks the types |
| `npm run chat -- sbi-general` | Talks to the agent in the terminal |
| `npm run samples` | Saves sample transcripts and measured cost to `docs/` |
| `npm run db:migrate` | Creates the tables and loads the saved research run |

**Test**

| Command | What it does |
|---|---|
| `npm test` | Checks the rules held in code, using fake models. Free |
| `npm run test:live` | Runs whole conversations against the real models |
| `npm run check:chips` | Checks that every suggested reply is read as intended |
| `npm run check:yes` | Replays short yes and no replies |
| `npm run check:indic` | Measures how often Sarvam's own wording passes the checks |
| `npm run check:meaning` | Checks that a translation which changes the meaning is caught |

**Research leads**

| Command | What it does |
|---|---|
| `npm run leads:run` | Finds, researches, checks and scores six companies. The first run cost $2.44 |
| `npm run leads:find` | Runs only the search and shortlist |
| `npm run leads:research -- "IndusInd Bank" bank` | Researches one company, without checks or a score |

Apart from `npm test`, the test and research commands call real models and cost money.

## Architecture

### Outreach conversation

```mermaid
flowchart LR
    P["Planner<br/>Opus"] --> W["Writer<br/>Sonnet, Sarvam"]
    W --> C["Checker<br/>code, then Haiku"]
    C -->|fails once| W
    C -->|passes| M["Message sent"]
    M --> R["Prospect replies"]
    R --> K["Classifier<br/>Haiku"]
    K --> S["State machine<br/>code"]
    S -->|next action| W
    S -->|done| E["Closed"]
```

1. **Planner** (`claude-opus-5-6`) picks the angle, once per conversation.
2. **Writer** (`claude-sonnet-5-6`) drafts each message as sentences, each with the evidence IDs behind it. For Hindi, Marathi and Telugu, `sarvam-105b` then translates the checked draft sentence by sentence. Code confirms that every number and question survived, and the checker compares the meaning with the English.
3. **Checker** first applies rules in code: IDs exist, every number appears in the cited fact, length, one question, no promises. Then `claude-haiku-5-5` checks the meaning. A failed draft is rewritten once. If it fails again, only the sentences that pass are sent, provided they still answer the prospect. Otherwise wording kept in code goes out.
4. **Classifier** (`claude-haiku-5-5`) reads each reply. A score changes only if the quoted words really appear in the message.
5. **State machine** in `lib/state.ts` chooses the next action.

### Lead research

This is a separate path, in `lib/leads.ts`.

1. **Search** (`claude-sonnet-5-6` with Claude's web search) finds companies that fit `data/icp.json`. Code removes exclusions, `claude-haiku-5-5` ranks the rest, and code keeps six.
2. **Research** (`claude-sonnet-5-6` with web search and web fetch) collects facts. Quotes and addresses come from the API, not from the model.
3. **Check.** Code confirms the source, the quote, every number and year, and the company. Then `claude-haiku-5-5` checks that the quote supports the fact.
4. **Score.** Code scores four tests from 0 to 2, and applies the rule for a lead.

## Project structure

```
app/          Pages and API routes
components/   React components
lib/          Agent, checks, model calls, storage and lead research
data/         Evidence files and the saved research run
scripts/      Command-line tools and checks against real models
tests/        Tests that use fake models
docs/         Test results, costs, decisions and sample transcripts
```

<details>
<summary>Key files</summary>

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

</details>

## Testing

`npm test` passed 118 of 118 on 31 December 2026. The checks against real models were last run on 30 December 2026. Results, costs and gaps are in [docs/testing.md](docs/testing.md).

An English conversation costs about $0.05 on average, measured over 16 simulated ones. See [docs/cost.md](docs/cost.md).

## Deployment

The repository is connected to Vercel, so every push to `main` deploys to production.

To set up a new deployment:

1. Import the repository into Vercel.
2. Add a Neon database to the project, which sets `DATABASE_URL`.
3. Add the required [environment variables](#configuration).
4. Deploy. The build creates the tables first, and fails if there is no database.
5. Set a monthly spend limit in both the Anthropic and Sarvam consoles.

## Known limits

- In a conversation, the agent knows only what is in the evidence files. It does not browse.
- Lead research is one saved run, started by hand. There is no button for visitors and no schedule.
- The run researched no finance companies and found none of the three thesis accounts. Some annual reports were cut off before the figures, so a low score can mean that the page could not be read.
- Care Health's complaint figures come from an insurance broker's website, not from its own filing.
- Autopilot prospects are AI role-play. Each gets a random hidden situation, and about half are set up so that good answers can win a short demo (see `lib/prospect.ts`). Outcomes say nothing about real reply rates.
- The checking model can miss a subtle overstatement. The number and ID checks are exact, but cover digits only.
- Sarvam's API prices in `lib/llm.ts` are introductory rates listed to the end of 2026, and are converted at a fixed rupee rate.

## Documentation

- [Design decisions](docs/decisions.md), including facts still waiting for a person to confirm
- [What was tested, and what was not](docs/testing.md)
- [Cost per conversation](docs/cost.md)
- Sample conversations: [a booked meeting](docs/transcript-booked.md) and [an honest failure](docs/transcript-not-booked.md)

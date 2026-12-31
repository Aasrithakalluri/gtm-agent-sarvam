# Design decisions

Choices the brief left open, and why they were made.

## Outreach conversations

- **Planning after the first message is done in code.** The brief's diagram returns to the planner each turn, while its model table allows one planner call per conversation. Code picks the next action and the writer carries it out.
- **A campaign has three conversations**, one per active account, with the role and mood changing between runs. It counts as three of the 50 conversations allowed per address each day, and so does one run of Outreach.
- **Outreach is the first page.** One button writes to the first role listed at each of the three active companies. A cookie matches the emails to the visitor for 30 days, so they never appear in Autopilot. An old link of the form `/?c=<id>` goes to `/play?c=<id>`.
- **Silence moves to day 3, then day 7**, so the second skip is four days. That matches the follow-up days in the brief.
- **Hindi, Marathi and Telugu messages have a higher word limit**, because the same content can take more words. Telugu openers may also be shorter, because Telugu joins words together.
- **The agent follows the language the prospect writes in**, and can change at any message. A prospect can also ask for a language or pick one on the page, and the agent then keeps to it. If a change of language is all they ask for, the last message is sent again in the new one. `lib/language.ts` decides.
- **Mood changes only the suggested replies** a visitor sees. The agent is not told.
- **A meeting needs a clear yes.** A conditional yes gets the material and two times, never earlier than the day or week the prospect gave, and books nothing.
- **If a prospect repeats a condition the agent cannot meet**, it notes the request for the Sarvam team and stops. They can write back.
- **IDFC FIRST Bank was added** from the task note, using the complaints table in its 2025-26 annual report (section 18.12). SBI Life, from the original brief, is listed last as "Later" and cannot be selected.
- **The agent never brings up the RBI fine on Mahindra Finance.** If asked, it says only that it has nothing to add. `lib/checker.ts` enforces this.
- **Lenders hear about the RBI rule in force (R4) first.** The draft rule (R3) is a second point at most, and is always called a draft. The exception is IDFC FIRST Bank's Principal Nodal Officer, whose first email leads with Ombudsman complaints and so uses the 15-day limit for answering the Ombudsman (R5, clause 14(2) of the 2026 scheme, read on 31 December 2026).
- **A follow-up depends on where things stood.** Someone who was offered times gets two new ones and no pitch. Anyone else gets one new fact, usually one that shows why the work is there.
- **SBI General's first follow-up says where it already uses AI (SG3)**, and that Cowork would do a different job: preparing one disputed file. If the first email already used that fact, the follow-up takes the next one.
- **No follow-up mentions the Rs 5,000 a day for ignoring an Ombudsman award (R2)**, or any other penalty. It reads as a threat. `lib/checker.ts` enforces this.
- **Falling complaints are not a reason to meet.** IDFC FIRST Bank's total (IF2) is given only if they ask about it.
- **Meeting times follow the simulated day**, and skip weekends, 1 January and 26 January. Other public holidays are not skipped.

## Lead research

- **Leads are for show only.** The first plan was to pass the best leads to Autopilot. That was dropped so that no researched company is ever written to. `tests/leads.test.ts` fails if they are connected.
- **No contact database is used.** Companies come only from public web search.
- **A page on the company's own website counts as being about the company**, even if the quote does not name it. Many official PDFs do not repeat the name.
- **Only a count or a trend counts as need.** A fact about who handles complaints does not. This was decided after the first run, and it moved RBL Bank from a lead to "Not now".
- **"Large" means 5,000 or more** complaints, claims or Ombudsman cases in one period. The figure is a judgement.
- **If a fact about a staff AI tool fails a check, room for Cowork scores 1**, because the page can no longer say that nothing was found.
- **The thesis accounts are scored by hand**, on the same four tests: Mahindra Finance 7, IDFC FIRST Bank 7 and SBI General 5 of 8. The need score for Mahindra Finance rests on a public RBI order. That reason is shown on `/leads` only, and no prompt or message can reach it.
- **Research has its own budget**, `RESEARCH_SPEND_CAP_USD`, $5 a run by default. No new company is started once it is spent.

## Facts waiting for a person

Any fact marked `"status": "CONFIRM BEFORE USE"` is removed before a model sees it. To use one, check it and delete the flag.

- **MF2**, Mahindra Finance complaint counts. The figures were not found on the cited page.
- **P9**, speech benchmark. The figures match the source, but its README says the test was commissioned expecting Sarvam to win, so "independent" may not be fair.

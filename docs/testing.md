# What was tested, and what was not

Times are India time. "Real models" means live calls to Claude and Sarvam. Costs are measured.

## Checks with fake models

`npm test`, free. Last run 31 December 2026: **154 of 154 passed**. The deploy does not run them, so they are run by hand before each push.

| File in `tests/` | Covers |
|---|---|
| `agent.test.ts` | Stages, limits, opt-outs, booking, claim and wording checks |
| `fixes.test.ts` | One test or more for each fix made after review |
| `outreach.test.ts` | The simulated inbox: three emails, who can open them, skipping days, limits, subjects and status |
| `followups.test.ts` | Follow-ups after a yes and after silence, no penalties in them, meeting times and holidays, IDFC FIRST Bank's 15-day rule |
| `language.test.ts` | Four languages, switching part-way, translation checks |
| `citations.test.ts` | The sources listed under each message |
| `leads.test.ts` | Fact checks, scoring, personal names, hostile pages, failed companies, and that researched leads never reach outreach |
| `thesis.test.ts` | The hand scores and comparison on `/leads`, that the RBI order and fine stay out of prompts and messages, and the saved copy used if the database fails |
| `store.test.ts` | Saving, locking and daily limits, in memory and in Postgres |

## Checks with real models

All last run on 30 December 2026, before the lead research was added. **They have not been repeated since**, so they do not cover the Outreach page, the current follow-up rules and meeting times, or the 15-day rule.

| Check | Last result | Cost | Finished |
|---|---|---|---|
| `npm run test:live`, whole conversations | 34 of 34 passed | $1.06 | 23:57 |
| `npm run check:chips`, suggested replies read as intended | 104 of 104 | $0.03 | 23:57 |
| `npm run check:meaning`, altered translations caught | All passed | $0.02 | 23:57 |
| `npm run check:indic`, openers in Sarvam's own wording | 23 of 24. Claude wrote the other one | $0.73 | 23:57 |
| `npm run check:yes`, short yes and no replies | No failures | $0.48 | 23:52 |

Results vary between runs. In the run before the last one, 103 of 104 suggested replies were read as intended and Sarvam wrote 22 of 24 openers. The yes and no check was not repeated after the last wording changes to prices and GST.

## The research run

31 December 2026, 00:09. Six companies, $2.44, about two and a half minutes. Of 68 facts in the saved run, 32 passed every check, 34 failed at least one, and 2 are kept internal because they concern rulings. The full record, with the reason for each rejection, is in [run.json](../data/leads/run.json).

Checked by hand afterwards:

- Star Health's 17,828 complaints for April to December 2025 match the total in its own filing.
- The saved text was scanned for personal names, emails and phone numbers. None were found.
- No verified fact mentions a fine, penalty, fraud or court case.

After this run, the rule for what counts as evidence of need was tightened and the filter for personal names was widened. The saved facts were scored again under the new rule. The paid research was not repeated.

## Not tested

- The current follow-up wording, including SBI General's, with real models. It has only been checked with fake models and fixed wording.
- The Outreach page by an automated check with real models. The site's owner tried it by hand on a Vercel preview and reported that it worked. No results were recorded.
- A full conversation on the live site, with a recorded result, since the last language changes.
- Hindi, Marathi and Telugu wording, by a fluent reader.
- The site on a real phone. Pages were checked in phone-sized browser windows only.
- A second research run, so nobody knows yet how much the list of companies changes from run to run.

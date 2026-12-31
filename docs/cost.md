# Cost per conversation

Measured on 2026-12-30 from the token usage the APIs returned, over 16 English conversations against simulated prospects.

- Mean: $0.0537. Median: $0.0534. Range: $0.0285 to $0.0998.
- Covers the agent only. Playing the prospect cost a further $0.0006 each.
- Agent messages: 52. Rewritten after a failed check: 4. Replaced with fixed wording: 0.
- Outcomes: NURTURE 9, REFERRED 4, BOOKED 2, OPTED_OUT 1. These are simulated and are not a forecast.

| Job | Calls | Failed | Mean cost per conversation |
|---|---|---|---|
| plan, claude-opus-5-6 | 16 | 0 | $0.0114 |
| write, claude-sonnet-5-6 | 56 | 0 | $0.0404 |
| check, claude-haiku-5-5 | 55 | 0 | $0.0007 |
| classify, claude-haiku-5-5 | 36 | 0 | $0.0011 |

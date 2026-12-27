# By the Minute: review

| Review | Rounds | Last scores |
|---|---|---|
| Design critic | 3 | **rework**: finish 3, the rest 4 or 5. Its slips are fixed since, and nobody has reviewed the fixes |
| First-screen critic | 2 | pass, 24 of 30 |
| Product reviewer | 1 | pass, 4 in every score, needs in-app proof |
| Readers | 2 | 13 screens unsure, 9 for one reason, fixed since |
| Finish pass | 2 | 72 rows, then 34 |

## Promises and their tests

| Promise | Test |
|---|---|
| 16 minutes with 2 free at $1 pays $14, and $1 comes back | `test_sixteenMinutesWithTwoFreeIsFourteen` |
| Nobody pays past their limit, or for minutes that weren't counted | `testFuzz_nobodyPaysMoreThanTheirMinutes`, `src/domain/meter.test.ts` (property) |
| No answer to "Still talking?" and the clock pauses | `test_clockStandsStillUntilTheCallerKeepsOn` |
| A forgotten Stop costs one stretch at most | `test_forgottenStopCostsOneStretch` |
| Unanswered, or never started: all of it comes back | `test_unansweredGoesBack`, `test_readyThenNeverStarted` |
| The seller can end it for less, never for more | `test_sellerEndsItForLess`, `test_sellerCannotTakeMoreThanTheClock` |
| A price that just changed is refused | `test_changedPriceIsRefused` |
| A room holds one person at a time | `test_walkInStartsAtOnceAndHoldsTheRoom` |
| Only the people on the page can read a caller's note | `src/domain/seal.test.ts` |
| The whole call works from the chat | `src/worker/script.test.ts` |

## Not tested inside the Polkadot app

Every screen ran on the sample, in a browser. Not run in the app: signing in, opening a page, putting money in, starting, stopping, the chat, notifications and the live signals between phones. On Paseo, outside the app, two tiny calls went through: one paid for 2 minutes with the rest sent back, one taken back whole.

## Weak spots

- **It pays for time, not for an answer.** Either side can stop at the worst moment.
- **A Stop lands a few seconds after the tap,** and a forgotten one costs up to ten minutes.
- **Nobody checks who a seller is.** A page's name is whatever its owner typed.
- **The payments are public:** which accounts, when, how long and how much. The number and note are sealed.
- **A new phone** may not open the notes of asks still waiting.

The rest is in [reviews/weak-spots.md](reviews/weak-spots.md).

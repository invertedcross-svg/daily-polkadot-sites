# Fair Shake: review

Built 15 to 16 Dec 2026 as a one-off test of the stricter recipe. Live at https://fair-shake-dec16.paseo.li. Contract and live-review evidence below; anything not seen inside the Polkadot app is under "Untested".

## Toy tests
1. **The contract is a database:** passes. FairShake holds the money and enforces the entry window, the sealed draw, the misses ledger, refunds, forfeits and withdrawals; a server holding the same rows could pick who plays or keep the fees.
2. **One person can use all of it alone:** passes. The core moment is a draw among many entrants; the page shows everyone in the drum, the order with reasons, the teams and the roll call.
3. **The Polkadot part is a token:** passes. Every area changes what people can do (see "Stack depth").
4. **The demo is the product:** passes. The real flow (create, open a week, enter with the fee, close, draw, drop out, settle, withdraw) ran end to end on Paseo in the contract smoke test with three accounts, and the page drives the same calls in the app.
5. **No hard part:** passes. The draw with a proved longest wait, and exact balanced teams by search with pruning, both property-tested; the roll-call fold that pins a signer per player.
6. **Nobody would come back:** passes. The game is weekly: entries open, the draw, game day, and whoever missed out is first next week.
7. **It looks like a template:** passes. The sprung-floor look, the court figure, stencil kit numbers and a two-column desktop composition.
8. **It ignores the app:** passes. A room in Chats per game with buttons to enter, pay, drop out and say you're on the way; a reminder before kick-off; names from usernames; the app's theme.

## Minimums
| Bar | Evidence |
|---|---|
| Useful | Weekly drop-in groups; replaces the group-chat list, OpenSports and Spond; 16 sourced complaints; the scenario with Maria, Sam, Luca, Kurt and the group in `PRODUCT.md`; the demo plays it (`src/demo.ts`) |
| Deep | `algorithm` (`src/domain/draw.ts`, `src/domain/teams.ts`), `crypto` (block-hash-seeded keccak tickets, ring-VRF proofs), `multiparty` (open, sealed, drawn, settled with deadlines both ways), `identity`, `realtime` (`src/domain/rollcall.ts` and the statement store) |
| Stack-deep | `contracts`, `identity`, `statements`, `app`; the bar check found both halves of each in `src/` |
| Technical | 31 Foundry tests including a fuzz test of the longest wait; property tests in `draw.test.ts`, `teams.test.ts`, `rollcall.test.ts`; `view.test.ts` checks every step the page offers succeeds on the contract's rules; `logic.test.ts` covers the chat worker |
| Native | Product chat worker (`src/worker`, `polkadot-app-deploy.config.ts`), notifications, usernames, host storage and theme (`src/chain/host.ts`) |
| Polished | See "Polish", from the live review |

## Stack depth
| Area | The person's words | The flow | Removal test |
|---|---|---|---|
| `contracts` | "Nobody, not even Maria, can pick who plays, and my €6 comes back if I don't get a place." | Every step of the week writes to FairShake (open, enter with the fee, close, draw, leave, settle, withdraw); the page and the chat read the game, the week and the entries back | With a server instead, players must trust whoever runs it with both the list and the money; the organiser could reorder, and refunds would be by hand again |
| `identity` | "In a one-place-per-person game, nobody can grab two places with two accounts, and nobody sees my ID." | Entering a people-only game makes a ring-VRF proof in the app (`createRingVRFProof`), which the contract checks through the personhood precompile, and the alias becomes the entry's key, so the misses ledger follows the person, not the account | Without it, one person with three accounts gets three tickets and three misses records |
| `statements` | "On game day I can see who's on the way and who's running late, and nobody can say it for someone else." | Game day: each player publishes a signed signal on `fair-shake/v1/rollcall/<week>`; every page subscribes and folds the latest per player, verified against the entry list read from the contract | Without it the organiser counts heads in the group chat; a server could fake who confirmed |
| `app` | "I entered and paid from the chat on the bus, and got a reminder an hour before." | The worker reads the contract every few seconds and posts each change once into the game's room with buttons; a button sends the same contract call as the page, after a confirm card naming the fee; the page schedules a notification for kick-off | Without it, people go back to the group chat to find out what happened and to be told to pay |

Two areas on the same flow: the `identity` proof is checked by the `contracts` gate on entry; the `contracts` state drives the `app` chat; the `contracts` entry list decides whose `statements` count in the roll call.

## Invariants
| Promise | Checked by |
|---|---|
| The draw is a fair ordering of exactly the entries | `draw.test.ts` "the draw is a permutation of the entries", "deterministic and doesn't depend on entry order" |
| Whoever missed more weeks is always ahead | `draw.test.ts` "whoever missed more weeks is always ahead of whoever missed fewer"; `test_draw_whoeverMissedGoesFirstNextWeek` |
| A regular never waits more than ceil(E/C) - 1 weeks in a row | `draw.test.ts` "regulars never wait more than ceil(E/C) - 1 weeks in a row"; `fake.test.ts` "regulars never wait longer than the promise, whatever the hashes"; `testFuzz_regularsNeverWaitTooLong` |
| Nobody can know the draw while entries are open | `test_draw_sealedToAFutureBlockHash`, `test_enter_closedAfterDeadlineAndDuringDraw`; `draw.test.ts` "a different block hash gives a different seed" |
| The organiser can't choose who plays | `test_organiserCannotChooseWhoPlays` |
| The money always adds up: what's held equals fees paid minus refunds and payouts | `fake.test.ts` `solvent()` after every scenario; `test_settle_paysOrganiserRefundsWaiting`, `test_cancel_refundsEveryoneAndRestoresMisses`, `test_withdraw_reentrancyGetsNothingExtra` |
| A drop-out's place goes to the first person waiting, and their fee comes back | `test_leave_placeGoesToFirstWaiting`; `fake.test.ts` "dropping out hands the place to the first on the waiting list" |
| One place per person in people-only games, and a copied proof is useless | `test_enterAsPerson_onePlacePerPersonAcrossAccounts`, `test_enterAsPerson_copiedProofIsUseless`, `test_enterAsPerson_checksTheProofBoundToTheCaller` |
| Teams' sizes differ by at most one and the gap is the smallest possible | `teams.test.ts` "every player is on exactly one team…", "the gap is the smallest possible (brute force on small groups)", "never worse than a snake draft" |
| Nobody can say "on my way" for someone else | `rollcall.test.ts` "the player's own signature outranks any other key", "once a key is pinned for a player, another key can't speak for them" |
| Every button the page or the chat offers works at that moment | `view.test.ts` "every step the view offers succeeds on the contract's rules, for anyone, at any moment"; `logic.test.ts` "every button the chat shows maps back to a step the view offers" |

## Musts
Gone through sections 2 to 5 of RECIPE.md one by one.
- **Stack plan:** four areas with the three questions answered; a pattern from Mandate and `polkadot-chat-agents` named in `PRODUCT.md`; each capability has a fallback; `ECOSYSTEM.md` row added.
- **Design:** eleven sources tied to decisions; tokens for light and dark in OKLCH with semantic names; the Shake described; no Unbounded.
- **Contract:** no owner powers, custom errors in plain words, events for every change, bounded loops, pull payments, Foundry tests for every function, error and listed attack, and the review in `DESIGN.md`.
- **Chat:** a worker sharing `src/domain` and `src/state` with the page, ASCII bundle, codec swap for Android 1100, event-to-message tests.
- **Fixed during the build:** forge failures hidden by `tee` in CI; the shared deploy tool sent constructor arguments the way Paseo Next now refuses; the smoke helper couldn't send value or fund a third account; a property test that never finished because fast-check's default size never makes 32-player groups.

## Scores
| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 4 | The home page says "No more racing for the last spot." next to a sample court, with "See a week play out" and "Start a game" in the first screen |
| Visual craft | 4 | The sprung-floor look is distinct; the Shake and the status card carry it. Light seen live on phone and desktop; dark only in the CI screenshots |
| Interaction quality | 4 | The Shake animates the draw in order; every signing step goes through a review sheet with Not now; keyboard paths for sheets and levels |
| Accessibility | 4 | axe in CI across eight states in light and dark; native radios and dialogs; the court has a text summary and the order is a list |
| Performance | 4 | The first screen paints before the chain loads; the chain client loads after first paint |
| Robustness | 4 | Timeouts on every host call, can't-reach-Paseo, not-found and broken-link states, dry runs before every write, no resubmits on timeout |
| Depth of Polkadot use | 5 | Contract rules and money, block-hash-sealed draw, personhood proofs checked on chain, statement-store roll call, chat worker acting on the contract |
| App integration | 4 | A room per game in Chats where people enter, pay, drop out and answer the roll call; notifications; usernames; theme. Not yet seen inside the app |

## Polish
Live review on 15 Dec 2026 at https://fair-shake-dec16.paseo.li through the dot.li browser bar, signed out, on a 500 px phone window and a 1280 px desktop window, light theme.

- **Walked through:** the home page; game 1 (the smoke test's game) read from Paseo and listed under "Your games"; the whole demo week on the phone (enter, skip to closing, close, the sealed countdown, run the draw, the Shake, teams, "Check the draw yourself" with all three checks passing, game day with the roll call, after the game, settle); the same week on desktop up to the draw; the create form with an empty name, then its review sheet (closed with Not now, nothing sent); a game number that doesn't exist.
- **Fixed after the review (14), in 1.0.1:** a cancelled week now says the fees came back instead of "Nobody has entered yet"; "Connecting…" turns into a sign-in line after six seconds outside the app; the demo's share card links the demo, not the real game 1; the header no longer wraps "Fair Shake" on phones; the open-week line no longer says "if more than 12 enter" when 13 have; demo skip buttons go away once their moment has passed; only the newest chat post keeps buttons; the draw scrolls into view before the Shake plays; the check card had a layout clash that made it overflow sideways on phones and split its heading on desktop; the roll-call buttons show which one you picked; "Say if you're on your way" leads on game day; the level help no longer says nobody sees it, since entries are public; every row of the order no longer repeats "In on the ticket"; the create form's lines are tidier ("1 hour", no repeated phrase, errors clear as you type).
- **Seen and left:** the chat preview for game 1 counts entries from the current state, so after a drop-out it says 2 where 3 had entered; the court's halves aren't in the team colours (the rings show the teams); the dot.li bar sits over the middle of the header on desktop, which is the host's chrome.
- **Not checked live:** the dark theme (axe in CI covers it in eight states), and anything inside the Polkadot app.

## Adversarial
- **Hostile:** entering twice or with two accounts (refused, or keyed on the personhood alias), entering for someone else (every write uses the caller; proofs are bound to the caller), entering or leaving after seeing the block hash (entries are frozen once sealed), an organiser who never closes or draws (anyone can), an organiser who wants the money early (paid only at settle, after kick-off), dust or wrong fees (exact fee only), a flood of entries (48 at most), reentrancy on withdraw (credit zeroed first), spamming the roll call (only entrants' signals count, and the first key that speaks for a player is pinned).
- **Confused:** the back button and two tabs read the same chain state; a refresh mid-sign shows the true state from the chain on return; pressing twice is stopped by the pending state; on a slow network a send says "still confirming" and never sends again; a link to a game that doesn't exist or a mangled link each have a page.

## Untested
Inside the Polkadot app: signing and sending every write from the page, the gas and statement allowances, the personhood proof (the product may need a People-chain grant), the roll call over the statement store, the chat worker (room, buttons, confirm card, payment by contract call, restart memory, the Android codec swap), notifications, usernames, host storage and following the app's theme.

# Reserved: review

The builder's evidence for each bar, then the independent reviewer's verdicts. The builder does not score the site; the scores are the reviewer's.

## Independent review

(The reviewer's rounds go here, newest first, words as written.)

## In-app proof

None yet. The owner is asked for a screenshot of the room in the Polkadot app's Chats, with the worker added by hand under Settings → Debug menu → Product bots → Add product (`https://worker.reserved-dec18.paseo/worker.js`). Until then, everything in the chat has run only against the in-memory fake and the tests (see "Untested").

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (Marisol, who owns a 40-seat restaurant in Little Havana and takes bookings by WhatsApp, Instagram and phone into a paper book; her guests Daniel and Sofía; 36 dated, sourced quotes from restaurant owners, trade press and diners' reviews).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (WhatsApp Business plus a paper book, OpenTable, Resy, SevenRooms, TheFork, Tablein, Eat App).
3. Original: `site.json` `originality` (shape `place`, nearest `sign-off-dec16`, `settle-tab-dec06`, `arrivals-board-dec12`), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (WhatsApp Business, OpenTable for Restaurants, OpenTable for diners), `public/hero/book-phone.png` and `public/hero/plan-phone.png` from the live site at 500px, the 390px screenshots in the Quality checks run.
5. Chat in the Polkadot app: not yet proven (see "In-app proof").
6. README and hero screenshots: `README.md` ("Why it's useful", "How it works", "Why Polkadot", "For developers"), `public/hero/book-phone.png`, `public/hero/plan-phone.png`, `public/hero/plan-desktop.png`, the home screen's hero picture, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (round 2: Verdict: build) and "Independent review" above.

## Minimums

- **Useful:** the pitch and scenario in `PRODUCT.md` (Cevichería Marisol, Daniel's table for four on Saturday at 8, Sofía's birthday candle, Hannah running 15 minutes late, two phone bookings at 4 pm). The sample (`src/demo.ts`) plays that Saturday with the same names, tables and times from fixed keys, so it ends the same way every run; the live site's plan shows "11 bookings · 38 guests · 7 seated · 1 running late".
- **Deep:** `algorithm` (fitting parties to tables over time: the smallest free table that fits, best fit in time, and a valid plan for several phone bookings saved together whenever one exists, including one that needs a swap; property-tested in `src/domain/tables.test.ts`), `crypto` (names, phones and messages sealed between the guest's and the restaurant's keys with X25519 and XChaCha20-Poly1305, `src/domain/seal.ts`), `multiparty` (book, change, late, coming, cancel, arrived and no-show between a guest and a restaurant, with deadlines both ways, a deposit that comes back by default if the restaurant marks nothing, and refunds that wait in `owed` if a transfer is refused).
- **Stack-deep:** `contracts`, `assets`, `identity`, `app`; see "Stack depth".
- **Technical:** 47 unit and property tests (`npm test`, passing in Quality checks run 50369092123), with fast-check properties for the table fitting, the time grid across daylight saving, the sealing and the chat parser; 38 Foundry tests including `testFuzz_CashAndTablesStayConsistent` (`contracts/test/Reserved.t.sol`, 38 passed in the same run); adapters with timeouts and an in-memory fake in `src/chain/`. The contract's smoke round ran on Paseo Asset Hub in the "Deploy contract to Paseo" run 50360877284: the Test Kitchen restaurant with 8 tables, a booking for 2, the same table and time refused for a second party, a cancel that frees the table, and a personhood read.
- **Native:** the product chat (`src/worker/`): a home room, a room per restaurant for each guest and a bookings room for each owner; booking by text in English and Spanish ("table for 4 saturday at 8", "mesa para 4 el sábado a las 8") with numbered times, changes ("make it 6"), "late 15", messages both ways, the reminder the day before with "Yes, we're coming" or "Cancel booking", the owner's new-booking, late, cancel and message posts, the day's list from 10 AM, and arrived or no-show from the owner's room. Plus notifications, the username, host storage, the app's theme and links that open a restaurant inside the app. All unproven inside the app (see "In-app proof").
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "Online, phone and walk-in bookings go in one book that won't give a table twice, and nobody charges me per guest for it."
- The flow: every step of a booking is a contract call (`book`, `addBookings`, `change`, `late`, `coming`, `note`, `cancel`, `restaurantCancel`, `arrived`, `noShow`, `claim`). `book` and `addBookings` refuse a party at a table too small (`BadTable`) or a table already held for any part of the stay (`TableTaken`); the page and the chat read `restaurant()`, `bookingsBetween()` and `notes()` back for tonight's plan.
- The removal test: with a spreadsheet or a server in its place, the chat's instant answer and Marisol's phone bookings are two lists that can promise the same table, and someone has to run and pay for the server.

**Assets (CASH)**
- The person's words: "For a table of six I leave $60, and it comes back when we arrive or if we cancel by 5 pm."
- The flow: a restaurant sets a deposit from a party size up; the guest approves CASH and `book` pulls it; `arrived` or a cancel before the cutoff returns it, `noShow` or a late cancel pays the restaurant, and if the restaurant marks nothing within a day the guest takes it back with `claim`. A refused transfer waits in `owed` for `withdraw`.
- The removal test: without it, a deposit is a card hold run by a platform that decides who is a no-show and keeps a cut.

**Identity (People chain personhood)**
- The person's words: "With verified people only on, one person can hold two upcoming bookings here, and a guest I block stays blocked whatever account they use."
- The flow: `book` reads the guest's personhood status and alias (`personOf`); a people-only restaurant refuses unverified guests (`NotAPerson`), counts upcoming bookings per alias (`TooMany`) and checks blocks by alias (`IsBlocked`). Off by default.
- The removal test: without it, a reseller books every Saturday table from fresh accounts and a block lasts until the next account.

**App (the Polkadot app as host)**
- The person's words: "I write 'table for 4 Saturday at 8' in the restaurant's chat at 11 pm and I'm booked before I put my phone down; Marisol sees it in her bookings chat in the morning."
- The flow: the worker in each person's own app reads the book, answers typed requests with numbered times, asks before the transaction that books, changes or cancels, posts each change once, schedules the reminder the day before, and tells the owner about new bookings, late notices, cancels and messages; "Open the restaurant" opens the page at that restaurant.
- The removal test: without it, guests go back to WhatsApp, where nothing answers until the owner looks up from the stove.

## Invariants

| Promise | Test |
|---|---|
| No two parties are ever at one table at the same time | Foundry `test_NoTwoPartiesOverlapAtOneTable`, `test_OverlapIsCaughtAcrossMidnightUtc`, `test_EntriesInOneSaveCannotOverlapEachOther`, `testFuzz_CashAndTablesStayConsistent`; `src/domain/tables.test.ts` "the chosen table always seats the party and is free for the whole stay" |
| A party never gets a table too small, and gets the smallest that fits | Foundry `test_BookRejectsBadRequests`; `src/domain/tables.test.ts` "Daniel's four at 8 on an empty Saturday gets a four-top, not the six", "best fit in time" |
| Several phone bookings save together whenever any plan fits them | `src/domain/tables.test.ts` "saving several entries at once: a valid plan whenever one exists, and only then", "a plan that needs a swap" |
| Every slot offered is a real one in the restaurant's own time | `src/domain/schedule.test.ts` "every slot is on the contract's grid, inside the hours, on the right local day, in order", "daylight saving", "India's half-hour offset" |
| A deposit always ends with the guest or the restaurant, never stuck | Foundry `test_ArrivedReturnsTheDeposit`, `test_CancelBeforeTheCutoffRefunds`, `test_CancelAfterTheCutoffPaysTheRestaurant`, `test_NoShowAfterTheGrace`, `test_GuestTakesTheDepositBackWhenNothingWasMarked`, `test_RefusedRefundWaitsInOwed`, `testFuzz_CashAndTablesStayConsistent` |
| A no-show can't be marked before the grace runs out | Foundry `test_NoShowAfterTheGrace`, `test_LateHoldsTheTable`; `src/worker/bot.test.ts` "the owner marks arrivals and no-shows from the room, not before their time" |
| Only the guest or the restaurant changes a booking | Foundry `test_OnlyTheGuestOrTheRestaurantChanges`, `test_OnlyTheGuestCancelsBeforeTheStart`, `test_OnlyTheOwnerSavesEntries`, `test_RulesOnlyByTheOwnerAndKeepTheGrid` |
| Names, phones and messages are readable only by the guest and the restaurant | `src/domain/seal.test.ts` "Sofía's candle request: Marisol reads it, and so does Sofía later; nobody else can", "a changed byte is refused rather than misread", "seal then open gives back any text, for any pair of keys" |
| A people-only restaurant counts people, not accounts | Foundry `test_VerifiedPeopleOnly`, `test_BlockingStopsTheGuestAndTheirOtherAccount`, `test_NoPrecompileMeansNoVerifiedBookingsButOthersStillWork` |
| Each chat post goes out once, in the guest's language | `src/worker/logic.test.ts` "a new booking is confirmed once, in the guest's words, and a change is posted once", "Spanish rooms get Spanish words, with 24-hour times", "an old booking seen for the first time is remembered without a post" |
| Chat options can't act on a booking they weren't offered for | `src/worker/logic.test.ts` "action ids and room sources round-trip, and junk is refused", "typed replies pick options by number, words, yes/no and time" |
| What a guest types never crashes the parser or loses their words | `src/domain/parse.test.ts` "parse never throws, and a message keeps the guest's words" |
| Money survives the words people type | `src/domain/money.test.ts` "any whole-cent amount survives a round trip through the words" |

## Musts

- Architecture: `src/domain` pure, `src/chain` one adapter per capability with timeouts plus an in-memory fake, `src/ui`, `src/screens`, `src/worker` sharing `src/domain`; TypeScript strict; the chain client loads after first paint. Done.
- Money in `bigint` with CASH's 6 decimals; dollars shown with symbol and grouping. Done (`src/domain/money.ts`).
- Demo mode on the fake, the scenario's names and times, fixed keys, four moments reachable by links. Done.
- Tests: domain unit and property tests, worker tests, Foundry for every function, error and listed attack. Done.
- `quality.json`: nine states including the four sample moments, the booking sheet, a booking's detail, the sign-up form and a broken link. Done; all 36 screenshots (phone and desktop, light and dark) in Quality checks run 50369092123 had no overflow, console error or serious axe issue.
- Interaction: in-page sheets that name the outcome, no `window.confirm`, transform and opacity motion only, reduced motion honoured, 44px targets. Done.
- Transaction UX: the sheet says what the call does, the table, the time, any deposit and when it comes back, and what becomes public; status words through approval and sending ("Waiting for your approval in the Polkadot app…", "Sending to Paseo…"); plain-words errors that say whether anything was sent. Done.
- Space: one column on phones with the Book button pinned at the bottom; tonight's plan scrolls sideways with the table numbers pinned and opens at the time now; on desktop the whole evening fits. Done.
- Accessibility: landmarks, `<dialog>` sheets with focus in and back, labelled controls, tabs with arrow keys, chips with pressed states, each plan bar named by its visible text plus time, party, table and state. Done.
- Contract: no owner or admin, 20 custom errors mapped to words, events for every change, bounded loops, views for other sites listed in `ECOSYSTEM.md`. Done; deployed with a smoke round.
- Product chat: posts each change once, numbered options for every next step, a confirm before each transaction, typed messages answered in English or Spanish, "Open the restaurant" to the page. Done in code; unproven in the app.
- Listing: README row, `ECOSYSTEM.md` row, `docs/ideas.md` row. Done.
- Never Unbounded: DM Serif Display and DM Sans. Done.
- Worker code is ASCII only: `build-worker.mjs` fails the build on any other byte and prints where it is; regexes that hold accented letters use `\u` escapes, because esbuild doesn't escape them.
- **Fixed during the build:** non-ASCII bytes in the worker from regex literals (above); a plan bar whose spoken name didn't match its text (axe label-content-name-mismatch); the plan opening at 5 PM with "now" off the right edge; the Book button below the fold on a phone; the chat preview closing on every 15-second refresh; day checkboxes shrinking on the sign-up form; "Add the restaurant's name" shown as an error before anyone typed; "1 people".

## Polish

Checked live on Paseo (reserved-dec18.paseo.li) through the dot.li browser bar, signed out, in a 500px phone window and a 1280px desktop window, light theme. The Quality checks run adds 390px and desktop shots in light and dark with overflow, console and axe checks.

- **First screen:** "Bookings, with a chat for every table", with "Add your restaurant" and "See a sample restaurant", a line for guests ("Use the link the restaurant gave you, or see your bookings"), and a real screenshot of booking at the sample restaurant. The restaurant page leads with the name, hours and rules, then "Book a table" with the Book button pinned in thumb reach.
- **Real content everywhere:** the sample is the PRODUCT.md Saturday (Marisol, Daniel, Sofía, Hannah, Kevin, the Bakers); empty states say what will appear.
- **Numbers and times:** times in the restaurant's own zone with the zone named ("Time (EST)"), "Today, Sat 19 Dec", "held to 8:15 PM", "11 bookings · 38 guests · 7 seated · 1 running late", plural forms, "1 person".
- **Tonight's plan:** one lane per table, seated parties in green, parties to come in pink, a late party's held time hatched in amber, a red line at the time now, table numbers pinned while the evening scrolls sideways, and the same evening as a list by time underneath.
- **Copy:** buttons say what happens ("Book Sat 19 Dec, 8:00 PM for 4", "Save 2 bookings", "Add my restaurant"); the booking form says who can read the name, phone and note; the sign-up says "No monthly fee, no fee per guest".
- **Craft details:** a drawn table-and-chair mark, favicon, title, description and share image; designed focus rings; tabular figures; chevrons on folding rows.
- **Dark mode:** its own palette in `src/tokens.css`; seen only in the CI screenshots.
- **Edges:** a broken link has its own page ("This link is missing part of its number"); Paseo out of reach keeps the last bookings with "Couldn't reach Paseo just now, so this may be out of date"; a paused restaurant says online bookings are paused and to call; full times are greyed out with "No table for 4 left this day. Try another day, or fewer people."; outside the Polkadot app the page reads from Paseo and an action says to sign in first.

## Adversarial

- **Two channels promising one table:** the contract refuses any overlap at a table, whoever books; phone bookings saved together are checked against each other too.
- **Six people at a table for four:** refused by the contract (`BadTable`) and never offered by the page or the chat.
- **A reseller or a bot taking every Saturday table:** a guest can hold at most four upcoming bookings per restaurant; with verified people only on, two per real person, whatever accounts they use.
- **A restaurant keeping a deposit unfairly:** a no-show can only be marked after the start plus the grace (more if the guest said they're late); if the restaurant marks nothing within a day, the guest takes the deposit back; the restaurant's marks are public.
- **A guest cancelling at the last minute to dodge a deposit:** after the cutoff the deposit goes to the restaurant; before it, it comes back.
- **Reading other people's names or messages:** they're sealed to the guest's and the restaurant's keys; the contract stores only ciphertext, and a changed byte is refused.
- **Acting twice or out of order:** each write checks the booking's state and time; chat options carry the booking id and are refused for anything else.
- **A confused person:** the back button and two tabs read the same chain state; a second press is stopped while sending; a slow network keeps the last list with a note that it may be out of date.

## Untested

Everything that needs the real Polkadot app has only run against the fake and the tests:
- the rooms in the app's Chats: booking by text, numbered times, changes, "late 15", messages both ways, the reminder the day before, the owner's posts and the day's list;
- signing `openRestaurant`, `book`, `addBookings`, `change`, `late`, `cancel`, `arrived` and `noShow` from the page and from the chat, and the app's approval prompt;
- a CASH deposit end to end (approve, book, arrive, refund), and sealing between two real accounts' keys from `deriveEntropy`;
- the personhood precompile with a real verified person (the smoke round's account reads as unverified);
- notifications, host storage, the username lookup, the theme and opening a restaurant inside the app.

The contract itself is tested on Paseo Asset Hub by the smoke round.

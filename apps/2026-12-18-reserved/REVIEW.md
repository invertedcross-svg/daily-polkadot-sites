# Reserved: review

The builder's evidence for each bar, then the independent reviewer's verdicts. The builder does not score the site; the scores are the reviewer's.

## Independent review

### Round 1, 18 Dec 2026 (fresh reviewer, general-purpose subagent with the final review prompt; headings demoted to fit this file, words as written)

#### Reserved: independent final review (18 Dec 2026)

The live site (reserved-dec18.paseo.li) was blocked by this environment's network, so this review is based on the 13 screenshots, the README and hero images, PRODUCT.md, REVIEW.md and the source code.

##### Step 1: first impression (before reading the builder's notes)

**What it is for.** A free booking page and table book for small restaurants. Guests pick a party size, day and time, then manage the booking in a chat in the Polkadot app. The restaurant runs the evening from a timeline of tables.

**Who would use it.** An independent restaurant owner who takes bookings by phone, WhatsApp and a paper book, and that restaurant's guests.

**Would I use it?** As a restaurant, I'd use the phone-bookings book and the evening plan. As a guest, only if I already had the Polkadot app. A browser visitor on the restaurant's shared link gets "You're looking at this in a browser. To book, open … in the Polkadot app and pick restaurant 1". In practice, almost every guest who follows the link from Instagram hits a dead end.

**First thing that looks worse than the reference apps.** The restaurant's phone view. The plan screen (phone-5) is a desktop Gantt chart squeezed into a sideways scroller:
- Tables 1, 5 and 7 show unnamed slivers of bars.
- Hannah's label "Hannah 2 · late 15" is cut by the red "now" line.
- Green and pink have no legend.

Below it, phone-7 repeats the same evening as a column of heavy cards about 110px tall. OpenTable GuestCenter uses dense rows. WhatsApp Business would never make you type `arrived 12` (more on that below).

##### Screen-by-screen problems

**phone-1, home**
- The hero picture is a cropped PNG of the booking form, with "How many people" sliced in half at the top of the phone frame. The desktop hero has the same crop.
- The picture shows the least distinctive part of the product (a form) instead of the chat or the plan.
- The primary button "Add your restaurant" sits at about 40% of screen height, not in the bottom third. The guest path is a small text link, "see your bookings".

**Headline vs. the product**
- The headline "Bookings, with a chat for every table" doesn't match what was built. The README says "a chat for every booking". The code (`bot.ts`) runs one room per restaurant per guest.

**phone-2, home chat**
- The chat is an HTML mock, `chatMock()` in `home.ts`, not a capture from the app.
- It shows options as numbered text ("1. Book 8:00 PM … ") with the guest typing "1". That reads like a phone menu ("press 1"), not WhatsApp, even though the worker actually sends `Actions` buttons.

**phone-3, desktop-2, guest booking**
- The sample banner (amber box plus four step pills) takes about 20% of every phone screen. Its copy is stilted and full of jargon: "Marisol is asleep; the book answers for her. Nothing here touches Paseo."
- The pinned "Book Sat 19 Dec, 8:00 PM for 4" bar covers the time grid. On desktop it hides the selected 8:00 chip, so the time you picked is under the button that names it.
- On desktop, the day chip "7" has a stray dark ring.
- On desktop, the pink "After you book" panel takes half the width to repeat steps already on the home page.

**phone-4, booked**
- The booking card (with a red left border) contains a "What the chat sent you" bubble, which is a card inside a card.
- The bubble ends with "1. Cancel booking" as plain text.
- At the bottom, the pinned button is a half-transparent red pill sitting on top of the "Book another table" heading. It looks broken.

**phone-6, booking detail sheet**
- "Cancel booking" is a full-width saturated red button with as much weight as the primary "Seated", stacked under it. A destructive action is shown as loudly as the main one.

**phone-8 and phone-9/10, phone bookings and sign-up**
- These are fine, sensible forms. "Goes to table 7 (4 seats)" is a genuinely good touch.
- The pill-shaped table preview chips in the sign-up only repeat the counters above them.

**Owner's chat**
- The owner's side of the chat is a command line. `OWNER_HELP` in `logic.ts` reads: "arrived 12: mark booking 12 as seated / no-show 12 / cancel 12 / reply 12 and your message".
- That is the opposite of "like people do today on WhatsApp".

**Hero screenshots**
- They are of the real product (the sample on the live site), but none shows the chat.
- `plan-desktop.png` shows the sample banner's pills ghosting through the see-through header.
- `plan-phone.png` has a blurred ghost shape in the header and unnamed bars cut off at the left.
- The README's only chat image, `proof/app-chat.png`, is a dead link: there is no `proof/` folder.

##### Against the owner's own request

She asked for "a restaurant table reservation platform for any restaurant which wants to sign up and can also send people info/management for their bookings like people do today on WhatsApp".

- **Sign-up for any restaurant:** delivered.
- **Booking page:** delivered.
- **Management:** delivered (the plan and phone bookings).
- **"Send people info/management … like on WhatsApp":** not delivered.
  - The chat has never been run in the app (REVIEW.md "In-app proof: None yet").
  - Today it only appears after adding the worker by hand under Settings → Debug menu.
  - The restaurant's side is typed commands in one shared room.
  - The restaurant has no way to message tonight's guests, send a menu or post "kitchen closes early".

**Copy.** Much better than the rejected idea, but strange lines remain:
- "the book answers for her"
- "Nothing here touches Paseo"
- "Sample: nothing goes on chain"
- "What the chat sent you"
- "pick restaurant 1"
- "late 15"
- the tab "Share and rules"

##### Step 3: gates and checks

**Gate 4, phone first: FAIL.**
- The guest booking page could sit next to OpenTable's diner app.
- The restaurant side couldn't:
  - a squeezed desktop Gantt with clipped, unlabelled bars;
  - a column of heavy cards (phone-7);
  - a card inside a card (phone-4);
  - a sample banner eating a fifth of every screen;
  - a pinned bar overlapping content (phone-3, phone-4, desktop-2).
- The home screen's main action is not in thumb reach.

**Gate 5, chat in the app: FAIL.**
- No proof. REVIEW.md says the chat ran only against the in-memory fake.
- The only chat on the site is an HTML mock with numbered text instead of buttons.
- The owner's room is a command interface.

**Gate 6, explained: FAIL (narrowly).**
- The README's first line and the home headline are clear within ten seconds, and the hero shots are of the real product.
- But:
  - the headline selling point, the chat, has no real screenshot anywhere, and its README link is dead;
  - the crops show clipped labels and ghost artifacts;
  - the first screen never says that guests without the Polkadot app can't book. PRODUCT.md promised the honest limits "on the site's first screen".

**The owner's Fair Shake points**

| Point | Fixed? | Why |
|---|---|---|
| UI on mobile | Partly | The guest page is good; the restaurant phone views are not. |
| Real purpose | Partly | The purpose is real (it is her idea), but the shared link dead-ends for any guest without the Polkadot app, which is nearly all of them. |
| Chat integration | No | Unproven, and the owner's side is a CLI. |
| Hero screenshots | Partly | Real, but no chat, cropped, and one dead link. |
| Why it's useful | Yes | The README's "Why it's useful" is concrete and sourced. |
| Creativity | Modest | A literal OpenTable-lite. The evening plan with the hatched late hold is the one original visual idea. |

**Toy tests (RECIPE.md, "The bar, made concrete")**

- **Pass:**
  - 1: the contract enforces no double booking and no table too small.
  - 2: a guest and a restaurant both act.
  - 5: table fitting is property-tested.
  - 6: nightly service and day-before reminders bring people back.
  - 7: the desktop has its own layout, though the four-card feature row on desktop-1 is template-like.
- **Fail:**
  - **4, the demo is the product.** The core moment (a guest books, says "late 15", the owner sees the table held) has only ever been seen in the sample on the fake chain. Signing `book`, `change`, `late` and `arrived` from the page or the chat is listed under "Untested".
  - **8, it ignores the app.** It fails on evidence: nothing shows it behaving any differently inside the app.
- **At risk:**
  - **3, the Polkadot part is a token, for identity.** Personhood is off by default and has never been read for a verified person. The CASH deposit has never run end to end.

##### Step 4: scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 3 | The headline and lede are clear, but "a chat for every table" is wrong (it is a room per restaurant), the sample banner talks about Paseo, and the first screen hides that guests need the Polkadot app. |
| Visual craft | 3 | A coherent serif-and-burgundy system and a good booking page, but a clipped hero mock, a pinned bar ghosting over content, a clipped Gantt on phone, heavy card lists and ghosting in the hero images. |
| Interaction quality | 3 | A Book button that names the booking, a detail sheet, and auto table assignment for phone bookings are good. But the selected time hides under the pinned bar, Cancel is as loud as Seated, the guest chat is shown as "reply 1" and the owner chat is `arrived 12`. |
| Accessibility | 3 | Axe is clean per CI and the dialogs and labels are sound. But table labels and bar text are about 11–12px, plan bars are about 32px tall (under 44px), and status relies on green vs pink with no legend. |
| Performance | 3 | Unverified: the live site was out of reach. Hero PNGs are 70–100KB and the chain client is said to load after first paint. Nothing measured. |
| Robustness | 2 | The contract has 38 Foundry tests and a smoke run on Paseo. But no real guest booking, change, late notice, deposit or seal between two real accounts has ever run in the app. |
| Depth of Polkadot use | 3 | The contract genuinely enforces the book. CASH deposits are optional and unrun. Personhood is off by default and never read for a real person. Sealing via `deriveEntropy` is untested. |
| App integration | 2 | A real worker exists with `Actions` buttons and notifications, but there is no proof, it needs the Debug menu to install, and the owner's room is a command line. |

##### Step 5: the three changes that matter most

1. **Make the chat real and make it the hero.**
   - Get the worker installable without the Debug menu, and capture the guest room in the Polkadot app with real buttons ("Book 8:00 PM", "Running late", "Cancel"), not typed "1".
   - Replace the owner's `arrived 12` / `reply 12 …` commands with a card per booking (Seated · No-show · Reply) and a "Message tonight's guests" action. That is the WhatsApp-style "send people info" the owner asked for.
   - Put those captures in `proof/`, the README and the home hero, replacing the cropped form.
2. **Run the core flow end to end on Paseo inside the app and record it.** Book with a CASH deposit for six, change the party, send late 15, mark seated and get the refund, with sealed names between two real accounts. That clears toy tests 4 and 8 and the robustness score. In the same pass, give browser visitors on a restaurant's link something useful (the restaurant's phone or WhatsApp, and how to get the app) instead of "pick restaurant 1", and state that limit on the home screen.
3. **Rework the restaurant's phone screens and the copy.**
   - Plan: on phone, lead with dense rows grouped as Late / Arriving next / Seated, with the timeline as a second view with a legend.
   - Sample banner: shrink it to a slim pill.
   - Pinned bar: stop it covering the selected time and the "Book another table" card.
   - Booked screen: remove the card inside a card.
   - Detail sheet: tone Cancel down to a text button.
   - Hero images: recrop them cleanly.
   - Copy: rewrite the stilted lines ("the book answers for her", "Nothing here touches Paseo", "What the chat sent you", "late 15", "Share and rules", "a chat for every table").

Verdict: not yet: gates 4, 5 and 6 fail; toy tests 4 and 8 fail; robustness 2 and app integration 2; no score reaches 4.

## In-app proof

`proof/app-chat.png`: the owner's capture from the Polkadot app on Android, 18 Dec 2026 at 21:16 Malta time (20:16 UTC), with the worker added under Settings → Debug menu → Product bots. The owner had added their own restaurant, The Pub, and booked it by text in its chat: "table for 1 Monday 7pm" got "The Pub isn't open for bookings on Mon 21 Dec" with its hours; "table for 2 Tuesday 7:30pm" got "7:30 PM Tue 22 Dec is free for 2" with four numbered times; "1" got "Approve it in the Polkadot app", and the booking went through the app's approval.

What that run found, and what was fixed after it:
- The "you're booked" message never arrived. The app refused it because its preview text (`alt`) held blank lines ("alt must not contain control or bidirectional characters", shown in the Reserved room). Every preview is now one plain line (`cleanAlt` in `src/worker/logic.ts`, with a test).
- The owner then said the guest side looked good, but changing the number of people didn't reach the restaurant's bookings chat. The owner had booked their own restaurant, and the contract took any call from the owner's account as the restaurant's, so the party change was refused, and the guest's messages would have been filed as the restaurant's. `change()` now treats the guest as the guest, and `note()` takes which side is writing; a forge test covers it, and the deploy's smoke round now changes the owner's own booking's party on Paseo. The contract was redeployed (new address, empty state) with the owner's yes, and the bot's memory is now kept per contract.
- After both fixes the owner checked again in the app and wrote "looks good to me, no screenshot needed". There is no capture from after the fixes.

## Changes since round 1

- **In the app:** the two fixes above (preview text, and an owner who books their own restaurant), plus version 1.1.0.
## Changes since round 1

- **Restaurant's chat:** each new booking comes with "Message guest" and "Cancel" buttons, a guest's message with "Reply", the help post with "Today's bookings"; after "Message guest" or "Reply", the owner's next words go to that guest (`src/worker/bot.ts`, `src/worker/logic.ts`). Typed commands still work but are no longer the way in.
- **Copy:** the headline is "Table bookings, with a chat for every guest" (one chat per guest and restaurant, as built); the sample bar's lines are plain ("The restaurant is closed, but he can still book."); "late 15" became "15 min late"; "Share and rules" became "Link and settings"; "What the chat sent you" became "Your chat with Cevichería Marisol"; a browser visitor on a restaurant link reads "Booking happens in the Polkadot app. Open this same link there on your phone to book a table at …", and the home page says guests book in the Polkadot app and a web browser can only look around.
- **Chat preview:** the home mock and the booking's chat preview show the options as buttons, not "1. …" with a typed "1"; the preview is no longer a bubble inside the booking card.
- **Tonight's plan:** a colour key under the table view; the now line runs behind the bars so labels aren't cut; on phones the list by time comes first and the table view second; the list is one line per booking, not cards.
- **Booking detail:** "Cancel booking" is a quiet text button under Seated and Message.
- **Book bar:** stays in place on wide screens, so it never sits on the chosen time; on phones the page scrolls the chosen time clear of it.
- **Sample bar:** about half its old height.
- **Hero:** a clean crop of the booking page with nothing sliced; the README no longer links a capture that doesn't exist.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (Marisol, who owns a 40-seat restaurant in Little Havana and takes bookings by WhatsApp, Instagram and phone into a paper book; her guests Daniel and Sofía; 36 dated, sourced quotes from restaurant owners, trade press and diners' reviews).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (WhatsApp Business plus a paper book, OpenTable, Resy, SevenRooms, TheFork, Tablein, Eat App).
3. Original: `site.json` `originality` (shape `place`, nearest `sign-off-dec16`, `settle-tab-dec06`, `arrivals-board-dec12`), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (WhatsApp Business, OpenTable for Restaurants, OpenTable for diners), `public/hero/book-phone.png` and `public/hero/plan-phone.png` from the live site at 500px, the 390px screenshots in the Quality checks run.
5. Chat in the Polkadot app: `proof/app-chat.png`, the owner booking their own restaurant by text in the app (see "In-app proof", including what it found and what was fixed).
6. README and hero screenshots: `README.md` ("Why it's useful", "How it works", "Why Polkadot", "For developers"), `public/hero/book-phone.png`, `public/hero/plan-phone.png`, `public/hero/plan-desktop.png`, the home screen's hero picture, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (round 2: Verdict: build) and "Independent review" above.

## Minimums

- **Useful:** the pitch and scenario in `PRODUCT.md` (Cevichería Marisol, Daniel's table for four on Saturday at 8, Sofía's birthday candle, Hannah running 15 minutes late, two phone bookings at 4 pm). The sample (`src/demo.ts`) plays that Saturday with the same names, tables and times from fixed keys, so it ends the same way every run; the live site's plan shows "11 bookings · 38 guests · 7 seated · 1 running late".
- **Deep:** `algorithm` (fitting parties to tables over time: the smallest free table that fits, best fit in time, and a valid plan for several phone bookings saved together whenever one exists, including one that needs a swap; property-tested in `src/domain/tables.test.ts`), `crypto` (names, phones and messages sealed between the guest's and the restaurant's keys with X25519 and XChaCha20-Poly1305, `src/domain/seal.ts`), `multiparty` (book, change, late, coming, cancel, arrived and no-show between a guest and a restaurant, with deadlines both ways, a deposit that comes back by default if the restaurant marks nothing, and refunds that wait in `owed` if a transfer is refused).
- **Stack-deep:** `contracts`, `assets`, `identity`, `app`; see "Stack depth".
- **Technical:** 47 unit and property tests (`npm test`, passing in Quality checks run 50369092123), with fast-check properties for the table fitting, the time grid across daylight saving, the sealing and the chat parser; 38 Foundry tests including `testFuzz_CashAndTablesStayConsistent` (`contracts/test/Reserved.t.sol`, 38 passed in the same run); adapters with timeouts and an in-memory fake in `src/chain/`. The contract's smoke round ran on Paseo Asset Hub in the "Deploy contract to Paseo" run 50360877284: the Test Kitchen restaurant with 8 tables, a booking for 2, the same table and time refused for a second party, a cancel that frees the table, and a personhood read.
- **Native:** the product chat (`src/worker/`): a home room, a room per restaurant for each guest and a bookings room for each owner; booking by text in English and Spanish ("table for 4 saturday at 8", "mesa para 4 el sábado a las 8") with numbered times, changes ("make it 6"), "late 15", messages both ways, the reminder the day before with "Yes, we're coming" or "Cancel booking", the owner's new-booking, late, cancel and message posts, the day's list from 10 AM, and arrived or no-show from the owner's room, with buttons on each booking to message the guest, cancel, mark seated or no-show. Plus notifications, the username, host storage, the app's theme and links that open a restaurant inside the app. All unproven inside the app (see "In-app proof").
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

- **First screen:** "Table bookings, with a chat for every guest", with "Add your restaurant" and "See a sample restaurant", a line for guests ("Use the link the restaurant gave you, or see your bookings"), and a real screenshot of booking at the sample restaurant. The restaurant page leads with the name, hours and rules, then "Book a table" with the Book button pinned in thumb reach.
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

Run in the app by the owner, on one account that both owns the restaurant and books it: adding a restaurant, booking by text with numbered times and the app's approval (captured in `proof/app-chat.png`), and, after the fixes, the booked message and a party change reaching the bookings chat (the owner's word, no capture).

Not yet run in the app:
- a guest and a restaurant on two different accounts and phones;
- "late 15", messages both ways, the reminder the day before, the owner's buttons and the day's list;
- signing `addBookings`, `late`, `cancel`, `arrived` and `noShow`;
- a CASH deposit end to end (approve, book, arrive, refund), and sealing between two real accounts' keys from `deriveEntropy`;
- the personhood precompile with a real verified person (the smoke round's account reads as unverified);
- notifications, host storage, the username lookup, the theme and opening a restaurant inside the app.

The contract itself is tested on Paseo Asset Hub by the smoke round.

# Open Chair: review

The builder's own notes are below the independent review. Gate results come from the independent reviewer, not from these notes.

## Independent review

(Not run yet.)

## In-app proof

Not yet proven. The owner is asked for a screenshot of the chair's room in the Polkadot app's Chats, with the worker added by hand under Settings → Debug menu → Product bots → Add product (`https://worker.open-chair-dec18.paseo/worker.js`). It goes in `proof/app-chat.png`.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (a barber who works one rented chair and books by DM, and his regulars; 38 dated, sourced quotes from barbers, salon owners and clients).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (Instagram DMs and texts, Cash App or Venmo deposits, Booksy, Fresha, Square Appointments).
3. Original: `site.json` `originality` (shape `chat-first`, nearest `sign-off-dec16`, `fair-shake-dec16`, `arrivals-board-dec12`), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (Resy Notify, Mindbody, Fresha), `public/hero/chair-phone.png` and `public/hero/pay-phone.png` from the live site, the 390px screenshots in the Quality checks run.
5. Chat in the Polkadot app: waiting on the owner's screenshot (see "In-app proof").
6. README and hero screenshots: `README.md` ("Why it's useful", "How it works", "Why Polkadot", "For developers"), `public/hero/chair-phone.png`, `public/hero/pay-phone.png`, `public/hero/andre-desktop.png`, the home screen's hero, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (round 3: Verdict: build) and "Independent review" above.

## Minimums

- **Useful:** the pitch and scenario in `PRODUCT.md` (Andre rents a chair in Fruitvale, Oakland; Marcus cancels Friday 2:00 PM two days ahead, Sam takes it from the waitlist and his Saturday booking passes to Dee; Sam checks in and pays $40 at the chair). The demo (`src/demo.ts`) plays that story with the same names, times and amounts on a fixed clock, so it ends the same way every run, in five stages reachable by links.
- **Deep:** `multiparty` (the barber, the client who cancels and up to eight waiters each with their own 15-minute turn, enforced in `contracts/OpenChair.sol` with 23 custom errors), `algorithm` (turns that pass down the queue by time, moves that keep a deposit and free the later slot in turn, a weekly schedule in the chair's own time zone across daylight saving), `identity` (people-only chairs, and blocks that cover the same person's other accounts through the personhood alias).
- **Stack-deep:** `contracts`, `assets`, `identity`, `app`; see "Stack depth".
- **Technical:** 40 unit and property tests (`npm test` in Quality checks), with fast-check properties in `src/domain/chair.test.ts`, `src/domain/schedule.test.ts` and `src/domain/money.test.ts`; 38 Foundry tests including `testFuzz_CashCoversDepositsAndOwed` (`contracts/test/OpenChair.t.sol`); adapters with timeouts and an in-memory fake in `src/chain/`. The contract's post-deploy smoke round checks the CASH address, the 15-minute window, the account mapping and the personhood read on Paseo Asset Hub.
- **Native:** the product chat (`src/worker/`, `getChatManager`), a room for the barber and a room per chair for each client: turns arrive with "Take it" and "Pass", bookings, cancels, check-ins and no-shows arrive with numbered options, anything typed gets the room's state; notifications when a turn starts and 15 minutes before a booking; the username (`getUserId`), host storage of the chairs a person opened here, the app's theme and `navigateTo` for "Open the chair page". Unproven in the app so far.
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "When Marcus cancels in time his $10 comes straight back, and Sam gets his 15 minutes to take the slot before anyone else can."
- The flow: every step is a contract call (`openChair`, `setTerms`, `book`, `take`, `cancel`, `barberCancel`, `checkIn`, `settleNoShow`, `wasntHere`, `setBlocked`, `joinWaitlist`, `leaveWaitlist`, `withdraw`). A cancel snapshots the waitlist for that time; `take` checks the caller's own window; `book` is refused while turns run. The page and the chat read `chair`, `slots`, `offer`, `waitlist` and the bookings tails back.
- The removal test: with a server in its place, a barber (or the booking company) decides when deposits come back and who gets a freed time; that is the trust problem clients already complain about.

**Assets (CASH on Asset Hub)**
- The person's words: "The $10 is in dollars, and at the chair I pay Andre $40 and get my $10 back in one approval."
- The flow: deposits move in by `approve` then `transferFrom` on the pUSD ERC20 address and must arrive in full (`NoCash`); refunds and payouts go out in the same transaction, with a failed transfer kept in `owed` for `withdraw`. "Check in and pay" sends the price as a CASH transfer to the barber's account in the same approval.
- The removal test: without a dollar asset on the same chain, the deposit is either a volatile token nobody wants to hold or a card hold that a processor refunds by hand.

**Identity (People chain personhood)**
- The person's words: "My chair only takes verified people, and when I stop someone's bookings they can't come back with a new account."
- The flow: `book`, `take` and `joinWaitlist` read the caller's personhood status and alias; a people-only chair refuses unverified callers (`NotAPerson`); `setBlocked` records the alias too, and a blocked alias is refused on every account (`IsBlocked`). The page shows whether a chair is people-only before anyone books.
- The removal test: without it, a regular who no-shows three times makes a new email and books again.

**App (the Polkadot app as host)**
- The person's words: "My turn arrives in my Chats with a button to take it, and I'm reminded 15 minutes before."
- The flow: the worker reads each chair a person is part of, posts each change once into the barber's room or the client's room with numbered options, takes a slot or cancels from the room through the app's signer, and schedules notifications; "Open the chair page" opens the page at that chair.
- The removal test: without it, the freed time goes back to an Instagram story that only whoever is scrolling sees.

## Invariants

| Promise | Test |
|---|---|
| At any moment at most one person can take a freed time, for exactly 15 minutes each | `src/domain/chair.test.ts` "at any moment at most one person holds a freed slot…" (fast-check); Foundry `test_TakeOnlyInYourOwnWindow`, `test_FirstWaiterTakesDuringTheirWindow` |
| Turns go in join order and skip who freed it, who wants other times and moves that aren't earlier | `src/domain/chair.test.ts` "the queue keeps join order…"; Foundry `test_FreedSlotIsOfferedInJoinOrder`, `test_WaiterWhoLeftLosesTheirTurn`, `test_BlockedWaiterIsLeftOutOfOffers` |
| A cancel before the cut-off refunds at once; after it, the barber gets the deposit | Foundry `test_CancelBeforeCutoffRefundsAtOnce`, `test_CancelAfterCutoffPaysTheBarber`; `src/worker/logic.test.ts` "a stale free cancel after the cut-off asks again…" |
| A check-in refunds the deposit, only from 15 minutes before to the slot's end | Foundry `test_CheckInFromFifteenMinutesBefore`, `test_CheckInUntilTheSlotEnds` |
| A barber cancel always refunds in full | Foundry `test_BarberCancelRefundsAndClosesTheSlot` |
| A move keeps its deposit and frees the later time for the next person | Foundry `test_TakeMovesTheDepositAndPassesTheOldSlotOn`, `test_AMoveWorksAtTheFourBookingLimit`; `src/worker/logic.test.ts` "taking the offer from the chat moves Sam's booking with the same deposit" |
| The contract always holds enough CASH for every live deposit and everything owed | Foundry `testFuzz_CashCoversDepositsAndOwed`, `test_RefusedRefundWaitsInOwed`, `test_RevertingPayoutStillSettles` |
| A blocked person stays blocked on their other accounts | Foundry `test_BlockingAClientBlocksTheirOtherAccount`, `test_BlockedClientCantBookOrWait` |
| A booking's phase never goes backwards as time passes | `src/domain/chair.test.ts` "phases never go backwards as time passes" (fast-check) |
| Every slot the page offers is on the contract's grid, inside the hours, on the right local day | `src/domain/schedule.test.ts` "every slot is on the contract's grid…" (fast-check), the daylight saving and half-hour offset tests |
| Chat options can't act on something they weren't offered for | `src/worker/logic.test.ts` "option ids carry what they act on, and junk is refused", "typed numbers and words pick the options that were offered" |
| Money survives the words people type | `src/domain/money.test.ts` "any whole-cent amount survives a round trip through the words" |

## Musts

- Architecture: `src/domain` pure, `src/chain` one adapter per capability with timeouts plus an in-memory fake, `src/ui`, `src/screens`, `src/worker` sharing `src/domain`; TypeScript strict; the chain client loads after first paint. Done.
- Money in `bigint` with CASH's 6 decimals; dollars shown with symbol and grouping. Done (`src/domain/money.ts`).
- Demo mode on the fake, the scenario's names and amounts, a fixed clock, five stages reachable by links. Done.
- Tests: domain unit and property tests, schedule tests across daylight saving, worker tests, Foundry for every function, error and listed attack. Done.
- `quality.json`: ten states including the demo stages, the take and pay sheets, the open form and a broken link. Done.
- Interaction: in-page sheets that name the outcome, no `window.confirm`, transform and opacity motion only, reduced motion honoured, 44px targets. Done.
- Transaction UX: review sheets with what the call does, the deposit, the price, the cut-off and that it can't be undone; status words through each approval ("Step 1 of 2: approve the deposit…"); plain-words errors that say whether anything was sent. Done.
- Space: one column on phones with your turn first, then the chair, your bookings and the day; on desktop the chair and your bookings in a sticky column beside the day. Done.
- Accessibility: landmarks, `<dialog>` sheets with focus in and back, labelled controls, the day strip as tabs with arrow keys, focus kept on the same control when the page refreshes, countdown bars hidden from screen readers with the time left in text. Done.
- Contract: no owner or admin, custom errors mapped to words, events for every change, bounded loops (24 waiting, 8 offered), views for other sites listed in `ECOSYSTEM.md`. Done; deployed with a smoke round.
- Product chat: posts each change once, numbered options for every next step, asks again before a late cancel, a barber cancel or "wasn't here", typed messages answered, "Open the chair page". Done in code; unproven in the app.
- Listing: README row, `ECOSYSTEM.md` row, `docs/ideas.md` row. Done.
- Never Unbounded: Young Serif and Familjen Grotesk. Done.
- **Fixed during the build:** a function's inferred return type that `tsc` refused; a fast-check helper that version 4 removed; a test that expected the wrong person in line; faded past slots and closed days that failed contrast; focus lost on every 20-second refresh.

## Polish

(To be filled from the live check.)

## Adversarial

- **Taking someone else's turn:** only the waiter whose window covers now can `take`; `book` is refused while turns run.
- **Hoarding times:** four live bookings per client per chair, each with a deposit; joining the waitlist needs no deposit but holds nothing.
- **A barber keeping deposits:** only after the cut-off the client read, or after a slot ends with no check-in; every barber cancel refunds and is counted on the chair's public record.
- **A client checking in from home:** the barber can mark "wasn't here" for two days; it shows on that client's record and the barber can block them, including their other accounts on a people-only chair.
- **Acting twice or out of order:** every write checks the booking's state and time; chat options carry the booking or offer they act on, so an old option is refused with a plain sentence.
- **A refund that fails:** kept in `owed` and shown on the page with "Take it out".
- **A confused person:** the back button and two tabs read the same chain state; a refresh mid-approval shows the true state on return; a second press is stopped while sending; a slow network keeps the last state with the time it was read.

## Untested

Everything that needs the real Polkadot app has only run against the fake and the tests:
- the rooms in Chats, numbered options, typed answers and a restart;
- signing `book`, `take`, `cancel`, `checkIn` with payment, `joinWaitlist` and `openChair` from the page and from the room, and the app's approval prompts;
- the personhood precompile with a real verified person (Paseo dev accounts count as unverified);
- notifications when a turn starts and 15 minutes before a booking;
- host storage, the username lookup, the theme and `navigateTo`.

The contract itself is tested on Paseo Asset Hub by the deploy's smoke round and by Foundry.

# Sign Off: review

The builder's evidence for each bar, then the independent reviewer's verdicts. The builder does not score the site; the scores are the reviewer's.

## Independent review

### Round 2, Wed 16 Dec 2026 (fresh reviewer; headings demoted to fit this file, words as written)

#### Final review: Sign Off (2026-12-16)

I couldn't open the live site. The proxy refused sign-off-dec16.paseo.li with a 403, so I judged it from the seven phone screenshots, the hero PNGs and the source.

##### Step 1, first impression (before the builder's notes)

**What it's for.** Holding a freelance job's money. The client locks the full price first. The freelancer gets a kickoff share when she delivers on time, and the rest when the client signs off or says nothing for N days. The client gets everything back if she misses her date. The full files unlock in the same step as the final payment.

**Who would use it.** A solo designer who finds clients on Instagram, and the small business abroad that hires her.

**Would I use it?** As the freelancer, yes: "silence pays" is a real hook. As the client, not today, because I'd have to install the Polkadot app and fund it before I could lock anything.

**The first thing that looks worse than the reference apps** is the top of every job screen. A pink, bordered "DEMO" control panel sits there: date line, Ana/Marco switch, a black "Skip ahead" bar. Above it runs a four-colour CMYK stripe. Together they take about a quarter of the screen before the job title. Wise and Monzo open on one big number and a row list. Sign Off opens on test controls, then a pink-ruled block of three bulleted sentences.

Other things a stranger sees in the first minute:
- **Home (dark):** "Start a job" sits at about 43% of the screen height, so it is not in thumb reach. Below it are two light-mode screenshots of the site itself, each about 180px wide. Their text is unreadable, and they glare on the dark page. The three "why it's useful" reasons are below the fold.
- **Marco's review screen ("Sign off and pay €300"):** the work he is approving isn't on screen. The previews section comes after the money card, the status line and the action bar. He is asked to pay before he sees what he's paying for.
- **Money card:** big "PAID" and "HELD" boxes, then a legend right under them that says the same thing again ("Kickoff €300 / Paid to Ana", "Rest €300 / Held for sign-off").
- **Lock screen:** two empty hatched boxes stand in for the bar, and their captions ("Not locked yet") are cut off by the sticky action bar.
- **Wrong voice for Marco:** his own screen and his own room say "Ana wrote this job for Marco" and then "comes back to you". The eyebrow "JOB 2 FOR HARBOUR STREET ROASTERS" shows an internal id.
- **Room:** every message has stacked, full-width outlined buttons, with "Open the job" repeated on each. "Lock €600" still looks live after "You locked the money.", because a lock done from the page doesn't mark the room's card as spent (`src/ui/room.ts`). The chat buttons are 40px tall and the "Verified person" badge is 11px.

##### Step 3, gates and the owner's points

- **Gate 4, phone first: fail.**
  - The job screens do some things right: one primary action in a sticky bottom bar, which is in thumb reach, and a strong serif number.
  - Next to Wise and Monzo they read as dense and boxy: the demo panel, the CMYK stripe, the hatched placeholder boxes, the duplicated PAID/HELD legend, and a bordered room holding bordered bubbles holding outlined buttons.
  - The home screen's main action is mid-screen, and its hero shots are decoration at that size.
- **Gate 5, chat in the app: fail.**
  - There is no `proof/` folder, and `REVIEW.md` says it is "Not yet proven".
  - The site does the thing the recipe forbids: it draws a chat in the page ("In Chats", "Marco's Chats") and uses it as a README hero. It is honestly captioned and runs the real bot code, but it is still not the Polkadot app.
- **Gate 6, explained: fail, narrowly.**
  - The headline and lede ("Get paid for the work you deliver…") make the purpose clear in ten seconds, and the README's "Why it's useful" is good.
  - The hero evidence falls short. `job-phone.png` is the real site, but in demo mode with the demo panel on top. `chat-phone.png` is the page-drawn room, not the app.
  - On the landing screen the three reasons are below the fold, and the hero shots can't be read on a phone.
- **The owner's Fair Shake points:**

| Her point | Fixed? | Why |
|---|---|---|
| UI on mobile | Partly | Job screens are built phone-first. Home and the demo chrome are weak, and the review screen hides the work. |
| Real purpose | Yes | A real, recurring problem for a specific person, sourced. |
| Chat integration | No | A worker exists in code (`src/worker/main.ts`), but no one has seen it in the app. The visible "chat" is drawn by the page. |
| Hero screenshots | Partly | They exist and come from the real site. One shows demo chrome, one is the drawn room, and the home shows light shots in dark mode. |
| Why it's useful | Yes | Clear in both the README and the home reasons. |
| Creativity | Partly | The fair exchange (payment publishes the file key) and "silence pays" are clever. On screen it still looks like a generic milestone escrow. The one expressive motif, the CMYK registration mark and stripe, carries no information. |

- **Toy tests:**
  - None clearly fails.
  - **#4 (demo is the product) and #8 (ignores the app) are unproven.** Signing from the page and from the room, the Bulletin store and fetch, the personhood check, notifications and the room itself have only run against the fakes. Today the core moment can only be seen in demo mode.
  - Tests #1, #2, #3, #5, #6 and #7 pass: a real escrow contract with 16 custom errors and 48 Foundry tests, two parties acting, fast-check properties, clocks that bring people back, and a custom type system.

##### Step 4, scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 3 | The headline and README are clear, but the hero shots are unreadable on a phone. Marco's screen mixes "Marco" and "you", shows "Job 2", and asks him to pay before showing the previews. |
| Visual craft | 3 | Good pairing of Gloock and Hanken Grotesk, and a designed dark mode. Against that: the CMYK stripe, the pink demo box, hatched placeholders, the duplicated PAID/HELD legend, light hero shots on the dark home, and heavy outlined chat buttons. |
| Interaction quality | 3 | Sticky primary action and confirm sheets that name the outcome. But spent room buttons still look live, "Ask for changes" is a small text link, and the review screen's order is wrong. |
| Accessibility | 3 | Landmarks, `<dialog>` sheets and live regions; axe is clean per CI. Badge text is 11px, eyebrows about 12.5px, chat buttons 40px (under 44px). |
| Performance | 3 | The claimed first-screen JS is small (about 13 KiB gzipped) with no third-party requests. Not measured: the live site wasn't reachable. |
| Robustness | 3 | Strong tests (37 unit and property tests, 48 Foundry tests) and designed error states. Every host path is untested in the app. |
| Depth of Polkadot use | 3 | Contract, Bulletin, personhood and the app are load-bearing by design. Only the contract has run live (smoke round). Bulletin, personhood and in-app signing are unexercised. |
| App integration | 2 | Worker, notifications, host storage and `navigateTo` exist in code. Nothing is proven in the app, and the visible room is a page drawing. |

##### Step 5, the three changes that would most improve it

1. **Prove and use the real room.**
   - Run the worker in the Polkadot app, and capture Marco locking €600 and signing off from the room's buttons. Save it as `proof/app-chat.*`.
   - Make that capture the chat hero, in place of `chat-phone.png`.
   - Stop presenting the page-drawn room as "In Chats". Show the real room, or frame the drawn one as a replay.
   - Fix the stale-button state, and make chat buttons at least 44px.
2. **Rebuild Marco's job screens for the phone.**
   - Put the delivered previews first on the review screen.
   - Shrink the demo controls to a slim bar or a sheet.
   - Drop the hatched placeholder boxes and the duplicated PAID/HELD legend. Use one bar with inline labels.
   - Speak to Marco as "you" throughout ("Ana wrote this job for you"), and drop "Job 2".
3. **Fix the home first screen.**
   - Move the main action to a sticky bottom bar.
   - Replace the two tiny self-screenshots with one large, readable shot of the real product (the in-app room once it's proven), with dark-mode versions.
   - Bring the three reasons above the fold as rows.
   - Cut the CMYK stripe, or make it carry information.

Verdict: not yet: gates 4, 5 and 6 fail; every score is under 4 (product clarity, visual craft, interaction quality, accessibility, performance, robustness and depth of Polkadot use 3; app integration 2).

### Round 1, Wed 16 Dec 2026 (fresh reviewer, on build 550275c)

The reviewer's full text from this round was not kept; only its scores and verdict line were recorded. Its main complaints (a busy job screen with crop marks and a stamp, a heavy demo panel, cards in cards in the side column, and no in-app proof) led to the changes in commit 0a0f3f1.

| Criterion (round 1) | Score |
|---|---|
| Product clarity (round 1) | 4 |
| Visual craft (round 1) | 3 |
| Interaction quality (round 1) | 3 |
| Accessibility (round 1) | 3 |
| Performance (round 1) | 4 |
| Robustness (round 1) | 3 |
| Depth of Polkadot use (round 1) | 4 |
| App integration (round 1) | 2 |

Verdict (round 1): not yet: gates 4, 5 and 6 fail; toy tests 4 and 8 fail on the evidence; visual craft 3, interaction quality 3, accessibility 3, robustness 3, app integration 2.

## In-app proof

Not yet proven. The room runs from the same code (`src/worker/bot.ts`, `src/worker/logic.ts`) in the page's demo and in the deployed chat worker, and the worker is published with the site (`polkadot-app-deploy.config.ts`, `worker.js` with `includes: ["chat"]`). Nobody has yet opened it inside the Polkadot app. Asked of the owner: a screenshot or screen recording from the Polkadot app of the job's room in Chats, ideally with a lock or a sign-off finished from its buttons, to save as `proof/app-chat.png` (or `.mp4`), with the device, app build and time.

The third and last independent review round is kept for after this capture: without it gate 5 fails, so no round can say "ship". The Quality checks run for 80ae6ac is otherwise clean (typecheck, 37 tests, build, bundle, and every screenshot state on phone and desktop, light and dark, with no overflow, console error or serious axe issue); the bar check fails only on gate 5 and on the round 2 scores and verdict.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch" (Ana, a freelance designer in Valletta, and Marco, a café owner in Toronto; sourced complaints with links).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" (an invoice with a 50% deposit, Upwork, Escrow.com).
3. Original: `site.json` `originality` (shape `market`, nearest `settle-tab-dec06`, `witness-mark-dec07`, `room-draw-dec15`), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (Wise, Monzo, Upwork), the 390px screenshots in the Quality checks run.
5. Chat in the Polkadot app: the worker and room code above; `proof/app-chat.*` not yet captured (see "In-app proof").
6. README and hero screenshots: `README.md` ("Why it's useful", "How it works", "Why Polkadot"), `public/hero/job-phone.png`, `public/hero/chat-phone.png`, the home screen's hero, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (newest: Verdict: build) and "Independent review" above.

## Minimums

- **Useful:** the pitch and scenario in `PRODUCT.md` (Ana, Marco and Ines, Mon 7 to Tue 15 Dec, in euros, Valletta and Toronto). The demo (`src/demo.ts`) plays that week with the same names and amounts, from fixed keys and nonces, so it ends the same way every run; CI finds the scenario's names in it.
- **Deep:** `multiparty` (a nine-phase job with deadlines both ways, enforced in `contracts/SignOff.sol`, 16 custom errors), `crypto` (the job's words sealed with a key that lives only in the link, an invite proved by a hash, full files sealed with the freelancer's key and released by the payment), `storage` (previews and files on Bulletin), `identity` (personhood read by the contract at create and lock), `algorithm` (a hash-locked contingent payment, cited in `src/domain/job.ts`, with its guarantee as property 3 in `src/domain/job.test.ts`).
- **Stack-deep:** `contracts`, `bulletin`, `identity`, `app`; see "Stack depth".
- **Technical:** 37 unit and property tests (`npm test`, all passing in the Quality checks run for commit 79f2382), three `fast-check` properties over 3,000 random histories each, 48 Foundry tests including two fuzz tests (`contracts/test/SignOff.t.sol`), adapters with timeouts and fakes in `src/chain/`.
- **Native:** the product chat (`src/worker/`, `getChatManager` and `registerRoom`), where each side locks, delivers, asks for changes, flags, signs off and collects from buttons; plus notifications (reminders a day before a person's clock runs out), host storage (the job links and keys), the username (`getUserId`), the theme and `navigateTo` for the room's "Open the job". Not yet proven inside the app.
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "Marco's €600 sits where neither of us can touch it. I get half when I deliver on time, the rest when he signs off or says nothing for five days, and he gets it back if I miss my date."
- The flow: every step of the core flow is a contract call (create, lock, deliver, askChanges, flag, signOff, collect, reclaim). The contract stores the Bulletin CIDs and the key fingerprint at delivery and pays the rest only when `collect` publishes the matching key; the chat posts from the contract's state and history.
- The removal test: with a server in its place, the server holds the money and both sides have to trust it to follow the rules, as with Upwork or Escrow.com; a server could also pay Ana without releasing Marco's files, or keep the money. Without it, nothing enforces the deadlines or the silence rule.

**Bulletin**
- The person's words: "I upload the previews and the full files once. Marco sees the previews straight away, and the full files open for him the moment I'm paid."
- The flow: at delivery the page stores the encrypted previews and files on Bulletin and passes their CIDs to the contract with the key fingerprint; after collect, the page and the room fetch the files back by CID and open them with the key the contract published. `reshare` points to a new upload if the first expires.
- The removal test: with a file host of ours, we could read or swap the files, or lose them; Marco would have to trust our copy matches what Ana sent. Without storage, "you never sent it" comes back.

**Identity (People chain personhood)**
- The person's words: "Before I lock the money I can see Ana is a verified person, and I can make a job only verified people can take."
- The flow: the contract calls the personhood precompile at create and lock and records each side's status with the agreement; a verified-people-only job refuses a lock from anyone the precompile doesn't confirm (`NotAPerson`). The page and the room show the status next to each name.
- The removal test: a status the site showed on its own could be faked; recorded by the contract, it is part of what both agreed. Without it, a people-only job can be taken by a throwaway account.

**App (the Polkadot app as host)**
- The person's words: "Sign Off has a room in my Chats for each job. It tells me when it's my move and I can lock, sign off or collect right there."
- The flow: the chat worker reads the contract after every block it looks at, posts each change once with the buttons that apply, and signs the call from the room after a confirm card; reminders are scheduled from the contract's deadlines; the room's "Open the job" opens the page at that job.
- The removal test: without it, both sides have to remember to come back to a web page before a deadline that moves money; a silent review clock pays Ana only if she knows to collect.

## Invariants

| Promise | Test |
|---|---|
| The money always adds up: what was locked is what is paid out plus what is still held, and nothing pays out more | `src/domain/job.test.ts` "the money always adds up" (fast-check, 3,000 histories); Foundry `testFuzz_money_adds_up` |
| Nobody is stuck: one side can always end the job alone once its clock runs out | "nobody is stuck: one side can always finish the job alone"; Foundry `testFuzz_every_ending_conserves`, `test_silence_pays`, `test_missed_first_deadline_refunds_everything` |
| Fair exchange: the rest is paid only with the key to the first delivery's files | "fair exchange: the rest is paid only with the key to the first delivery's files"; Foundry `test_new_delivery_must_keep_key`, `test_sign_off_and_collect` |
| The kickoff and the rest always add up to the amount, and the kickoff is never more than half | `src/domain/money.test.ts` "kickoff and rest always add up, and the kickoff never exceeds half" |
| Payouts only reach the two people in the job, and only the one who asked | the assertion inside every property run; Foundry `test_refuser_cannot_block_others`, `test_reclaim_reentrancy_gets_one_refund` |
| The job is private without the link, even its title | `src/state/view.test.ts` "without the link the job is private, even its title"; `src/domain/crypto.test.ts` "the job's words are sealed with the link…" |
| The invite proves the link without putting the link on chain | `src/domain/crypto.test.ts` "the invite proves the link without putting the link on chain" |
| A sealed file opens with the right key only, and a changed byte is refused | "seal opens with the right key only, and any changed byte is refused"; "the file key needs both the link and the secret" |
| The site's rules match the contract's errors | `src/domain/job.test.ts` "rules match the contract's errors"; `src/chain/fake.test.ts` "prepare refuses what the contract would…" |
| An old button in the room can't act on a newer state | `src/worker/logic.test.ts` "an old button can't act on a newer state" |
| The fullest job still fits on chain | `src/domain/crypto.test.ts` "the fullest job still fits on chain" |

## Musts

- Architecture: `src/domain` pure, `src/chain` one adapter per capability with timeouts plus an in-memory fake, `src/state`, `src/ui`, `src/screens`; TypeScript strict; the 15 Dec SDK set plus cloud-storage 0.14.2; the chain client loads after first paint. Done.
- Money in `bigint` planck; contract units are planck × 10^8. Done (`src/domain/money.ts`).
- Demo mode on the fakes, the scenario's names and amounts, fixed seed. Done.
- Connection chip (demo, browser only, Paseo). Done.
- Tests: domain unit and property tests, view and room tests, Foundry for every function, error and listed attack. Done; reducer-style rollback of pending writes is not used, because writes are not optimistic (each waits for its block).
- `quality.json`: ten states including the demo, the lock review sheet and a broken link. Done.
- Performance: the first screen's JavaScript is about 13 KiB gzipped plus 7 KiB of CSS, two WOFF2 fonts, no third-party requests. Done.
- Interaction: in-page confirm sheets that name the outcome, no `window.confirm`, transform and opacity motion only, reduced motion honoured, 44px targets. Done.
- Transaction UX: review sheet with what it does, the contract by name and short address, each amount, what becomes public and that it can't be undone; status words through approval, sending and confirming; plain-words errors that say whether anything was sent. Done. One call per signature; there is nothing to batch.
- Space: one column on phones with a sticky action bar; a two-column job page with a sticky side rail from 960px. Done.
- Accessibility: landmarks, `<dialog>` sheets with focus in and back, live regions, labelled controls; axe clean in all 40 screenshots. Done.
- Contract: no owner or admin, custom errors mapped to words, events, views for other sites listed in `ECOSYSTEM.md`, pull payments, no loops over growing storage. Done; deployed with a smoke round.
- Product chat: posts each change once, buttons for every next step, confirm cards before money moves, typed questions answered, "Open the job" to the page. Done in code; unproven in the app.
- Listing: README row and `ECOSYSTEM.md` row. Done.
- Never Unbounded: Gloock and Hanken Grotesk. Done.

## Polish

Checked live on Paseo (sign-off-dec16.paseo.li, commit ae0def0) in a 500px phone window inside dot.li, light and dark, and at desktop width; the Quality checks run adds 390px and desktop shots in both themes with overflow, console and axe checks.

- **First screen:** at phone width the headline, who it's for, the plain promise and the test-network line fit above the fold; "Start a job" and "See a sample job" sit in a fixed bottom bar in thumb reach; the hero shots scroll sideways under the promise (light and dark versions of the real job and its room). The three reasons start just below the fold, which round 2 asked to move up; not done.
- **Real content everywhere:** the demo is the PRODUCT.md week (Ana, Marco, Ines, euros, Valletta and Toronto); empty states say what will appear ("Previews appear here once the work is delivered", "Nothing delivered yet").
- **Numbers:** euro amounts with the symbol and grouping; clocks show both people's local times ("09:00 · 15:00 in Malta") and a countdown ("5d 00h"); "1 Sign Off job", "Ask for changes (1 of 2)".
- **Motion:** the money bar and the stamp animate on each step, toasts enter and leave ("Skipped to Fri 11 Dec, 09:00"); reduced motion is respected in CSS. Not checked frame by frame.
- **Craft details:** a drawn crosshair mark and favicon, title and description, designed focus rings, a pressed state on the role toggle that reads in dark mode (fixed in 23473fc), 44px room buttons.
- **Copy:** each side reads its own voice ("Ana wrote this job for you", "Marco locked €600. Over to you."); buttons say what happens ("Sign off and pay €300", "Lock €600"); the drawn room says it's a replay, not the app.
- **Dark mode:** its own palette, not an inversion; the pink turns lighter for contrast, the money bar and the room cards keep their shapes, and the hero shots have dark versions.
- **Edges:** an incomplete link gets its own page ("This job link is incomplete"), a passed deadline offers the money back, and outside the Polkadot app a job opens viewing only; a slow network shows the "didn't load from Paseo" state with Try again. Known small slips left: after collecting on the menu-board job the demo returns to the logo job, "Delivery by" in Terms shows the latest round's date, and "Give the job back" still shows once the money is ready to collect.

## Adversarial

- **A client who flags in bad faith** to keep the rest: a flag needs the rounds used up and names a checklist line; Ana gets one fix and keeps the kickoff; if the rest is refunded, the full files stay sealed, so Marco keeps only the watermarked previews.
- **A freelancer who uploads junk as the full files:** no contract can check them against the previews; the page says so on Marco's screen before he signs off, and his protection is the previews, the checklist, two rounds of changes and the flag. This is the one trust left in the product, and it is stated.
- **A freelancer who tries to be paid without unlocking the files:** `collect` must publish the key whose fingerprint was set at the first delivery (`BadKey`), and a redelivery can't change it.
- **A stranger who copies the invite from a pending lock:** they pay the full amount and become the client of work they never asked for; Ana can give the job back before starting. A people-only job also needs a verified person.
- **Either side going silent:** the clocks end the job for the other side alone (collect after the review, reclaim after a missed deadline or 12 days after delivery).
- **Acting twice, out of order or for someone else:** phase checks, role checks and payouts to the caller only, each with a Foundry test.
- **A confused client who doesn't download in time:** the room says the date to download by; if the files expire, the key is already on chain and Ana reshares the same files with one tap.
- **Pressing an old button in the room:** the action carries the job's history length, so a stale press is answered "That's out of date" with the current buttons.
- **A broken or tampered link:** the page says the link is damaged and offers the sample; a changed byte in sealed words is refused, never shown.

## Untested

Everything that needs the real Polkadot app has only been run against the fakes and in the page's demo:
- the chat worker inside the app: room registration, posts, buttons, typed answers, restart;
- signing from the page and from the room, and the app's approval prompt;
- storing and fetching previews and files on Bulletin from a site, and the Bulletin allowance prompt;
- the personhood precompile on Paseo (the contract records "not checked" when it doesn't answer);
- notifications scheduled from deadlines;
- host storage of job links and keys, the username lookup, the theme and `navigateTo`.

The contract itself is tested on Paseo Asset Hub by the deploy's smoke round (create, lock, deliver, sign off, collect).

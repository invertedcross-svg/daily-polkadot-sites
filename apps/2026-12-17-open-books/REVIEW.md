# Open Books: review

The builder's evidence for each bar, then the independent reviewer's verdicts. The builder does not score the site; the scores are the reviewer's.

## Independent review

(Pending: the final review is pasted here word for word, newest first.)

## In-app proof

Not yet proven. The fund's room runs from the same code (`src/worker/bot.ts`, `src/worker/logic.ts`) as the tests, and the worker is published with the site (`polkadot-app-deploy.config.ts`, `worker.js` with `includes: { chat: true }`) at `worker.open-books-dec17.paseo`. Nobody has yet opened it inside the Polkadot app. Asked of the owner: one screenshot from the Polkadot app of the test fund's room in Chats, saved as `proof/app-chat.png`, with the device, app build and time.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (curators of small OpenGov-funded programs and the voters who approved them; 13 dated, sourced quotes from forum.polkadot.network).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (bounties signed in Polkadot.js, Mimir and Signet multisigs, Telegram plus a spreadsheet, Subsquare and Polkassembly reports, Treasury Guardian).
3. Original: `site.json` `originality` (shape `civic`, nearest `show-of-hands-dec08`, `sign-off-dec16`, `settle-tab-dec06`), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (YNAB, Monzo, Splitwise), `public/hero/fund-phone.png` and `public/hero/ask-phone.png` from the live site at 500px, the 390px screenshots in the Quality checks run.
5. Chat in the Polkadot app: the worker and room code above; `proof/app-chat.*` not yet captured (see "In-app proof").
6. README and hero screenshots: `README.md` ("Why it's useful", "How it works", "Why Polkadot", "For developers"), `public/hero/fund-phone.png`, `public/hero/ask-phone.png`, `public/hero/fund-desktop.png`, the home screen's hero, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (fourth review: Verdict: build) and "Independent review" above.

## Minimums

- **Useful:** the pitch and scenario in `PRODUCT.md` (Ana in Lisbon, Tomasz in Kraków and Joy in Manila curate a $60,000 education fund; Kemi in Lagos runs workshops, Rafael in São Paulo translates). The demo (`src/demo.ts`) plays that fund with the same names, lines and amounts from fixed keys, so it ends the same way every run; the live site's sample shows "$54,900 left of $60,000" and Workshops going from $4,800 to $4,400 after Kemi's $400.
- **Deep:** `multiparty` (asks held on a line, signatures from different curators, refusals that close a request once it can't pass, 30-day expiry and withdrawal, enforced in `contracts/OpenBooks.sol` with 18 custom errors), `identity` (the personhood precompile sets how many signatures a request needs and stops one person signing twice through two seats or signing their own payout from another account), `algorithm` (hold accounting that keeps paid plus held under approved on every line; a fuzz test and a fast-check property check it).
- **Stack-deep:** `contracts`, `identity`, `governance`, `app`; see "Stack depth".
- **Technical:** 26 unit and property tests (`npm test`, passing in Quality checks run 50109340469), with fast-check properties in `src/domain/fund.test.ts` and `src/domain/money.test.ts`; 20 Foundry tests including `testFuzz_LinesNeverOverspend` (`contracts/test/OpenBooks.t.sol`); adapters with timeouts and an in-memory fake in `src/chain/`. The contract's smoke round ran on Paseo Asset Hub in the deploy workflow: a top-up, Dave's request needing all three curators, Bob's curator pay needing the other two, and the refusals `AlreadyVoted`, `CuratorPayWrongLine` and `SelfSign`.
- **Native:** the product chat (`src/worker/`, `getChatManager` and `registerRoom`), one room per fund where curators get each new request with what's left on the line and sign or say no by number, and the person who asked hears when it's paid; plus notifications three days before a request runs out unsigned, the username (`getUserId`), host storage of the funds a person follows, the app's theme and `navigateTo` for "Open the fund". Not yet proven inside the app.
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "The lines voters approved are fixed in the fund. Nobody can pay out more than a line has left, and the last signature pays Kemi straight from the fund."
- The flow: every step of a payout is a contract call (`topUp`, `ask`, `sign`, `refuse`, `withdraw`, `expire`, `noteReferendum`). `ask` holds the amount on the line at once; the signature that reaches the number transfers the CASH. The page and the chat read `info()`, `lines()`, `curators()` and `requestsFrom()` back.
- The removal test: with a server or a plain multisig in its place, nothing ties a payout to a budget line, so a fund can spend Workshops money on Events, and the report is whatever the curators write months later. The lines, holds and history are the report.

**Identity (People chain personhood)**
- The person's words: "Two different real people sign every payout, and a curator can't sign their own pay, even from another account."
- The flow: on `ask` the contract reads the payee's personhood status and alias; a verified payee needs the threshold, an unverified one needs every curator. On `sign` it refuses the payee's alias (`SelfSign`) and a second seat with the same alias (`SameHuman`), and a people-only fund refuses unverified signers (`NotAPerson`). The page reads the same status to say how many curators will sign before anyone asks.
- The removal test: without it, a curator with two seats, or a payee who is also a curator's second account, passes a 2-of-3 alone.

**Governance (OpenGov on Asset Hub)**
- The person's words: "Before I vote I can see the lines the referendum pays for, and afterwards I can see the treasury spend arrived."
- The flow: the page reads `Referenda.ReferendumInfoFor`, the proposal's preimage and `Treasury.Spends`, finds a spend to the fund's account (also inside batches), says whether the proposal came after the lines were fixed, and shows the vote tally and the spend's state next to the budget sheet (`src/chain/governance.ts`).
- The removal test: without it, a voter has to trust the proposal's text that the lines on the page are the lines the money is for.

**App (the Polkadot app as host)**
- The person's words: "When Kemi asks, a message lands in my Chats with what's left on the line, and I sign it there."
- The flow: the worker reads the fund every few seconds, posts each new request once to each curator's room with numbered options, asks before the signature that pays, tells the person who asked when it's paid, and schedules a reminder three days before a request runs out unsigned; "Open the fund" opens the page at that fund.
- The removal test: without it, curators go back to a Telegram group to be told to sign, which is the habit the product replaces.

## Invariants

| Promise | Test |
|---|---|
| A line never pays out or holds more than voters approved | `src/domain/fund.test.ts` "random asks, signatures and refusals never overspend a line or the fund" (fast-check); Foundry `testFuzz_LinesNeverOverspend`, `test_CantAskForMoreThanIsLeftOnTheLine` |
| Two different people sign every payout | `src/domain/fund.test.ts` "a request moves from asked to paid with two different people", "a second account of a curator can't pass with one signature"; Foundry `test_TwoDifferentPeoplePayAVerifiedPayee`, `test_OneHumanCantSignTwiceWithTwoSeats` |
| Nobody signs their own payout, from any account | Foundry `test_CuratorsSecondAccountIsStillTheCurator`, `test_UnverifiedSecondAccountNeedsTheOtherCurators`; the smoke round's `SelfSign` |
| An unverified payee needs every curator | Foundry `test_UnverifiedPayeeNeedsEveryCurator`, `test_MissingPrecompileCountsAsUnverified`; `src/worker/logic.test.ts` "a refusal is confirmed first, and an unverified asker needs every curator" |
| Curators are paid only from the curator pay line, with every other curator signing | Foundry `test_CuratorIsPaidOnlyFromTheCuratorsLine`; the smoke round's `CuratorPayWrongLine` |
| A request either pays in full or not at all | Foundry `test_LastSignatureWaitsForMoney`, `test_FailedPayoutUndoesEverything` |
| A held amount always comes back to the line if the request doesn't pay | Foundry `test_WithdrawAndExpireReleaseTheLine`, `test_RefusalClosesOnlyWhenItCantPass` |
| The page's rules match the contract's | `src/domain/fund.test.ts` "signatures needed follow the contract's rule", "an ask is checked like the contract checks it" |
| The budget bars add up to the whole line | `src/domain/fund.test.ts` "the bars add up to the whole line" |
| A spend counts for the fund only if it pays the fund's account | `src/chain/governance.test.ts` "treasury spends are matched by beneficiary", "spendAmount looks inside batches", "a proposal submitted before the fund existed is marked so" |
| Chat options can't act on a request they weren't offered for | `src/worker/logic.test.ts` "option ids carry the request and its marks, and junk is refused", "typed numbers and words pick the options that were offered" |
| Money survives the words people type | `src/domain/money.test.ts` "any whole-cent amount survives a round trip through the words" |

## Musts

- Architecture: `src/domain` pure, `src/chain` one adapter per capability with timeouts plus an in-memory fake, `src/ui`, `src/screens`, `src/worker` sharing `src/domain`; TypeScript strict; the chain client loads after first paint. Done.
- Money in `bigint` with CASH's 6 decimals; dollars shown with symbol and grouping. Done (`src/domain/money.ts`).
- Demo mode on the fake, the scenario's names and amounts, fixed keys, four stages reachable by links. Done.
- Tests: domain unit and property tests, governance decoding tests, worker tests, Foundry for every function, error and listed attack. Done.
- `quality.json`: eight states including the demo stages, the ask and sign sheets and a broken link. Done; all 32 screenshots (phone and desktop, light and dark) had no overflow, console error or serious axe issue.
- Interaction: in-page sheets that name the outcome, no `window.confirm`, transform and opacity motion only, reduced motion honoured, 44px targets. Done.
- Transaction UX: review sheets with what the call does, the line, the amount, what becomes public and that it can't be undone; status words through approval, sending and confirming; plain-words errors that say whether anything was sent. Done.
- Space: one column on phones with a sticky action bar; on desktop the budget sheet beside the requests. Done.
- Accessibility: landmarks, `<dialog>` sheets with focus in and back, labelled controls, tabs with arrow keys, each bar with a text label. Done.
- Contract: no owner or admin, custom errors mapped to words, events for every change, bounded loops, views for other sites listed in `ECOSYSTEM.md`. Done; deployed with a smoke round.
- Product chat: posts each change once, numbered options for every next step, a confirm before the signature that pays, typed messages answered, "Open the fund" to the page. Done in code; unproven in the app.
- Listing: README row, `ECOSYSTEM.md` row, `docs/ideas.md` row. Done.
- Never Unbounded: Newsreader and IBM Plex Sans. Done.
- **Fixed during the build:** "Stack too deep" in the contract (split into helpers, recorded as a known fact in RECIPE.md); a font version that doesn't exist; a missing lockfile; a rounding gap in the bars; a notification permission sheet the worker caused on every visit to the site (recorded in RECIPE.md); how-it-works steps that wrapped one word per line; form sheets that opened at their bottom; "in 1 minute" for a request made a moment ago.

## Polish

Checked live on Paseo (open-books-dec17.paseo.li) through the dot.li browser bar, signed out, in a 500px phone window and a 1280px desktop window, light theme. The Quality checks run adds 390px and desktop shots in light and dark with overflow, console and axe checks.

- **First screen:** "Public money, on an open budget sheet" with "Open the Paseo fund" and "See a sample fund" on a phone, the real budget sheet as the hero, and "Open the fund" in the header; checked again after redeploying (see below).
- **Real content everywhere:** the sample is the PRODUCT.md fund (Ana, Tomasz, Joy, Kemi, Rafael; Lagos workshops, translations); empty states say what will appear ("Nothing is waiting for a signature.", "No referendum names this fund yet").
- **Numbers:** dollars with grouping ("$54,900 left of $60,000"), relative times ("Closes in 30 days if unsigned", "just now"), plural forms ("2 of 3 curators sign", "Waiting (1)").
- **Motion:** the dashed slice appears as an amount is typed in the ask sheet, and the bars change width over 260ms after a payout; reduced motion is honoured in CSS. Not checked frame by frame.
- **Craft details:** a drawn ledger icon and favicon, title and description, designed focus rings, the amber hatch for held money, tabular figures.
- **Copy:** buttons say what happens ("Ask to be paid", "Sign", "Say no"); the sheet says how many curators will sign and why; marks read "Bob: can't sign (it's theirs)".
- **Dark mode:** its own palette in `src/tokens.css`; seen only in the CI screenshots.
- **Edges:** a broken fund link has its own page; Paseo out of reach keeps the last figures with "Couldn't reach Paseo just now. These figures are from HH:MM." and Try again; the test fund with no referendum says so; outside the Polkadot app the page reads from Paseo and an action says to use "Sign in with Polkadot" first.

## Adversarial

- **A curator paying themselves:** their pay can come only from the Curators line and needs every other curator; their own signature is refused by account and by personhood alias.
- **One person with two seats or two accounts:** two signatures with the same alias fail (`SameHuman`); an unverified payee needs every curator.
- **Spending past the vote:** each ask is checked against what's left after open holds; the lines can't be changed after deployment.
- **Holding a line hostage with asks nobody signs:** a request closes after 30 days and anyone can expire it; the payee can withdraw; refusals close it once it can't pass.
- **Paying with money the fund doesn't have:** the last signature fails with `NotFunded` and the request stays open.
- **A false referendum claim:** `noteReferendum` only records a number; the page checks on Asset Hub that the referendum's spend pays this fund and was proposed after the lines were fixed.
- **Acting twice or out of order:** each write checks the request is open and in time, and a seat votes once; chat options carry the request id and its marks, so an old option is refused.
- **A confused person:** the back button and two tabs read the same chain state; a refresh mid-sign shows the true state on return; a second press is stopped while sending; a slow network keeps the last figures with the time they were read.

## Untested

Everything that needs the real Polkadot app has only run against the fake and the tests:
- the chat worker inside the app: room registration, posts, numbered options, typed answers, restart;
- signing `ask`, `sign`, `refuse`, `withdraw` and `topUp` from the page and from the room, and the app's approval prompt;
- the personhood precompile with a real verified person (the test fund's curators are Paseo dev accounts, which count as unverified);
- notifications three days before a request runs out;
- host storage of followed funds, the username lookup, the theme and `navigateTo`;
- a real OpenGov referendum and treasury spend paying the test fund (submitting one on Paseo waits for the owner's yes).

The contract itself is tested on Paseo Asset Hub by the deploy's smoke round.

# Pens Down: review

The builder's evidence for each bar, then the independent reviewers' verdicts. The builder does not score the site; the scores are the reviewers'.

## Independent review

Not yet run.

## Design review

Not yet run.

## In-app proof

Not yet proven. The worker is published at `https://worker.pens-down-dec19.paseo/worker.js`; the owner's capture of the team's room in Chats goes in `proof/app-chat.*`.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (Dev, who hosts the Tuesday quiz at The Wheatsheaf on paper sheets, and the six captains; 31 dated, sourced complaints).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (paper sheets, SpeedQuizzing, Kahoot, Kwizzbit, and a Google Form in "Beats the obvious alternative").
3. Original: `site.json` `originality` (shape `live-game`, first use), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (NYT Games, FotMob, Monzo), the 390px screenshots in Quality checks, `public/hero/*-phone*.webp` from the sample night.
5. Chat in the Polkadot app: the worker (`src/worker/`) and "In-app proof" above; not yet proven.
6. README and hero screenshots: `README.md` ("Why it's useful", "How it works", "Why Polkadot", "For developers"), six hero shots in `public/hero/`, the landing page's phone screenshot in the scores band, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (round 2: Verdict: build) and "Independent review" above.
8. Design reviewed: "Design review" above.

## Minimums

- **Useful:** the pitch and the scenario in `PRODUCT.md` (The Wheatsheaf on a Tuesday, six teams, $44 pot, Les Quizerables first, a tie for second shared to the cent, a paper team, a late hand-in). The sample night (`src/demo.ts`) plays that night on the in-memory chain with real sealing.
- **Deep:** `algorithm` (grouping answers into piles: normalising case, accents, articles and spaces, then a bounded Damerau-Levenshtein chain so every spelling of one answer lands in one pile; payouts by place with ties shared and the remainder to the first-joined; both property-tested), `crypto` (each sheet sealed with X25519, HKDF and XChaCha20-Poly1305 to the host's key and the team's own, plus a keccak commitment on chain), `multiparty` (host, teams on phones, paper teams, all reading one night), `realtime` (statement store signals for who handed in, lines written and a phone that left the sheet).
- **Stack-deep:** `contracts`, `assets`, `statements`, `app`; see "Stack depth".
- **Technical:** 103 unit and property tests (`npm test`, fast-check for piles, payouts, money words, names and chat parsing), 73 Foundry tests including a fuzz test that payouts add up to the pot and six attack tests, a smoke round on Paseo after deploy.
- **Native:** the product chat (`src/worker/`): a room per team and one for the host; teams write `4 Ulaanbaatar`, `4 -`, `sheet` and `hand in`; the host gets the count coming in, pens down by number and the final summary; numbered options for every next step; notifications when a round opens and at pens down. Also the app's account, its username on the join form, its storage for drafts and the sealing seed, its theme, and CASH paid from the app.
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "When I say pens down, every table's sheet stops at the same moment, and nobody can change the split after they've seen the scores, me included."
- The flow: `create` fixes rounds, questions, entry, split and finish-by; `join` and `joinPaper` take the entry; `openRound`, `handIn` (sealed sheet and commitment), `pensDown`, `mark` (one bit per question per team, refusing points to an app team with no sheet), `finish` (pays by the split, ties shared) and `cancel` and `withdraw`.
- The removal test: with a server in its place, the host could take a sheet after pens down or change the split at 9:55, and someone has to run the server every Tuesday.

**Assets (CASH)**
- The person's words: "I pay $8 for our four at the door from my phone, and if we win, the $30.80 comes back to my phone before the last bus."
- The flow: the entry is approved and pulled in one batched approval (`Assets.approve_transfer` with `Revive.call`); the pot sits in the contract; `finish` credits each winner and `withdraw` pays out; a cancelled night credits every entry back.
- The removal test: without it, the pot is coins in a pint glass and someone works out a three-way split on a beer mat.

**Statements (statement store)**
- The person's words: "I can see who's handed in and that The Mitochondria are on 7 of 8, so I know when to call pens down."
- The flow: each phone publishes its latest state on `pens-down/v1/live/<quiz>` (handed in, lines written, left the sheet for n seconds); the host's screen subscribes; nothing in it is an answer.
- The removal test: without it, the host walks round the tables asking who's done.

**App (the Polkadot app as host)**
- The person's words: "I answered round 4 from our room in Chats without opening anything else, and it told me when the round opened."
- The flow: the worker on each phone reads the night, posts each event once, takes answers into the same draft the page shows, seals and hands in, and tells the host the count and when everything is in.
- The removal test: without it, every team needs the page open in a browser tab all night.

## Invariants

| Promise | Test |
|---|---|
| No sheet goes in after pens down, and only a team's own | Foundry `test_attack_handInAfterPensDown`, `test_attack_handInForAnotherTeam`, `test_handIn_revertsBeforeAnyRound` |
| Rounds are marked in order, once, and an app team with no sheet scores nothing | Foundry `test_attack_markOutOfOrder`, `test_attack_markTwice`, `test_attack_hostGivesNoSheetTeamPoints`; `src/chain/fake.test.ts` "NoSheet: an app team that handed in nothing can't score, a paper team can" |
| Payouts always add up to exactly the pot, ties shared | Foundry `testFuzz_payoutsAddUpToPot`, `test_payout_tieForSecond`, `test_payout_dustGoesToFirstJoinedTiedTeam`; `src/domain/score.test.ts` "the payouts always add up to exactly the pot", "payouts match the contract's finish exactly" |
| Every entry comes back if the night is cancelled | Foundry `test_cancel_hostBeforeAnyRoundRefundsEveryone`, `test_cancel_anyoneAfterDeadlineBothSides`, `test_paper_refundOnCancelGoesToHost` |
| Only the team and the host can read a sheet | `src/domain/seal.test.ts` "the host and the team both open what the team sealed, for any keys and answers", "the wrong round, quiz or key opens nothing", "flipping any bit of any byte makes the sheet unreadable" |
| Every spelling of one answer is in one pile, whatever order the sheets came in | `src/domain/answers.test.ts` "every answer is in exactly one pile", "the piles don't depend on the order the sheets arrive in", "all seven spellings of Ulaanbaatar in one pile" |
| Each chat post goes out once, and a stale number can't act | `src/worker/logic.test.ts` "first sight posts only what still matters; later each event goes once; a restart repeats nothing", "a number means what the room showed, checked against the quiz as it is now" |
| What a team types never crashes the parser | `src/domain/chat.test.ts` "parsing never throws, and every answer is in range, trimmed and short enough" |
| Money survives the words people type | `src/domain/money.test.ts` "whatever is shown parses back to the same amount" |
| Withdrawing can't pay twice, even through the token | Foundry `test_attack_withdrawTwice`, `test_attack_reentrancyThroughToken` |

## Musts

- Architecture: `src/domain` pure and shared by page and worker, `src/chain` one adapter per capability with timeouts plus an in-memory fake, `src/ui`, `src/screens`, `src/worker`; TypeScript strict. Done.
- Money in `bigint` with CASH's 6 decimals; dollars shown with symbol, cents only when there are some. Done (`src/domain/money.ts`).
- Demo mode on the fake chain with the scenario's names, real sealing, seven moments reachable by links. Done.
- `quality.json`: twelve states (home, seven sample moments, hand-in, host form, join by number, broken link). Done; axe and overflow clean on phone and desktop in light and dark since commit `af246ee`.
- Interaction: in-page sheets that name the outcome, no `window.confirm`, transform and opacity motion only, reduced motion honoured, 44px targets. Done.
- Transaction UX: each sheet says what the call does, what it costs and who can read what; status words through approval and sending. Done.
- Contract: no owner or admin, 23 custom errors mapped to words, events for every change, bounded loops (24 teams, 16 questions), views listed in `ECOSYSTEM.md`. Done; deployed with a smoke round.
- Listing: README row, `ECOSYSTEM.md` row, `docs/ideas.md` row. Done.
- Never Unbounded: Archivo Black and Archivo. Done.
- Worker code is ASCII only: regexes with accented letters and dashes use `\u` escapes. Done.
- **Fixed during the build:** non-ASCII bytes in the worker bundle; a class name shared by the stepper buttons and the steps list (the steps collapsed to one word a line on phones and the step counter printed on the + and - buttons); the "On paper" label picking up the paper sheet's styles; the sample's stage bar and dock covering the piles; the top bar wrapping on phones; header text contrast on light pages; tabs and stage links with the wrong ARIA attributes; pile buttons whose spoken names didn't match their text; a page opening scrolled to the bottom; the hand-in button still saying "Hand in" after the sheet was in.

## Polish

Checked live on Paseo (pens-down-dec19.paseo.li) through the dot.li browser bar, signed out, in a 500px phone window, light theme: the home page's piles mark on a tap ("4 teams get the point"), the sample sheet takes an answer, the hand-in sheet names the blanks, who can read it and the cost, and the sheet then shows "Handed in". The Quality checks run adds 390px and desktop shots in light and dark.

- **First screen:** the marking moment itself: question 1 large over the pub table photo, the Ulaanbaatar pile of four and Beijing alone, tappable, then "Mark a quiz round in a minute." with Host a quiz night and Try the sample night.
- **Real content everywhere:** the sample is the PRODUCT.md night (Dev, Priya, Tom, Hannah, Kwame, Rosa on paper, Ben); empty states say what will appear.
- **Numbers:** "4 of 5" handed in, "Writing, 7 of 8", "+8" and "2nd with 20", "$30.80", plural forms, "1 team".
- **Copy:** buttons say what happens ("Hand in round 3", "Open round 4", "Join and pay"); sheets say who can read answers and what it costs.
- **Dark mode:** its own palette in `src/tokens.css`, the default for a pub at night; light is the paper ground.
- **Edges:** a broken link has its own page; a browser visitor sees why joining needs the app and is offered the sample.

## Adversarial

- **Copying the next table:** sheets are sealed on the phone; the chain and the other tables see ciphertext only.
- **Handing in after the answer is read out:** the contract refuses any sheet after pens down.
- **A host changing the prize after seeing the scores:** the split is fixed at `create`; `finish` pays by it and nothing else.
- **A host giving points to a team that wrote nothing:** refused for app teams (`NoSheet`); paper teams are ticked by hand, as on paper.
- **A host who disappears with the pot:** after the finish-by time anyone can cancel, and every entry goes back.
- **Googling on a second phone:** not stopped, and the site says so; the host sees when a team's sheet was left for another app during a round.
- **Acting twice or late from the chat:** options carry the quiz and round and are checked against the night as it is now.

## Untested

Not yet run in the app:
- the product chat in Chats (a team's room and the host's room), numbered options and typed answers;
- signing `create`, `join` with the batched CASH approval, `handIn`, `pensDown`, `mark`, `finish` and `withdraw` from the app;
- sealing between two real accounts' keys from the app's storage;
- the statement store signals between two phones;
- notifications when a round opens and at pens down, the username on the join form, host storage for drafts, the theme, and opening the night inside the app.

The contract itself is tested on Paseo Asset Hub by the smoke round after each deploy (a full round, marking and withdraw).

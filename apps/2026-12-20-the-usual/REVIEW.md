# The Usual: review

The builder's evidence, then the independent reviewers' verdicts, newest first. Verdicts are pasted word for word and never edited.

## Independent review

Not yet run: it runs on the live preview after the live review (RECIPE.md gate 7).

## Design review

Not yet run: it runs on the live preview's screenshots and filmstrips (RECIPE.md gate 8).

## In-app proof

Not yet proven. A builder on the cloud computer can't open the Polkadot app, so gate 5 is reported as failing until the owner opens the site in the app, goes to its rooms in Chats and sends a screenshot or recording (`proof/app-chat.*`). On a nightly build the worker can be added under Settings → Debug menu → Product bots → Add product, with `https://worker.the-usual-dec20.paseo/worker.js`.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (Ines, a home microbakery in Somerville with a Saturday bread club on a standing list, a form and monthly Venmo; her regulars Mira, Theo, June and Leo; 30 dated, sourced complaints in `docs/research/the-usual.md`).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (the standing list with monthly Venmo, Google Forms, Hotplate, Local Line, Harvie, Bakesy).
3. Original: `site.json` `originality` (shape `agent`, the first site of that shape; nearest `reserved-dec18`, `sign-off-dec16`, `habit-pact-dec09`), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (Too Good To Go, Misfits Market, Starbucks), the hero shots in `public/hero/`, and the 390px screenshots in the Quality checks run.
5. Chat in the Polkadot app: not yet proven (see "In-app proof").
6. README and hero screenshots: `README.md`, `public/hero/`, the home page's bake list screenshot, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (round 3: Verdict: build) and "Independent review" above.
8. Designed like a studio made it: `DESIGN.md` from "Design brief" to "Imagery", and "Design review" above.

## Minimums

- **Useful:** the pitch and scenario in `PRODUCT.md` (Small Hours Bakery, the week of Saturday 26 December: Mira's usual, Theo's spare olive loaf, June away for Christmas, Sam's two spare loaves, Leo's allowance run out, Kofi who never came). The sample (`src/demo.ts`) plays that week with the same names and amounts from a fixed script, so the run always ends at 57 items and $736.
- **Deep:** `agent` (a usual is a mandate with limits: the loaves, a weekly cap and an allowance; the contract acts for the regular each week inside them and stores a result per week, the receipt), `multiparty` (skip and spares until the cutoff, the run, baked, handed over, collect or refund, with deadlines both ways), `algorithm` (the dough plan: baker's percentages scaled to the list with loss, the fewest mixes under the mixer's capacity, balanced, and the oven loads; property-tested in `src/domain/dough.test.ts`), `realtime` ("I'm at the door" over the statement store, with polling as the fallback).
- **Stack-deep:** `contracts`, `assets`, `statements`, `app`; see "Stack depth".
- **Technical:** domain, chain-mirror and worker tests with fast-check properties (`npm test` in Quality checks); 44 Foundry tests including `testFuzz_neverAboveCap` (`contracts/test/TheUsual.t.sol`); adapters with timeouts and an in-memory mirror of the contract in `src/chain/fake.ts`; a smoke week on Paseo in the "Deploy contract to Paseo" run.
- **Native:** the product chat (`src/worker/`): a status room, a room per bakery for each regular (this week, skip by number or word, spares in words like "spare 1 rye", the receipt, not bought and why, out of the oven, "I'm at the door", money back) and a bake list room for each baker (orders closed with the count, reply 1 to buy every usual, the final list with the dough, out of the oven, collect, who's at the door). Plus notifications for receipts and the cutoff, the username, host storage, the app's theme and links that open the page inside the app.
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "My loaf is bought every Thursday at 8 unless I skip it, and never for more than $12."
- The flow: `join` records the usual and its weekly cap; `skip` works until the cutoff; `buyUsuals` (anyone may run it, after the cutoff) charges each due usual inside its cap and stores `Bought`, `OverCap` or `CouldNotPay` per week; `buySpares`, `markBaked`, `handOver`, `collect` and `refund` finish the week. The page and the chat read `weekLines`, `spareLines`, `getWeek` and `results` back.
- The removal test: with a spreadsheet in its place, the baker is back to charging cards or chasing Venmo, and the regular has only the baker's word for what was bought.

**Assets (CASH)**
- The person's words: "I allowed $96 once, and it pays $12 a week until it runs out or I stop it."
- The flow: starting a usual sends `Assets.approve_transfer` for the allowance in the same signature as `join` (`Utility.batch_all`); each run pulls one week through the asset's ERC20 address; the page reads `Assets.Approvals` and `Assets.Account` for what's left. Money waits in the contract until a baked pickup is over.
- The removal test: without it, someone holds a card on file and can charge it whenever they like.

**Statements (the statement store)**
- The person's words: "I tap I'm at the door and Ines sees my name at the top of her list."
- The flow: the regular's page and room publish `here` on `the-usual/v1/porch/<bakery>/<week>`; the baker's page and room subscribe and lift that name to the top of the pickup list.
- The removal test: without it, the regular texts or knocks, and the list doesn't move.

**App (the Polkadot app as host)**
- The person's words: "The receipt comes to my bakery's room in Chats on Thursday night, and I skip a week by replying 1."
- The flow: the worker in each person's own app reads their usuals and bakeries, posts each change once with numbered options, asks for the approval in the app before a skip, a spare, the run or a collect, and opens the page inside the app when it can't.
- The removal test: without it, the week goes back to a group chat and a form.

## Invariants

| Promise | Test |
|---|---|
| A usual is never charged above its weekly cap | Foundry `testFuzz_neverAboveCap`, `test_largestOrder`; `src/chain/fake.test.ts` "a usual over its cap, or past its allowance, isn't charged" |
| A week is charged at most once per usual | Foundry tests of a second run; `src/chain/fake.test.ts` "a usual buys once at the cutoff"; the smoke week on Paseo |
| Nothing is bought before the cutoff, and a skip can't change after it | Foundry; `src/chain/fake.test.ts` "a skip holds until the cutoff and only for a week the usual is due" |
| Money is never made or lost: what left the regulars is held, paid out or refunded | `src/chain/fake.test.ts` (fast-check) "money is never made or lost"; Foundry scenario test |
| The baker collects only after a baked pickup; an unbaked or cancelled week goes back | Foundry; `src/chain/fake.test.ts` "the baker collects only after a baked pickup" |
| The dough plan never overfills the mixer and always makes enough | `src/domain/dough.test.ts` (fast-check) |
| Each chat line goes out once, and a number means what the room last showed | `src/worker/logic.test.ts`, `src/worker/bot.test.ts` |

## Musts

- Architecture: `src/domain` pure, `src/chain` one adapter per capability with timeouts plus an in-memory mirror, `src/ui`, `src/screens`, `src/worker` sharing `src/domain`; TypeScript strict; the chain client loads after first paint and nothing signs on the home page.
- Money in `bigint` with CASH's 6 decimals, shown in dollars, with the exact CASH figure on the review sheet.
- Demo mode on the mirror with the scenario's names and amounts, four moments and three points of view reachable by links.
- Contract: no owner or admin, custom errors mapped to words, events for every change, bounded loops (60 usuals a run), views for other sites listed in `ECOSYSTEM.md`.
- Never Unbounded: Young Serif, Instrument Sans and Courier Prime.

## Polish

To be written after the live review.

## Adversarial

- **A baker raising prices to drain allowances:** a usual is never charged above its weekly cap; over it, the week isn't bought and the regular is told.
- **Running the week twice:** a second run charges nothing (results are stored per usual and week).
- **Running it early:** refused before the cutoff (`TooEarly`).
- **A baker who never bakes:** if the week isn't marked baked by the end of pickup, every regular takes their money back; the baker can't collect.
- **A regular with no money left:** the week isn't bought, they're told, and they come off the list.
- **Overselling spares:** refused above the week's spares (`SoldOut`).

## Untested

Not yet run in the Polkadot app: the rooms in Chats, the approval prompts, notifications, the statement store between two phones, and a usual's allowance approved from a real account. The contract itself is tested on Paseo Asset Hub by the smoke week.

# Sign Off: review

The builder's evidence for each bar, then the independent reviewer's verdicts. The builder does not score the site; the scores are the reviewer's.

## Independent review

(Pending: the final review is pasted here word for word, newest first.)

## In-app proof

Not yet proven. The room runs from the same code (`src/worker/bot.ts`, `src/worker/logic.ts`) in the page's demo and in the deployed chat worker, and the worker is published with the site (`polkadot-app-deploy.config.ts`, `worker.js` with `includes: ["chat"]`). Nobody has yet opened it inside the Polkadot app. Asked of the owner: a screenshot or screen recording from the Polkadot app of the job's room in Chats, ideally with a lock or a sign-off finished from its buttons, to save as `proof/app-chat.png` (or `.mp4`), with the device, app build and time.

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

(Filled in from the live review on phone and desktop, light and dark.)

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

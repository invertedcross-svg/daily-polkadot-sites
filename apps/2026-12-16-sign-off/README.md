# Sign Off

**Get paid for the work you deliver.** Your client locks the money before you start. You deliver. If they sign off, or say nothing until the review date, it's paid to you by itself.

Live on Paseo: [sign-off-dec16.paseo.li](https://sign-off-dec16.paseo.li) · in the Polkadot app: `sign-off-dec16.paseo` · try the [sample job](https://sign-off-dec16.paseo.li/#demo)

| The sample job on a phone | The job's room, as the sample shows it |
|---|---|
| ![A Sign Off job for a roastery logo: $300 paid at kickoff, $300 held for sign-off, and the review clock](public/hero/job-phone.png) | ![The job's room: the next step as a message with buttons to sign off or ask for changes](public/hero/chat-phone.png) |

Both are the [sample job](https://sign-off-dec16.paseo.li/#demo) on the live site. The room on the right is drawn by the site, but its messages and buttons come from the same bot code that runs the room in the Polkadot app's Chats. A capture from inside the app is still to come.

## Why it's useful

Ana is an illustrator in Valletta. Marco runs Harbour Street Roasters in Toronto and wants a logo for $600. Today she does what most freelancers do: asks for 50% up front by bank transfer, sends the files, and chases the rest by email. Sometimes the second half never comes; sometimes the client stops answering after "just one more change". Platforms like Upwork fix the money but take 10% and own the client relationship, and most of Ana's clients find her on Instagram, not on a marketplace.

Sign Off is the part of a platform she actually needs, without the platform:

- **The money is there before she starts.** Marco locks the whole $600 when he accepts the job. Neither of them can take it out alone.
- **Silence isn't a no.** After she delivers, Marco has five days (they agreed) to sign off or ask for changes. If he says nothing, the rest is paid to her by itself.
- **Changes have a limit.** The two rounds of changes they agreed are counted. After that, Marco can only point at a checklist line that's missing, and she gets one fix.
- **Missing the date costs her, not him.** If she doesn't deliver on time, Marco can take the whole amount back.
- **His files unlock the moment she's paid.** The real files are sealed until she collects; collecting publishes the key.

## How it works

1. **Write the job.** A title, a checklist of what you'll hand over, the price, a kickoff share (0, 25 or 50%), the delivery date, rounds of changes, review days and turnaround. The words are sealed on your phone with a key that only lives in the link.
2. **Send the link** the way you already talk to the client. They open it in the Polkadot app and lock the money: one approval to let Sign Off take the CASH, one for the lock. If the job requires it, only someone the People chain has verified can lock it.
3. **Deliver.** Pick your previews and your real files. Sign Off watermarks the previews, encrypts both on your phone and stores them on Bulletin. The kickoff share is yours the moment you deliver on time.
4. **The review clock runs.** Your client signs off, asks for a round of changes, says a checklist line is missing, or does nothing. Each moment has one clock, and the biggest thing on screen says whose move it is and what happens when it runs out.
5. **Collect.** Collecting the rest publishes the file key, so the files open for your client at the moment you're paid.

Each job has a **room in Chats**. The room posts when it's your move, with the right buttons (lock, sign off, ask for changes, collect), answers questions like "when do I get paid?", and sends a reminder the day before a clock runs out. Everything it does goes through the same contract call and the same approval in the Polkadot app as the page.

## Why Polkadot

- **A contract on Paseo Asset Hub holds the money, in CASH** (`contracts/SignOff.sol`, deployed at `0x626b93646be75834f7bd99430344a34f4ed169e3`). CASH is the dollar coin the Polkadot app shows; on Asset Hub it's the pUSD asset (id 50000413, 6 decimals), and the contract takes it through the asset's ERC20 address `0x02faf21d00000000000000000000000001200000`: the client approves the job's amount and `lock` pulls it in, and every payout is a CASH transfer. Every rule above is code: who can call what in which phase, the clocks, the rounds and the payouts. No one, including us, can move the money except by those rules. Every step is written to an on-chain history with its block.
- **Bulletin stores the deliverable.** Previews and files are encrypted on the freelancer's phone (AES-GCM with keys derived from the link and a secret only she holds) and stored on Bulletin through the Polkadot app's Cloud Storage. The contract records only their CIDs and the hash of the file key; collecting reveals the key.
- **The People chain says who's a person.** The contract asks the personhood precompile about both sides and records it on the job, so a freelancer can require a verified client and either side sees a "Verified person" badge.
- **The Polkadot app is the product's home.** Signing through the app's signer with fees covered by its allowance, a worker that runs a room per job in Chats, reminders through its notifications, the person's username, Sign Off's storage in the app (shared with the worker, so the room can collect without asking again), the app's theme, and links that open the job inside the app.

## For developers

- `src/domain`: the job rules mirrored from the contract (`job.ts`, property-tested with fast-check so that money always adds up and nobody can get stuck), money, crypto, links and time zones.
- `src/chain`: Paseo (`paseo.ts`), Bulletin (`bulletin.ts`), the Polkadot app (`host.ts`) and an in-memory chain for the demo and tests (`fake.ts`).
- `src/worker`: the product chat. `bot.ts` is the room; `logic.ts` decides what it says and which buttons it shows. The demo runs the same `Bot` in the page.
- `contracts`: `SignOff.sol` with Foundry tests and a smoke test that runs after deploy.
- Tests run in CI (`.github/workflows/quality.yml`): `npm test`, `tsc`, the build, Playwright screenshots on phone and desktop in light and dark, and axe.

Design notes are in [DESIGN.md](DESIGN.md), the product pitch in [PRODUCT.md](PRODUCT.md) and the reviews in [REVIEW.md](REVIEW.md).

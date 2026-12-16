# Sign Off: design

The look is **"press proof"**: the sheet an illustrator gets back from the printer before a job is signed off. Cool proof-white paper, black key-plate type, and process magenta as the one ink that means money moving. Crop and registration marks frame the money bar; while money is only held, the magenta plate sits a hair out of register, and when it is paid the plates snap into register. Display numbers and headlines are set in **Gloock**, a high-contrast serif with sharp, printerly wedges; everything you read is in **Hanken Grotesk** with tabular figures. Dark mode is the light table at night: blue-black glass, white key lines, the same magenta lit from below. It differs from every earlier site in fonts (no earlier site uses Gloock or Hanken Grotesk), primary colour (process magenta) and layout idea (one money bar with one clock, framed by print marks, on a single phone column).

## Research

Sources read on 16 Dec 2026, and what each one decided.

| # | Source | What it decided |
|---|---|---|
| 1 | Wise, phone app ([App Store](https://apps.apple.com/gb/app/wise-global-money/id612261027)) and its transfer tracker ([how do I track my transfer](https://wise.com/help/articles/2977947/how-do-i-track-my-transfer), [when will my money arrive](https://wise.com/help/articles/2941900/when-will-my-money-arrive)) | One plain sentence about when money lands, a dated step list underneath, and honesty when a step is slow. Our clock line copies that shape: "Paid to you by itself on Wed 16 Dec, 15:00", with the job's history as dated rows below it. |
| 2 | Monzo, phone app ([App Store](https://apps.apple.com/gb/app/monzo-bank-mobile-banking/id1052238659)) and its Pots | Money set aside is shown as its own named object with one big number, not as a line in a statement. Our held money gets the same treatment: one bar, one big amount, and what it is waiting for. Monzo's activity list (rows with an icon, a name, an amount on the right) is our history list. |
| 3 | Upwork, phone app ([App Store](https://apps.apple.com/us/app/upwork/id1446736499)) and fixed-price milestones ([Get paid for fixed-price contracts](https://support.upwork.com/hc/en-us/articles/211063718-Get-Paid-for-Fixed-Price-Contracts)) | Freelancers already understand "funded milestone" and "released automatically if there's no response". We keep those ideas but drop the marketplace words: "locked", "delivered", "signed off", "paid by itself". Upwork hides the 14-day release in help text; we make the release time the biggest thing on screen. |
| 4 | Apple HIG, [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) and [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) | Every signing step is a sheet with Cancel always visible and a main button that names the outcome ("Lock €600", "Sign off and pay €300"). One prominent button per screen, in a sticky bottom bar in thumb reach. 44px targets. |
| 5 | Material 3, [Bottom sheets](https://m3.material.io/components/bottom-sheets/guidelines) | On phones the sheet rises from the bottom with a grab bar and rounded top corners; on desktop it becomes a centred dialog of the same width. |
| 6 | Ledger, [Clear signing](https://www.ledger.com/academy/topics/ledgersupport/what-is-clear-signing) | The review sheet reads like a receipt in plain words: what the step does, to whom the money can go and when, the amount in € and PAS, the network fee, what becomes public, and what can't be undone. |
| 7 | WAI-ARIA APG, [Dialog (modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) and [Meter](https://www.w3.org/WAI/ARIA/apg/patterns/meter) | Sheets are native `<dialog>` with focus moved in and returned to the opener, Escape to close. The money bar is a labelled figure with a text summary; the review clock is a `role="meter"` with `aria-valuetext` in words ("3 days 4 hours left of 5 days"), and the live time is announced only when the phase changes, never every second. |
| 8 | `Shawntabrizi/polkadot-chat-agents` chat rules and `lovelaced/mandate`'s worker (both in `docs/research/prototypes.md`) | The room acknowledges every typed message, offers at most four buttons, posts a reference line with the block number after each send, and never repeats itself. The page has a "Continue in Chats" link at each moment where the next step can be done in the room. |
| 9 | Visual: printer's marks ([Printer's Marks, PrintNinja](https://printninja.com/printers-marks/), [Printing registration](https://Www.Wikipedia.org/wiki/Printing_registration), [Prepress proofing](https://Www.wikipedia.org/wiki/Prepress_proofing)) | Crop marks at the four corners of the money panel, a registration target as the logo, and a CMYK colour strip as the thin rule under the header. "Out of register" (the magenta plate offset by 2px) is how held money looks; "in register" is paid. |
| 10 | Visual: [Gloock](https://fontsource.org/fonts/gloock/about) (Duarte Pinto, [source](https://github.com/duartp/gloock)) | Gloock for the amount, the clock and the job title only: its high contrast reads as print, and its figures are big and calm at 56px. Never for body text. |
| 11 | Visual: [Hanken Grotesk](https://fontsource.org/fonts/hanken-grotesk) | A quiet grotesk for everything else at 400, 500 and 700, with tabular figures (`font-variant-numeric: tabular-nums`) for money, dates and the clock's small units. |
| 12 | `docs/research/product-design.md` (rules 1.10, 2.x, the craft list) | The largest thing on screen is the money bar and its clock; optimistic updates only with a visible pending state; motion on `transform` and `opacity` only, exits faster than entrances. |

## Phone references

Screenshots of each, from their App Store pages, are saved in the session's working folder (`/home/user/refshots/`: `wise-store-1.jpg`, `wise-store-2.jpg`, `monzo-store-1.jpg`, `upwork-store-1.jpg`), not in the repo.

| App | Link | What we take |
|---|---|---|
| Wise | [App Store](https://apps.apple.com/gb/app/wise-global-money/id612261027) | A single sentence about when the money arrives above a dated step list; big amount in a serif-weight display, small label in grey above it; one green main button at the bottom; honest "this step is slow" copy. |
| Monzo | [App Store](https://apps.apple.com/gb/app/monzo-bank-mobile-banking/id1052238659) | Money set aside as a named object with one big number; activity as plain rows, amount right-aligned, no cards inside cards; the brand colour used sparingly on a calm background. |
| Upwork | [App Store](https://apps.apple.com/us/app/upwork/id1446736499) | Contracts and messages side by side: the conversation is where the work happens, and the contract's state shows above it. We copy that pairing with the app's Chats: the page shows the money and the clock, the room is where people talk and press. |

What we will not copy: Monzo's hero photography (no decoration over a quarter of the first screen), Upwork's dense contract tabs.

## Signature interaction

**The review clock.** The job's money is one horizontal bar in a crop-marked panel, split into its two parts: the kickoff (default 50%) and the rest. Under it is one line that always says whose move it is and what happens when time runs out, and a Gloock countdown ("4d 03h").

States:
- **Open (not locked yet):** the bar is an outline with diagonal hatching ("Not locked yet"); the clock line reads "Waiting for Marco to lock €600" and the countdown shows time to the delivery date.
- **Locked:** both parts fill with magenta, printed a hair out of register (the magenta plate is offset 2px right and up from its black key outline). "€600 locked. €300 is yours when you deliver by Fri 11 Dec, 18:00."
- **Delivered:** the kickoff part comes into register with a 300ms snap and a small "Paid" stamp; the rest becomes the clock. Thin day ticks are drawn across it (one per review day) and an ink line drains from right to left as time passes. "Paid to you by itself on Wed 16 Dec, 15:00 unless Marco asks for changes."
- **Changes asked / something's missing:** the rest stays out of register and the clock switches to Ana's turnaround deadline; the tick colour turns warning amber ("Ana's move: changes due Tue 15 Dec, 15:00").
- **Signed off or the clock ran out (ready to collect):** the rest snaps into register (transform only), the drain line fills, and the big number counts up to the amount paid. "€300 is ready. Collect it to unlock Marco's files."
- **Paid:** the whole bar is in register with a "Signed off" stamp; under it, the download-by date for the files.
- **Refunded / cancelled:** the refunded part turns to key-grey and slides under the bar's baseline (a 200ms translate), labelled "Back to Marco".
- **Reduced motion:** no snap, offset or count-up; states swap with a 150ms fade.
- **Error:** if a read fails, the bar keeps the last known state, greyed, with "As of block N" and Try again.

It works the same for both sides: Ana reads "paid to you", Marco reads "paid to Ana". In demo mode a "Skip ahead" control moves the scenario to the next moment so the reviewer sees every state.

## Layouts

**Phone (360 to 500px), one column, designed at 390 by 844 first.** Top to bottom on a job:
1. A slim header: the registration-mark logo, the job's title, the other person's name with a "Verified person" tick when the contract recorded one, and the connection chip.
2. The money panel (the review clock): about 40% of the first screen. This is the product's information, so it may be large.
3. The next-step line in plain words, then a sticky bottom bar with the one main button for this person and moment ("Sign off and pay €300"), a quieter second action where it applies ("Ask for changes · 1 of 2 left"), and "Continue in Chats" as a text link when inside the app.
4. The deliverable: previews in a two-across grid (tap to enlarge), the checklist with ticks, and "Files unlock when €300 is paid".
5. The history: dated rows (Locked, Delivered, Changes asked…) with the block number on each, like Wise's tracker.
6. The terms: amount, kickoff share, rounds, review days, delivery date, in a two-column definition list.

On the landing screen: one sentence, the hero screenshot of a real job, three lines of why, and the sticky "Start a job" bar with "See a sample job" beside it. "Your jobs" rows sit below for returning people.

**Between (720 to 959px):** the same column, wider, with the previews three across and terms beside the history in two columns.

**Desktop (960px and up), adapted from the phone:** a centred page up to 1120px with about 88px left at the top for paseo.li's floating bar. Two columns: the main column (money panel, next step, deliverable) at `minmax(0, 1.5fr)` and a sticky side rail at `minmax(300px, 1fr)` with the history, the terms and the chat link. The sticky bottom bar becomes the action row directly under the money panel. Text lines stay between 45 and 75 characters.

Why: on a phone the only question is "when do I get paid, and what do I do now?", so the bar, the clock and the button come first and fit in one screen. On a desktop the freelancer is usually managing several jobs, so the details sit alongside instead of below.

## Components and states

| Component | States |
|---|---|
| Button (primary, default, quiet, danger) | rest, hover (fine pointers only), pressed (1px down), focus-visible (3px cyan-plate ring with 2px offset), disabled (no pointer, 45% ink), loading (label says what is happening: "Locking…") |
| Money panel | not locked, locked, delivered (clock running), changes asked, something missing, ready to collect, paid, refunded, cancelled; skeleton while loading; stale ("As of block N") |
| Next-step line and bottom bar | one per role and phase; "Nothing to do: Marco has until Wed 16 Dec, 15:00" when it isn't your move; outside the app: "Open in the Polkadot app to sign" with a copy-link button |
| New job form | title, client's name (only for the room and messages), amount, kickoff share (0 to 50%, stepper), delivery date and time, checklist (1 to 8 lines), rounds of changes (0 to 5), review days (3 to 7), turnaround days (1 to 7), verified-people-only switch; inline errors under each field; preview of what Marco will see |
| Share step | the client link with Copy and Share; "Continue in Chats" |
| Deliver sheet | choose files, previews made on the device, encrypting, uploading (with a byte count), saving on Paseo; failure at each step with retry; Bulletin allowance ask with one line on why |
| Review sheet | review, approve in the app, sending, included in block N, done, rejected (back without an error tone), failed (what was sent, why, try again), timed out ("still confirming") |
| Preview grid | loading, decrypting, shown, broken link ("This link is missing its key"), expired ("Files are kept about two weeks; ask Ana to upload them again") |
| History rows | empty ("Nothing yet"), sparse, dense (latest 20 then "Show all") |
| Job list on home | empty (start one or see a sample), loading skeleton, list with each job's clock, Paseo unreachable |
| Pages | loading, not found ("There's no job 42 on Paseo"), broken link, Paseo unreachable (Try again), outside the app (read-only, sample offered) |

Toasts enter from below in 200ms and leave in 160ms; sheets rise in 400ms and leave in 300ms.

## Contract

`SignOff.sol` on Paseo Asset Hub (pallet-revive). No owner, no admin, no pause, no upgrade. Every payout goes to the caller (`msg.sender`), so nobody can be blocked from their own money by someone else's account.

| Function | Who can call | What it changes |
|---|---|---|
| `create` | anyone (becomes the freelancer) | a new job: the sealed words (title, checklist and names, encrypted with the link key) and the number of checklist lines, amount, kickoff share (at most 50%), delivery deadline (1 hour to 90 days ahead), rounds (0 to 5), review days (3 to 7), turnaround days (1 to 7), the invite fingerprint, verified-people-only; records the freelancer's personhood status |
| `cancel` | the freelancer, before it is locked | closes the job |
| `lock` | anyone holding the invite, not the freelancer, before the deadline | takes exactly the amount and becomes the client; in verified-people-only jobs the personhood precompile must report the caller as a person; records the client's status |
| `deliver` | the freelancer, on time | saves the preview and files pointers and the key fingerprint; on the first on-time delivery pays the kickoff share to the freelancer; starts the review clock |
| `askChanges` | the client, while the clock runs, with rounds left | uses one round; sets a new delivery deadline of turnaround days |
| `flag` | the client, while the clock runs, once rounds are used up | first time: names the missing checklist item and gives one fix with a new deadline; on the fix delivery: ends the job and refunds the rest to the client, and the files stay locked |
| `giveBack` | the freelancer, before being paid | ends the job; the rest becomes the client's to reclaim |
| `signOff` | the client, after a delivery | lets the freelancer collect now |
| `collect` | the freelancer, after sign-off or once the clock has run out, within 12 days of the delivery | checks the key against its fingerprint, publishes it (which unlocks the files) and pays the rest to the freelancer |
| `reclaim` | the client | the money still held, when the freelancer missed a deadline, the job was given back, or the freelancer didn't collect within 12 days of delivering |
| `reshare` | the freelancer, after being paid | points to a new upload of the same files (for when the first one expires) |

Views: `getJob(id)`, `jobsOf(account)`, `statsOf(account)` (finished jobs, total paid, refunded), `nextId()`. Events for every change.

How the attacks are stopped:
- **Acting twice:** each step checks the phase (`WrongPhase`), so a second lock, delivery, sign-off or collect fails; `kickoffPaid` and `refunded` flags stop a second payout.
- **Acting for someone else:** every write checks the caller's role (`NotFreelancer`, `NotClient`); the freelancer can't lock her own job (`SelfDeal`); payouts only go to the caller.
- **Acting out of order:** a phase machine (Open, Locked, Delivered, Changes, Flagged, Released, Paid, Refunded, Cancelled) with `TooEarly` and `TooLate` on each deadline.
- **Front-running the invite:** the invite secret is only in the link; a stranger who copies it from a pending lock pays the full amount and gets nothing they didn't pay for, and the freelancer can `giveBack` before doing any work. Verified-people-only jobs also need a person.
- **Griefing by never acting:** a silent client is paid out by the clock (`collect` after `reviewEnds`); a silent freelancer is refunded by the clock (`reclaim` after the deadline, or 12 days after delivery); nobody needs the other to move.
- **Bad-faith flagging:** a flag needs the rounds used up and names a checklist item; the freelancer gets one fix and keeps the kickoff; the files stay locked when the rest is refunded.
- **Wrong key:** `collect` checks `keccak256(secret) == keyHash` (`BadKey`), so a freelancer can't be paid while leaving the files locked.
- **Dust or the maximum:** exact value only (`WrongAmount`); amount above zero and at most 10^30; strings bounded (`BadTerms`); no loops over growing storage in writes.
- **Reentrancy:** state and flags change before every transfer; a failed transfer reverts (`TransferFailed`).

Each error reaches the person as a plain sentence (`ERROR_WORDS` in `src/chain/types.ts`), for example `TooLate` becomes "The deadline for that has passed." and `NotAPerson` "This job is for verified people, and the app didn't confirm you as one."

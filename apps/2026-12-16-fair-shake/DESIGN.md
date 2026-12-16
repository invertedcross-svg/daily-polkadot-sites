# Fair Shake: design

The look is **"sprung floor"**: a sports-hall floor in daylight. Maple-coloured boards for the background, painted court lines in blue and red, chalk-white cards, and a volt-green bib colour reserved for the one thing to press. Kit numbers and headlines are set in Saira Stencil One, the stencilled lettering of shirt numbers and gym signage; everything you read is in Barlow with tabular figures. Dark mode is the same hall at a floodlit night game, not an inversion. It differs from every earlier site in fonts (no earlier site uses Saira Stencil or Barlow), primary colour (volt green on maple) and layout idea (the week drawn as a court).

## Research

Sources read on 15 Dec 2026, and what each one decided.

| # | Source | What it decided |
|---|---|---|
| 1 | OpenSports waitlist guides ([player guide](https://opensports.ca/blog/what-to-expect-from-the-waitlist-guide-for-players-app--web), [waitlist](https://opensports.ca/waitlist)), product teardown | Players think in "spot" and "waitlist", so we say "place" and "waiting list" and show a person's position in it. OpenSports makes the promoted person press Join within a window; we promote automatically because the fee is already held, and say so in the drop-out sheet ("Your place goes to Joe, and your €6 comes back"). |
| 2 | CourtReserve reservation lottery ([help article](https://intercom.help/courtreserve/en/articles/11908541-reservation-lottery-timed-reservation-randomization)), product teardown | Its one good line, "there is no advantage to clicking faster", became our home-page promise. Its gap (losers get the standard error and no reason) set the rule that every person sees their place and the reason for it, never a bare "full". |
| 3 | Spond's waiting list and payments help ([waiting list](https://help.spond.com/en/articles/26057-what-is-the-maximum-participants-feature-and-how-does-the-waiting-list-work), [payments](https://help.spond.com/app/en/articles/129968-payment-for-events)) | Fees collected at sign-up feel normal to players, so entering and paying is one step with one review sheet, and the sheet states what happens to the money in each case (in, waiting, dropping out). |
| 4 | Apple HIG, [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) and [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) | Sheets for every step that signs (enter, drop out, open a week), with Cancel always visible and the main button naming the outcome ("Enter and pay €6"). One prominent button per view. 44px touch targets. |
| 5 | Material 3, [Bottom sheets](https://m3.material.io/components/bottom-sheets/guidelines) and [Radio buttons](https://m3.material.io/components/radio-button/guidelines) | On phones the sheet rises from the bottom with a grab bar and rounded top corners; on desktop it becomes a centred dialog. The level picker is a set of large radio cards, not a slider, because each level needs a word ("Getting there"). |
| 6 | Ledger, [Clear signing](https://www.ledger.com/academy/topics/ledgersupport/what-is-clear-signing) | The review sheet reads like a receipt in plain words: what it does, to which contract (named, short address), the amount in € and PAS, the network fee in PGAS, what becomes public (your nickname and level), and what can't be undone. |
| 7 | WAI-ARIA APG, [Dialog (modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) and [Radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) | Sheets are `<dialog>` with focus moved in and returned to the button that opened them, Escape to close. Levels are native radios in a fieldset with a legend, so arrow keys work. The court figure carries a text summary for screen readers, and the order is a real ordered list. |
| 8 | Visual: [Saira Stencil One specimen](https://fonts.google.com/specimen/Saira+Stencil+One) and the [Barlow](https://tribby.com/fonts/barlow/) story (a grotesk drawn from California road signs) | Stencil for kit-number moments only (headline, your position, the logo); Barlow at weights 400 to 700 for everything else, with tabular numbers for money and times. |
| 9 | Visual: indoor court markings ([FIVB rules, court and lines](https://www.fivb.com/volleyball/the-game/official-volleyball-rules/)) and the maple of a sprung floor | Lines are 3px painted strokes (`--line-w`); the court is a blue outlined panel, the waiting bench a red one; floor boards are a faint repeating seam on the background. |
| 10 | Visual: sports-club bibs and printed team sheets | Volt green is the bib colour and only the main action wears it; teams take four bib colours that work on both floors; the team sheet is a two-column printed list with totals. |
| 11 | `docs/research/product-design.md` (rules 1.10, 2.x, the craft list) | The largest thing on screen is your place or the time left to enter; optimistic updates only with a visible pending state; motion on `transform` and `opacity` only, exits faster than entrances. |

## Signature interaction

**The Shake.** The week is drawn as a court. While entries are open, every entrant is a ball in a drum, and a ball is bigger for each week its player has missed (that is what puts them ahead). When the draw is in, the drum wobbles and the balls fly out one by one in draw order: onto the court's numbered places first, then onto the red bench as the waiting list. Your own ball has a ring. The motion is the explanation: you watch the people who missed out last time leave the drum first.

States:
- **Open:** the drum holds everyone who has entered; the court shows empty numbered places; "12 places, 16 want to play".
- **Sealed:** the drum is closed with the block number it waits for ("Sealed to block 4,466,212"); a button to run the draw appears once that block has passed.
- **Shaking:** the drum wobbles for 700ms, then balls travel to their places one after another, 720ms each with an ease-out curve. The status line counts places as they fill (announced politely once at the end, not per ball).
- **Drawn:** balls sit on the court and the bench; teams tint them once teams are worked out. "Watch the draw again" replays it.
- **Reduced motion:** no flight; balls appear in place with a short fade.
- **Error:** if the draw call fails, the drum stays sealed and the sheet says what happened and how to retry.

The second, quieter interaction is **Check the draw yourself**: the block hash, the seed, every entry's ticket and the sort rule are laid out so anyone can recompute the order by hand, and the page does it in front of them with ticks.

## Layouts

**Phone (360 to 500px), one column, top to bottom:** the week's status card (your place or the time left, one main button in volt), the Shake, the order with reasons, teams, your card (reminder, drop out), the promise, roll call on game day, the chat preview, and sharing. The main action is in the first screen; the host's bar has room at the bottom. Long names truncate with the full name in the list below.

**Between (720 to 979px):** the same order in a wider column, with the Shake turning into a side-by-side drum and court, and lists in two columns.

**Desktop (980px and up):** a two-column composition capped at 1160px: the main column (status, the Shake, order, teams) at 1.6fr and a side rail at minmax(300px, 1fr) for your card, the promise, roll call, chat and sharing. The home page puts the pitch next to a live sample court instead of stacking them, and "How it's fair" becomes four columns. About 88px is left at the top for paseo.li's floating bar.

Why: on a phone the question is "am I in?", so that comes first and everything else follows in the order you need it during the week. On a desktop the organiser is looking at the whole group, so the court and the order get the width and the personal things sit alongside.

## Components and states

| Component | States |
|---|---|
| Button (primary, default, quiet, danger) | rest, hover (fine pointers only), pressed (1px down), focus-visible (3px court-blue ring with offset), disabled (40% and no pointer), loading (label changes to what is happening) |
| Status card | open, closing soon, sealed, ready to draw, drawn (in / waiting / not entered), game day, finished, cancelled; each with one headline and one main button |
| The Shake | open, sealed, shaking, drawn, replay, reduced motion; empty ("Nobody has entered yet") |
| Order list | before the draw (entered, by name), after (rank, name, reason chip: "missed 2 weeks", "ticket 0x3f…"), your row highlighted, dropped-out rows struck through |
| Teams | not yet (before the draw), balanced (totals and the gap), uneven numbers, one team |
| Review sheet | review, approve in the app, sending, included in block N, done, rejected (back to editing, no error tone), failed (what was sent, why, try again), timed out ("still confirming") |
| Entry sheet | nickname, level radios, personhood step in people-only games (explain, proving, proved, refused) |
| Roll call | not game day, live (on the way, running late with minutes, can't make it, not heard), outside the app (explains it needs the app) |
| Game list on home | empty (start a game or open a link), loading skeleton, list, unreachable |
| Pages | loading skeleton, not found ("There's no game N on Paseo"), broken link, Paseo unreachable (with Try again), outside the app (read only, demo offered) |

Toasts enter from below in 220ms and leave in 150ms; sheets rise in 420ms and leave faster.

## Contract

`FairShake.sol` on Paseo Next Asset Hub. No owner, no admin, no pause, no upgrade.

| Function | Who can call | What it changes |
|---|---|---|
| `createGame` | anyone | a new game with them as organiser (title, place, places, teams, fee, people-only) |
| `openSession` | the game's organiser | opens one week (only one live at a time) with closing time, refund cutoff and kick-off, checked in order and at most 60 days ahead |
| `enter` / `enterAsPerson` | anyone while open, or after the draw before kick-off | adds their entry with the exact fee; people-only games need a proof made over the caller's own address in this product's context |
| `leave` | the entrant | drops out with the refund rule: before the draw or from the waiting list, full refund; with a place, the place goes to the first waiting and the fee comes back; with nobody waiting, refund only before the cutoff, else the fee is forfeited to the organiser |
| `close` | anyone, after the closing time | seals the week to block number + 2, or seats everyone straight in when they fit |
| `draw` | anyone, after the sealed block | ranks by misses then ticket, seats the first N, the rest wait, updates the misses ledger |
| `settle` | anyone, after kick-off | credits the organiser with the fees of those who played and late forfeits; refunds anyone still waiting |
| `cancel` | the organiser, before kick-off | refunds everyone and restores the misses ledger |
| `withdraw` | anyone with credit | sends them their own credit (pull payments) |

How the attacks are stopped:
- **Acting twice:** one entry per account and per key (`AlreadyEntered`); people-only games key on the personhood alias, so a second account doesn't help. Coming back after dropping out reuses the same entry.
- **Acting for someone else:** every write uses `msg.sender`; a personhood proof is bound to the caller's address, so a copied proof fails (`NotAPerson`).
- **Acting out of order:** a phase machine (open, sealed, drawn, settled, cancelled) with `WrongState`, `TooEarly` and `TooLate` on every step.
- **Front-running the draw:** the seed is the hash of a block two ahead of closing, mixed with a running hash of every entry; entries are frozen once sealed, so nobody can enter or leave after seeing the hash. A block hash that has aged out falls back to a hash of the current block and the session records `fromBlockhash = false`, which the page shows.
- **Griefing by never acting:** `close`, `draw` and `settle` can be called by anyone, so a missing organiser can't freeze the money; `cancel` and withdrawals are always open.
- **Dust or the maximum:** the fee must be exact (`WrongFee`); nicknames are 1 to 24 bytes and levels 1 to 5 (`BadInput`); at most 48 entries and 32 places, so every loop is bounded.
- **Organiser running off with fees:** fees reach the organiser only at `settle`, after kick-off, and only for people who played or forfeited.
- **Reentrancy on withdraw:** credit is zeroed before the transfer.

Each error reaches the person as a plain sentence (`src/chain/types.ts` `ERROR_WORDS`), for example `TooLate` becomes "It's too late for that now." and `NotAPerson` "The personhood check didn't pass, so you weren't entered."

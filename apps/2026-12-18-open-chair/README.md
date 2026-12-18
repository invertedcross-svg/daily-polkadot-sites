# Open Chair

**A barber's chair that books itself and keeps its word.** When a client cancels, the freed time goes to the next person on the waitlist, who gets their own 15 minutes to take it in the Polkadot app's Chats before it moves on by itself. A small show-up deposit comes back by itself when you cancel in time or check in at the chair.

Live on Paseo: [open-chair-dec18.paseo.li](https://open-chair-dec18.paseo.li) · in the Polkadot app: `open-chair-dec18.paseo` · try [Andre's chair](https://open-chair-dec18.paseo.li/#demo) (the sample) or [the test chair](https://open-chair-dec18.paseo.li/#c=0)

| Sam's turn on a time that just opened up | Sam at the chair, checking in and paying |
|---|---|
| ![Andre's chair on a phone as Sam: a red card at the top says Fri 2:00 PM just opened up, a striped red bar counts down his 15 minutes, and one button says Take Fri 2:00 PM](public/hero/chair-phone.png) | ![The check-in sheet as Sam: pay Andre $40 for the cut and get the $10 deposit back, in one approval](public/hero/pay-phone.png) |

| Andre's Friday on a desktop |
|---|
| ![Andre's own view of Friday on a desktop: who came in, who is still coming, who took a time from the waitlist, and his chair's record](public/hero/andre-desktop.png) |

All three are the [sample](https://open-chair-dec18.paseo.li/#demo) on the live site. Inside the Polkadot app, each chair has a room in Chats where a freed time arrives with "Take it" and "Pass" ([screenshot](proof/app-chat.png)).

## Why it's useful

Andre rents one chair in a shop in Fruitvale, Oakland, and cuts about 35 heads a week, alone. Every booking is an Instagram DM or a text, often late at night. When someone cancels, the hour usually stays empty: only whoever happens to see his story knows it opened. When someone doesn't show, he loses the hour. Deposits by Cash App mean chasing people, and clients have no promise they'll get theirs back. Booking apps charge a monthly fee plus a cut of new clients, refund deposits only when the barber presses Refund, and run waitlists as a text link that whoever is quickest wins, when the alert arrives at all (sources in [PRODUCT.md](PRODUCT.md#complaint-mining)).

With Open Chair:

- **A cancelled time refills itself.** Marcus cancels Friday 2:00 PM two days ahead. Sam, first on the waitlist, gets it in his room in Chats with 15 minutes that are only his; if he passes or doesn't answer, it moves to Dee, then opens to everyone.
- **Taking an earlier time moves your booking.** Sam takes Friday 2:00 PM and his Saturday 11:00 AM booking, deposit and all, moves with him. Saturday then goes down the waitlist in turn.
- **The deposit keeps its own promise.** Cancel before the cut-off (24 hours for Andre) and it comes back in the same transaction. Check in at the chair and it comes back. Don't come and the barber gets it. The rule is printed on the chair page and enforced by the contract.
- **Paying is one approval at the chair.** "Check in and pay $40" sends the price to Andre and gives Sam his $10 back.
- **No fee and no cut.** The chair is Andre's own page and his own link; there's no marketplace in between.
- **A record both sides can see.** Each chair shows how many bookings were kept and how many Andre cancelled; Andre sees each client's record at his chair and can stop bookings from someone who keeps not showing up.

## How it works

1. **The barber opens a chair** with a name, a place, weekly hours in their time zone, the slot length, the price, the deposit and the cut-off. They can pause it or change the terms for new bookings later.
2. **A client books a free time** and the deposit moves into the contract. Each client can hold at most four times at one chair.
3. **Clients join the waitlist** for a range of days and times, and can ask to move a later booking of theirs.
4. **When a client cancels a future time, its turns begin.** The contract writes down who is waiting for that time, in the order they joined. Each gets 15 minutes, one after another; nobody else can book it during a turn. After the last turn it opens to everyone.
5. **At the chair**, from 15 minutes before the time to its end, the client checks in (and can pay the price in the same approval). The deposit comes back. After the time ends with no check-in, anyone can settle it and the deposit goes to the barber.
6. **If a check-in was fake**, the barber can mark "wasn't here" for two days. No money moves; it counts on that client's record at the chair, and the barber can stop their bookings.

Each chair has **two kinds of room in Chats**. The barber's room posts each booking, cancellation, check-in and no-show once, with numbered options where there's something to do (cancel a booking, settle a no-show, mark wasn't here). A client's room tells them their place in line, posts their turn with "1. Take it" and "2. Pass", reminds them 15 minutes before their time, and answers anything typed there with their bookings, what each would cost to cancel now, and the next free times to book.

## Why Polkadot

- **A contract on Paseo Asset Hub holds the rules and the deposits, in CASH** (`contracts/OpenChair.sol`, at `0xb877ffac0257557ebc48dd161a0364843ceb2cf0`). CASH is the dollar coin the Polkadot app shows; on Asset Hub it's the pUSD asset (id 50000413, 6 decimals), and the chair takes it through the asset's ERC20 address. The turns, the cut-off, the check-in window and every refund are code nobody can quietly change.
- **Proof of personhood.** A barber can make a chair people-only, so every booking comes from someone the Polkadot app has verified, and a block on a client covers the same person's other accounts. Booking apps can't stop a no-show regular from coming back under a new email.
- **The Polkadot app is the chair's home.** Signing through the app's signer, a worker that runs the barber's room and each client's room in Chats, reminders through the app's notifications, the person's username, Open Chair's storage in the app, and links that open a chair inside the app.

## For developers

- `src/domain`: the chair's rules mirrored from the contract (`chair.ts`: phases, turns and the waitlist order, property-tested with fast-check so that at most one person ever holds a freed time) and the weekly schedule in the chair's time zone (`schedule.ts`).
- `src/chain`: Paseo (`paseo.ts`), the Polkadot app (`host.ts`) and an in-memory chain for the demo and tests (`fake.ts`).
- `src/screens`: the landing, the chair page and the "open a chair" form.
- `src/worker`: the product chat. `bot.ts` runs the rooms; `logic.ts` decides what each room says and which numbered options it offers.
- `contracts`: `OpenChair.sol` with Foundry tests, a fuzz test and a smoke test that runs after deploy.
- Tests run in CI (`.github/workflows/quality.yml`): `npm test`, `tsc`, the build, Foundry, Playwright screenshots on phone and desktop in light and dark, and axe.

Design notes are in [DESIGN.md](DESIGN.md), the product pitch in [PRODUCT.md](PRODUCT.md) and the reviews in [REVIEW.md](REVIEW.md).

# Reserved

**Table bookings for any restaurant, with a chat for every guest.** A restaurant signs up and shares one link; guests pick a party, a day and a time and book in the Polkadot app; then each guest has a chat with the restaurant there, where the guest changes it, says they're running late or asks a question, the way they'd text the restaurant on WhatsApp.

Live on Paseo: [reserved-dec18.paseo.li](https://reserved-dec18.paseo.li) · in the Polkadot app: `reserved-dec18.paseo` · try the [sample restaurant](https://reserved-dec18.paseo.li/#demo)

| Booking a table on a phone | Tonight's plan for the restaurant |
|---|---|
| ![Cevichería Marisol's booking page on a phone: party of 4, Saturday, the 8:00 PM chip chosen, and a Book 8:00 PM for 4 button at the bottom](public/hero/book-phone.png) | ![Tonight's plan on a phone: one lane per table, bookings as bars, one guest running late with an amber stretch showing how long the table is held](public/hero/plan-phone.png) |

| On a desktop, the restaurant's whole evening |
|---|
| ![Tonight's plan on a desktop: one lane per table from 5 PM to midnight, seated parties in green, parties still to come in pink, and one guest running late with an amber stretch](public/hero/plan-desktop.png) |

All three are the [sample restaurant](https://reserved-dec18.paseo.li/#demo) on the live site. Inside the Polkadot app, each guest also has a chat with the restaurant in Chats, and the restaurant has one bookings chat with buttons on every booking.

## Why it's useful

Most small restaurants take bookings by WhatsApp, Instagram and phone, and write them in a paper book. Nothing answers the guest until the owner looks up from the stove, the chat and the book drift apart, and confirming tomorrow means messaging everyone by hand. Booking platforms fix that for a monthly fee plus a dollar or more for every guest, including guests who searched for the restaurant by name (sources in [PRODUCT.md](PRODUCT.md#complaint-mining)).

Marisol runs Cevichería Marisol, 40 seats in Miami, with one server. With Reserved:

- **Guests get an answer straight away, even at 11 pm.** Daniel writes "table for 4 Saturday at 8" in her chat, or picks it on her page, and is booked at a real table in under a minute.
- **One book for every booking.** Phone and walk-in bookings go in the same list, so a table can't be given twice, and each party gets the smallest table that fits.
- **Changes come to her, sorted.** "Make it 6", "running 15 min late" or "it's my mum's birthday" arrive in the booking's chat and show on tonight's plan, which holds a late guest's table for them.
- **No monthly fee and no fee per guest.** The book belongs to her, and no company can raise the price or keep her guest list.
- **Deposits only if she wants them.** Off by default; for big tables, the deposit comes back by itself when the party arrives or cancels in time.

## How it works

1. **A restaurant signs up** with its hours, its tables, how long a table is kept, how late guests can cancel for free and, if it likes, a deposit for big groups. It gets one booking link.
2. **A guest books** on that link or by writing in the restaurant's chat. Only times with a free table are offered, and the page picks the smallest table that fits.
3. **Each booking gets a chat.** The guest gets a reminder the day before ("Yes, we're coming" or "Cancel booking") and can change the time or party, say they're late, or send a message there, in English or Spanish.
4. **The restaurant runs the night from tonight's plan:** who's coming, who's late, who's seated. Phone bookings go in the same plan in a few taps, and messages arrive in the restaurant's own bookings chat.
5. **At the table,** the restaurant marks the party seated (and any deposit goes back) or a no-show.

## Why Polkadot

- **The book is a contract on Paseo Asset Hub** (`contracts/Reserved.sol`, at `0xbaa348319b3fcffd22d54c9695a7fe3c955469d6`), so it's free to use and belongs to no company. It refuses a double booking or six people at a table for four, whoever adds it, and holds any deposit in CASH under rules both sides read before booking.
- **The Polkadot app is where guests and restaurants talk.** Each booking's chat runs in the app's Chats on the guest's and the restaurant's own phones, with the app's sign-in, notifications for reminders, and links that open a restaurant inside the app.
- **Private by design.** Guests' names, phone numbers and messages are sealed so only the guest's and the restaurant's apps can open them; a restaurant that gets bots holding its tables can ask for verified people only (proof of personhood), two upcoming bookings each.

## For developers

- `src/domain`: booking rules mirrored from the contract (`booking.ts`), choosing the smallest free table (`tables.ts`, property-tested), reading "table for 4 sat 8pm" and its Spanish (`parse.ts`), opening hours (`schedule.ts`) and sealed messages (`seal.ts`).
- `src/chain`: Paseo (`paseo.ts`), the Polkadot app (`host.ts`) and an in-memory chain for the demo and tests (`fake.ts`).
- `src/worker`: the chat. `bot.ts` runs the rooms; `logic.ts` decides what each room says and which buttons it offers (sent as numbered lines too, for app builds that show only text).
- `src/screens`: the home page, a restaurant's page for guests and owners, tonight's plan, sign-up and your bookings.
- `contracts`: `Reserved.sol` with Foundry tests and a smoke test that runs after deploy.
- Tests run in CI (`.github/workflows/quality.yml`): `npm test`, `tsc`, the build, Foundry, Playwright screenshots on phone and desktop in light and dark, and axe.

Design notes are in [DESIGN.md](DESIGN.md), the product pitch in [PRODUCT.md](PRODUCT.md) and the reviews in [REVIEW.md](REVIEW.md).

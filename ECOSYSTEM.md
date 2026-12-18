# The daily sites as one ecosystem

Every daily site lives on Paseo, so each one can read the others' contracts and open the others' links. This file lists what each site offers. Add your site when you ship it (see RECIPE.md, section 5). Every site lists itself here, so others can build on it. **Ties between daily sites are optional**: build one when it makes the product better for the person. What every site must do is use the whole Polkadot stack deeply (RECIPE.md, "Stack depth").

**Reading another site's contract:** dry-run `ReviveApi.call(origin, contract, 0n, undefined, undefined, calldata, { at: "best" })` on Paseo Asset Hub with any origin (for example `5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY`), then decode with the ABI in `apps/<dir>/contracts/build/<Name>.json`. Reads cost nothing and need no account. Room Draw's `src/chain/arrivals.ts` is a worked example.

**Opening another site:** inside the Polkadot app, `navigateTo("https://<label>.paseo/<hash>")` from `@parity/product-sdk-host`; outside it, `https://<label>.paseo.li/<hash>`. The iOS host may drop the hash (Parity's own notes), so the target should still be useful without it.

**Shared statement topics:** list any topic your site publishes as `<slug>/v1/<purpose>/<id>`, what its payload is and whether it's encrypted.

| Date | Site | Contract on Paseo Asset Hub | Views other sites can read | Links other sites can open | Statement topics |
|---|---|---|---|---|---|
| 2026-12-06 | Settle Tab (`settle-tab-dec06`) | none | — | — | — |
| 2026-12-07 | Witness Mark (`witness-mark-dec07`) | none | — | `#c=<…>` | — |
| 2026-12-08 | Show of Hands (`show-of-hands-dec08`) | `0x56bf66c57746dfc9ceddb507b3b6a48d9ef2abaf` | `getPoll(id)`, `handOf(id, who)`, `recent(from, count)`, `pollCount()` | `#p=<id>` | — |
| 2026-12-09 | Habit Pact (`habit-pact-dec09`) | `0x48945de7331b18f7608b1243534fc958a6705978` | `getPact(id)`, `pactsOf(who, from, count)`, `pactCount()` | `#p=<id>` | — |
| 2026-12-10 | Square Off (`square-off-dec10`) | `0xe09f862fcdd19c73c835509264a1f9917b0b7240` | `getGame(id)`, `gamesOf(who, from, count)`, `gameCount()` | `#g=<id>` | — |
| 2026-12-11 | Who Has It (`who-has-it-dec11`) | `0xf945398cd326a5a3531db1aeb7d6060fac77f28a` | `getShelf(id, you)`, `getThings(id, from, count)`, `shelvesOf(who)`, `shelfCount()` | `#s=<id>` | — |
| 2026-12-12 | Arrivals (`arrivals-board-dec12`) | `0xd9e863f952a868c050b5750dac34999df4d9d0d6` | `getBoard(id, you)` (title, place, time zone, people listed and here), `getEntries(id, from, count)` (each person's arrival and departure), `boardsOf(who)`, `boardCount()` | `#b=<id>` | — |
| 2026-12-13 | Same Page (`same-page-dec13`) | `0xa799926680d5b466e6597a102d07722078dbe7e0` | `getClub(id)`, `getReaders(id)`, `getNotes(id, from, count)`, `clubsOf(who)`, `clubCount()` | `#c=<id>` | — |
| 2026-12-14 | Pass the Line (`pass-the-line-dec14`) | `0xe94041fcac36d82173c59cda352b0f84b2be7f09` | `getPoem(id)`, `getLines(id)`, `getWriters(id)`, `poemsOf(who)`, `poemCount()` | `#p=<id>` | — |
| 2026-12-15 | Room Draw (`room-draw-dec15`) | `0x66c0add260e281c47d0db2f4a3ff49cbcb669ff1` | `getDraw(id)` (phase, rooms, counts, deadlines, result fingerprint), `getMembers(id)`, `phaseOf(id)`, `isMember(id, who)`, `drawsOf(who)`, `nextId()`. Names, rooms and bids are encrypted with the invite key, so other sites see who took part and whether it settled, never who got which room or what they pay | `#d=<id>&k=<key>` (the invite; the key is a secret), `#demo` | `room-draw/v1/<id>`: presence pings, AES-GCM encrypted with the draw key, 45-second expiry, one per account per draw |
| 2026-12-16 | Sign Off (`sign-off-dec16`) | `0x1101560a5ffed74e196737453388319215114da9` | `getJob(id)` (phase, amount, kickoff, dates, rounds used, preview and files CIDs, file key once collected), `trailOf(id)`, `jobsOf(who)`, `statsOf(who)` (jobs paid and refunded, total paid: a freelancer's record), `nextId()`. The job's words and the client's name are sealed with the link key, so other sites see amounts, dates and outcomes, never what the work is or who it's for | `#j=<id>&k=<key>` (the job link; the key is a secret), `#demo`, `#new` | — |
| 2026-12-16 | Fair Shake (`fair-shake-dec16`) | `0x17a73b6b0eb2fd63acae90a821f12bcb8f29aa59` | `getGame(id)` (organiser, title, place, places, teams, fee, people-only, live week), `sessionsOf(gameId)`, `getSession(id)` (phase, deadlines, sealed block, seed, whether it came from the block hash), `getEntries(id)` (nickname, level, status in, waiting, left or forfeited, rank, misses before), `getOrder(id)`, `slotOf(id, who)`, `gamesOf(organiser)`, `credit(who)` | `#g=<game id>` (the game's current week), `#g=<game id>&w=<week id>`, `#demo` | `fair-shake/v1/rollcall/<week id>`: game-day signals (on my way, running late with minutes, can't make it), signed by the player's product account, short expiry, plain JSON |
| 2026-12-17 | Open Books (`open-books-dec17`) | `0x4ceac36f136faa35f1b346dfc8c15efdd2121651` (the test fund; one contract per fund) | `info()` (name, purpose, threshold, curator count, curator pay line, people-only, created block, noted referendum, approved, paid, held, top-ups, balance, request count), `lines()` (name, approved, paid, held), `curators()`, `getRequest(id)` and `requestsFrom(from, count)` (line, payee, amount, what for, link, state, signatures, needed, dates), `signerPersons(id)`. Another site can show what a fund has left on a line, or whether someone has been paid by one | `#f=<fund address>&r=<id>` (one request), `#fund` (the test fund), `#demo` | — |
| 2026-12-18 | Reserved (`reserved-dec18`) | `0xf4e8e9f18639884dd01b8350a9e090562e8d06d9` (every restaurant; restaurant 0 is the test kitchen) | `restaurantCount()`, `restaurant(id)` (owner, name, place, time zone, weekly hours, tables, rules: booking times, table time, cancel until, largest party, deposit, people-only, paused; sealing key), `booking(b)` (restaurant, guest, start, party, table, state, late minutes, coming, deposit), `bookingsBetween(id, from, span)`, `restaurantBookingsTail(id, n)`, `guestBookingsTail(who, n)`, `notes(b)` (sealed), `tallies(id)` (bookings, arrived, cancelled, no-shows), `personOf(who)`. Another site can show how full a restaurant is on a night, or open a booking for a dinner it plans | `#r=<id>` (a restaurant's booking page), `#join` (add a restaurant), `#mine` (your bookings), `#demo` | — |

## Ties between sites
| From | To | Level | What it does |
|---|---|---|---|
| Arrivals | Room Draw | 2 (read) | Room Draw starts a draw from an Arrivals board (title, place, number of people, the day before the first arrival as the deadline) and links back to the board |

## Ideas for future ties (optional)
Each idea names the view it would call, so a builder can start from it. Pick one, build it, and move it into "Ties between sites".

- **Level 3, Room Draw → a shared-costs site:** only people for whom `RoomDraw.isMember(id, who)` is true and whose draw has `phaseOf(id)` signed can join "the flat's" bills, and each person's share of the rent starts from their agreed room price.
- **Level 3, Arrivals → any group site:** "who is on this trip" comes from `Arrivals.getEntries(id, from, count)`; a poll, a pact or a shared list opens only to people listed there.
- **Level 3, Show of Hands → Habit Pact or Same Page:** a group that voted together (`handOf(id, who)`) becomes the members of a pact or a club without anyone re-inviting.
- **Level 4, a shared statement topic for "who is here now":** several sites publish to one encrypted presence topic per group, so arriving in one shows you as here in the others.
- **Level 3, Who Has It → a lending deposit site:** a deposit is released only when `getThings(id, …)` shows the item back with its owner.
- **Level 3, Fair Shake → any members-only site:** a club, pact or shared kitty opens to the people who actually played, read from `FairShake.getEntries(week)` where status is in, so "the Tuesday volleyball group" needs no separate invite list.

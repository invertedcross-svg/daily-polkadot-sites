# Open Chair: design

The look is **"the shop on a Friday"**: cream walls, navy ink from the appointment book, and the red of the pole outside the door. Red is kept for one thing only: a time that just opened up for you, with your 15 minutes running out. **Teal** means a deposit coming back to you; **amber** means a deposit that is at stake (inside the cut-off, or a slot that ended without a check-in). Headlines and the big times are set in **Young Serif**, a heavy, friendly old-style serif that reads like the gold lettering on a shop window; everything you read, every button and every time in a list is in **Familjen Grotesk** with tabular figures. Dark mode is the shop after closing: deep navy, cream type, the same red and teal. No earlier site uses either font, and none uses barber red on cream. The layout idea is new too: one day of a chair as a column of slots, with a single red card above it that counts down a turn.

## Research

Sources read on 18 Dec 2026, and what each one decided.

| # | Source | What it decided |
|---|---|---|
| 1 | Resy Notify, [how it works](https://blog.resy.com/2021/09/notify/) | A full time gets a "Notify" button instead of "Book now"; you say which times would do; an alert comes when one frees up and the first person to claim it gets it ("not a guarantee"). We keep the button-swap and the time range, and change the race: each person in line gets their own 15 minutes, so the alert is a promise, not a lottery. |
| 2 | Mindbody, phone app ([App Store](https://apps.apple.com/app/mindbody/id689501356)) and its reviews | "Book" then a second confirm step; the waitlist is a list you join per class. Reviews complain that it stopped texting when someone moves off the waitlist. The chat room posts the moment your turn starts, and the page shows the turn even if the post is missed. |
| 3 | Fresha, phone app ([App Store](https://apps.apple.com/us/app/fresha/id1297230801)) | Real-time availability as rows of times, instant confirmation, "cancel, reschedule and rebook" from the booking card. Our day is rows of times with the state in words on each row; a booking card carries its own Cancel and Check in. |
| 4 | Booksy and Square Appointments complaint threads (gathered in PRODUCT.md, "Complaint mining") | Barbers hate no-shows and the "can you take me earlier?" DMs; clients hate deposits that vanish with no rule they could read. Every deposit rule is printed on the chair page in one sentence each, with the contract linked. |
| 5 | Apple HIG, [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) and [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) | Every step that signs is a sheet with Cancel always visible and a main button that names the outcome ("Take Fri 22:00", "Check in and pay $40"). One main button per screen, 44px targets. |
| 6 | Material 3, [Bottom sheets](https://m3.material.io/components/bottom-sheets/guidelines) | On phones the sheet rises from the bottom with rounded top corners; from 700px it becomes a centred dialog of the same width. |
| 7 | WAI-ARIA APG, [Dialog (modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) and [Timer role](https://www.w3.org/TR/wai-aria-1.2/#timer) | Sheets are native `<dialog>`; the day strip is tabs; the countdown is text ("11:42") that a screen reader can read on demand, and the bar beside it is hidden from it. The polite live region speaks once when something you did lands, never every second. |
| 8 | `Shawntabrizi/polkadot-chat-agents` chat rules and `lovelaced/mandate`'s worker (both in `docs/research/prototypes.md`) | The room answers every typed message, offers at most four numbered options, never posts the same thing twice, links to the exact chair on the page, and asks twice before anything that costs a deposit (a late cancel, a barber cancel, "wasn't here"). |
| 9 | Visual: the barber pole ([Wikipedia](https://en.wikipedia.org/wiki/Barber%27s_pole)) and hand-painted shop-window lettering ([Wikipedia: Sign painting](https://en.wikipedia.org/wiki/Sign_painting)) | The pole's diagonal red, cream and navy stripes become the fill of the turn bar; the brand mark is a small pole. Big times and headlines in a warm display serif, like window gilding. |
| 10 | Visual: [Young Serif](https://fonts.google.com/specimen/Young+Serif) (Bastien Sozeau) and [Familjen Grotesk](https://fonts.google.com/specimen/Familjen+Grotesk) (Familjen STHLM) | Young Serif for headlines and big times only; Familjen Grotesk for everything else, tabular figures for times and money. |
| 11 | `docs/research/product-design.md` (rules 1.10, 2.x, the craft list) | The biggest thing on the screen is what you can do now: your turn, then your booking, then the day. Optimistic updates only with a visible pending state; motion on `transform` and `opacity`. |

## Phone references

| App | Link | What we take |
|---|---|---|
| Resy | [Notify, how it works](https://blog.resy.com/2021/09/notify/) | The full slot's button turns into "join the line", and the alert opens straight onto the claim. Our offer card opens the chair page on the freed time with one button, "Take Fri 22:00". |
| Mindbody | [App Store](https://apps.apple.com/app/mindbody/id689501356) | Booking as two steps with the price shown before you confirm; a per-day schedule list. Our "Book" sheet shows the deposit, the price, the cut-off and the check-in rule before the two approvals. |
| Fresha | [App Store](https://apps.apple.com/us/app/fresha/id1297230801) | A day as rows of times; your upcoming booking as a card with Cancel and Reschedule on it; pay after the visit. Our booking card has Check in and pay, Just check in, and Cancel, and the price is paid at the chair, not upfront. |

These pages were read on 18 Dec 2026. Their screenshots could not be saved from here: the App Store and Resy's image hosts refuse this computer's connection, so the notes above describe the screens from the pages themselves.

What we will not copy: Resy's first-come race (it rewards whoever stares at their phone), Mindbody's and Fresha's marketplace browsing (Open Chair is one chair's own page, shared by its barber), and any "no-show fee" taken by a platform: the deposit goes to the barber by a rule the client read before booking, or back to the client.

## Signature interaction

**Your turn on a time that just opened up.** When a client cancels a future booking, the contract snapshots who is waiting for that time, in the order they joined (at most eight). Each of them gets 15 minutes of their own, one after the other. Only the person whose turn it is can take it; after the last turn it opens to everyone.

On the chair page this is the red card at the top, above everything else:

- **Soon** (you're in line, your turn hasn't started): grey bar, eyebrow "You're 2nd in line", h2 "Fri 22:00 just opened up", "Your turn starts at 21:31". No button.
- **On** (your turn): red card, eyebrow "It's your turn", the bar filled with moving pole stripes and shrinking from right to left as the 15 minutes pass, "11:42 left" in tabular figures, and one button: "Take Fri 22:00". If you asked to move an existing later booking, the words say so: "Take it and your Sat 11:00 booking moves here, deposit and all."
- **Taking**: the sheet's steps ("Step 1 of 2: approve the deposit…", "Step 2 of 2: approve the booking…"); a move needs only one step.
- **Taken**: the card goes, your booking card appears in Your bookings, and the slot row shows it as yours.
- **Missed**: when the bar reaches the end, the card goes and the slot row moves on to the next person's turn; the chat room says "Your 15 minutes for Fri 22:00 are over" and, if you were last and it's still free, offers to book it.
- **Someone else took it** before your turn: the card goes; the slot row reads "Booked".
- **Reduced motion**: the stripes stop; the countdown text still changes every second (it is information, not decoration).

In the chat room the same moment is a post: "Fri 22:00 just opened at Andre's chair. It's yours until 21:45 (15 minutes)." with the deposit it holds (or the booking it moves) and two numbered options, "1. Take it" and "2. Pass". A notification fires when the turn starts. Before that, the room says "You're 2nd in line for Fri 22:00: your 15 minutes start at 21:45."

Every slot row that is mid-offer shows a small bar, whose turn it is ("Waitlist's turn (1 of 3)", or "Your turn" in bold) and the time left, so nobody else wonders why they can't book it.

## Layouts

**Phone, 390px wide (the Polkadot app's frame).** One column:

1. Top bar: pole mark, "Open Chair", and on the landing a small "Book the test chair".
2. The offer card (only when you're in line).
3. Chair head: name in Young Serif, place, hours in the chair's time zone, the record line ("312 bookings · 296 kept · 4 cancelled by the barber"), deposit and price.
4. Anything owed to you, with "Take it out".
5. Barber only: the tally (Still coming / Came in / Waiting for a time), "Copy the booking link", Pause.
6. Your bookings, each a card with its phase in words.
7. The day strip (seven days, a red dot for an offer, a teal dot for your booking), then that day's slots as rows.
8. The waitlist: join for a day and a time range, optionally "move my booking".
9. The rules, one sentence each, with the contract linked.

**Desktop, 1280px wide.** Two columns: the chair head, your bookings and the rules sit in a sticky column on the right (360px); the offer card, the day strip, the slots and the waitlist fill the left. The landing is a two-column hero with the phone picture on the right.

The landing at both sizes leads with "A chair that books itself, and keeps its word", three short reasons, and two buttons: "Book the test chair" and "See Andre's chair" (the demo).

## Components and states

| Component | States |
|---|---|
| Button (primary navy, red "take", default, ghost, danger) | rest, hover (fine pointers only), pressed, focus-visible (3px ring), disabled with the reason in words, loading ("Booking…") |
| Offer card | soon, on, taking, taken, missed, someone else took it; a move or a new booking |
| Slot row | free (Book), past, closed by the barber, yours, offered to the waitlist (with the small bar), taken; barber's view adds the client's name, state, record line and actions |
| Booking card | free cancel (deposit back), late (cancelling costs the deposit), check-in open ("Check in and pay $40", "Just check in"), ended (waiting for the barber to settle), checked in, cancelled, moved earlier, no-show |
| Day strip | today, selected, has an offer for you, has your booking, closed |
| Waitlist | not waiting (Join), waiting (with the range and "Leave"), full, blocked |
| Barber panel | tally, bookings to settle, paused, link copied |
| Open form | each field valid or with its error under it, validation summary, outside the app (submit disabled with a note), sending, opened (goes to the new chair) |
| Sheets (book, take, cancel, check in, join, barber cancel, wasn't here, block, pause, withdraw) | review, approve in the app, step 1 of 2 / 2 of 2, sending, done, rejected, failed with the reason in words, not signed in (with Try again) |
| Demo bar | the five stages as links, the stage's sentence, "Viewing as Sam" or "Viewing as Andre" |
| Pages | loading, broken link ("That chair link is missing part of its address"), chair not found, Paseo unreachable (Try again), outside the app (read only) |

Toasts enter from below in 260ms and leave faster; sheets rise from the bottom on phones.

## Contract

`OpenChair.sol` on Paseo Asset Hub (pallet-revive), one contract for every chair. No owner, no admin, no upgrade. Deposits and prices are CASH (pUSD, asset 50000413) through its ERC20 precompile.

| Function | Who can call | What it changes |
|---|---|---|
| `openChair` | anyone, for their own account | a new chair: name, place, time zone, weekly hours, slot length, deposit, price, cut-off, people-only |
| `setTerms` | the chair's barber | hours, deposit, price, cut-off, people-only, paused; new bookings only, a booking keeps the terms it was made with |
| `book` | anyone not blocked, under 4 live bookings at the chair, a verified person if the chair asks | takes the deposit and books a free future slot; refused while a freed slot's turns are running (`OffersOpen`) |
| `take` | the waiter whose 15 minutes it is | books the freed slot; a move keeps its deposit and frees the later slot in turn |
| `cancel` | the client, before the slot starts | before the cut-off the deposit comes back; after it, it goes to the barber; the slot passes down the waitlist |
| `barberCancel` | the barber, until the slot ends | the deposit goes back in full; the slot stays closed; counted on the chair's record |
| `checkIn` | the client, from 15 minutes before the slot to its end | the deposit comes back; paying the price is a separate CASH transfer the page sends with it |
| `settleNoShow` | anyone, after the slot ends with no check-in | the deposit goes to the barber |
| `wasntHere` | the barber, within 2 days of a checked-in slot | marks the check-in as disputed; counted and shown; no money moves |
| `setBlocked` | the barber | stops a client (and anyone the personhood precompile says is the same person) from booking or waiting |
| `joinWaitlist` / `leaveWaitlist` | anyone not blocked (24 waiting at most) | waits for a time range, optionally to move a later booking earlier |
| `withdraw` | anyone owed CASH | pays out what a failed transfer left owed |

Views: `chairCount`, `chair`, `booking`, `slots`, `chairBookingsTail`, `clientBookingsTail`, `waitlist`, `offer`, `personOf`, `owed`. Events for every change.

How the attacks are stopped:
- **Taking someone else's turn:** `take` checks the caller is the waiter whose 15-minute window covers now (`NotYourTurn`); `book` is refused while any turn on that slot is running (`OffersOpen`).
- **Holding every slot:** 4 live bookings per client per chair (`TooMany`), each with a real deposit; a move keeps the count.
- **A barber keeping deposits unfairly:** deposits only go to the barber after the cut-off (by the rule the client saw) or after a slot ends with no check-in. A barber cancel always refunds and is counted on the chair's public record.
- **A client checking in from home:** the barber can mark "wasn't here" for two days; it is shown on that client's record at the chair and the barber can block them.
- **A blocked client with a new account:** with people-only on, the block also covers the personhood alias (`IsBlocked`).
- **Acting twice or out of order:** each write checks the booking's state and time (`NotBooked`, `TooEarly`, `TooLate`, `NotCheckedIn`).
- **A CASH transfer that fails:** payouts that fail are kept in `owed` for `withdraw`; deposits in must arrive in full (`NoCash`).
- **Reentrancy:** state changes before transfers; a failed withdraw reverts (`TransferFailed`).

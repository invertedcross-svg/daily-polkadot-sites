# Reserved: design

The look is **"linen and wine"**: the booking book by the till of a small restaurant. A warm limestone page like a tablecloth, charcoal ink, and one **wine red** for whatever you act on (Book, a booking on tonight's plan). **Olive** means a table that's seated or money that came back; **amber** means a guest who said they're running late, and how long their table is held. Headlines are set in **DM Serif Display**, a menu serif; everything you read, every time and every party size is in **DM Sans** with tabular figures. Dark mode is the dining room after nine: deep brown-black, cream ink, the same wine, olive and amber. It differs from every earlier site in fonts (no earlier site pairs DM Serif Display with DM Sans), primary colour (wine on linen) and layout idea (a timeline of tables, one lane per table, rather than a single bar, list or clock).

The words are plain and short, the way a restaurant would say them to a regular: "Book 8:00 PM for 4", "Running late?", "Held until 8:30 PM". No crypto words on the guest's side; the restaurant's side says "approve in the app" only where something is actually signed.

## Research

Sources read on 18 Dec 2026, and what each one decided.

| # | Source | What it decided |
|---|---|---|
| 1 | WhatsApp Business, phone app ([App Store](https://apps.apple.com/us/app/id1386412985)) | Restaurants already take bookings as a chat. The chat is the product for the guest: one room per restaurant, the guest writes in their own words, replies are short lines with numbered options. Our bot's room copies that shape, and the home page shows a real exchange before anything else. |
| 2 | OpenTable for Restaurants ([App Store](https://apps.apple.com/us/app/guestcenter/id766049754)) | The host stand view is a floor or timeline of tables for the night, with each booking a block coloured by its state (booked, seated, late). Our "tonight's plan" is that timeline: one lane per table, a bar per booking, a now line. |
| 3 | OpenTable, diner app ([App Store](https://apps.apple.com/us/app/opentable/id296581815)) | Booking is party, day, time as chips, then one button that names the result. Our booking form is party chips, a day row, time chips with the full ones greyed out, then "Book 8:00 PM for 4". |
| 4 | Eat App Manager reviews ([App Store](https://apps.apple.com/us/app/id1481318419)) | "my app let's me double book a table": the plan must make a double booking impossible, not just visible. The contract refuses an overlapping booking at a table and the page picks the best free table itself. |
| 5 | Trustpilot reviews of OpenTable and SevenRooms (in [PRODUCT.md](PRODUCT.md#complaint-mining)) | Guests "can't update my reservation" and have "no way to contact them". Every booking card has Change, Running late, Message and Cancel, and the chat accepts the same in words. |
| 6 | Apple HIG, [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) and [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) | Each signed step is a sheet with Cancel always visible and one main button that names the outcome ("Cancel 8:00 PM for 4"). 44px targets everywhere. |
| 7 | WAI-ARIA APG, [Dialog (modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) and [Radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) | Sheets are native `<dialog>`; owner screens are tabs with arrow keys; party, day and time are radio groups. Each bar on the plan is a button whose label is a whole sentence ("8:00 PM, Daniel Ruiz, 4 people, table 7, booked, running 15 minutes late"), and the same bookings are listed in plain text under the timeline. |
| 8 | `Shawntabrizi/polkadot-chat-agents` chat rules and `lovelaced/mandate`'s worker (both in `docs/research/prototypes.md`) | The room answers every typed message, offers at most four numbered options, never posts the same thing twice, and links back to the restaurant's page. A cancel that keeps a deposit asks again before it goes. |
| 9 | Visual: restaurant booking books and menus ([Reservation book, Wikipedia](https://en.wikipedia.org/wiki/Table_reservation)) | Lined columns by time, the table number in a narrow left column, names in a handwritten-feel serif. Our lanes put the table number and seats on the left and the booking bars across the evening. |
| 10 | Visual: [DM Serif Display](https://fonts.google.com/specimen/DM+Serif+Display) and [DM Sans](https://fonts.google.com/specimen/DM+Sans) | DM Serif Display for headlines and the restaurant's name, DM Sans for everything else, tabular figures for times and counts. |
| 11 | `docs/research/product-design.md` (rules 1.10, 2.x, the craft list) | The largest thing on the owner's screen is tonight's plan; optimistic updates only with a visible pending state; motion on `transform` and `opacity`, exits faster than entrances. |

## Phone references

| App | Link | What we take |
|---|---|---|
| WhatsApp Business | [App Store](https://apps.apple.com/us/app/id1386412985) | A booking is a conversation: a guest writes "table for 4 sat 8pm" and gets a short reply. Quick replies as numbered lines. The restaurant's room lists one line per new booking. |
| OpenTable for Restaurants | [App Store](https://apps.apple.com/us/app/guestcenter/id766049754) | The night as a timeline of tables with bookings as coloured blocks and a now line; tapping a block opens what you can do with that booking (seated, no-show, message). |
| OpenTable (diner) | [App Store](https://apps.apple.com/us/app/opentable/id296581815) | Party, day and time as chips; times with no table left are greyed out; one button that names the result; "Upcoming" bookings with modify and cancel. |

What we will not copy: OpenTable's search and discovery (a guest arrives from the restaurant's own link), its points and ads, and its per-guest fee; WhatsApp's open-ended threads with no booking state (here every message belongs to one booking).

## Signature interaction

**Tonight's plan.** The owner's main screen. One lane per table (table number and seats on the left), the evening's hours across the top, and each booking as a bar from its start to when the table is due back. A thin wine line marks now, with the time on it. Above it, one sentence counts the night: "11 bookings · 38 guests · 7 seated · 1 running late". Under it, the same bookings as a plain list in time order.

States of a bar:
- **Booked:** wine outline on a wine wash, the party size and a ✉ if there's a message.
- **Confirmed:** the guest answered "we're coming" in the chat; the list shows a "Confirmed" tag.
- **Running late:** the guest said "late 15". An amber stretch at the front of the bar shows how much longer the table is held, and the bar reads "4 · late 15"; the list says "Late 15 min, held to 8:30 PM".
- **Not seated yet:** past the start and the grace time with nobody marked; the list says "Not seated yet" and a warning above the plan names who is due.
- **Seated:** olive outline on an olive wash.
- **Cancelled, no-show:** off the plan, still in the list as closed.
- **Phone booking:** added by the restaurant; no chat icon, the first name the restaurant typed.
- **Tapped:** a sheet with the booking in words and Seated, No-show, Message and Cancel booking.
- **Reduced motion:** the now line jumps instead of sliding; sheets appear without rising.
- **Loading / stale:** "Opening the restaurant…" while the first read runs; if a later refresh fails, the plan keeps the last read and says "Couldn't reach Paseo just now, so this may be out of date", with Try again.

The phone bookings tab fits entries into the same book as she types: as Marisol puts in "8:30 PM, 4, Mrs Álvarez", the row says "Goes to table 7 (4 seats)", or why it doesn't fit, before she saves them all in one approval ("Save 2 bookings").

## Layouts

**Phone (360 to 500px), one column, designed at 390 by 844 first.**
- *Guest on a restaurant's page:* the restaurant's name and place, the booking form (party chips, a day row, time chips, name, phone, a request), and a sticky "Book 8:00 PM for 4" bar in thumb reach. Below, your bookings here as cards, and "What the chat sent you", the messages the room posts for a booking.
- *Owner on their restaurant:* tabs Bookings / Add phone bookings / Share and rules. Bookings is the day picker, the count, the plan scrolling sideways inside its own box (the lane labels stay put), and the list.
- *Home:* the sentence "Bookings, with a chat for every table", a short paragraph, the two buttons, the chat mock, four short reasons, how it works for guests and for restaurants, and the restaurants already on Reserved.
- *Add your restaurant:* one form, top to bottom: name, place, time zone, hours per day, booking times every 15 or 30 minutes, tables as steppers with a little picture of the room, how long a table is kept, cancel until, largest party, and a deposit only if you tick it.

**Desktop (960px and up), adapted from the phone:** a centred page up to 1120px with room at the top for paseo.li's floating bar. On a restaurant's page the booking form and your bookings sit side by side; the owner's plan takes the full width so the whole evening fits without scrolling. The home page puts the chat mock beside the words. Text lines stay between 45 and 75 characters.

Why: a guest books on a phone, one-handed, so the main button is at the bottom. The owner reads the plan on the phone by the till or a tablet at the stand, so the plan is the first thing on their screen and scrolls only sideways.

## Components and states

| Component | States |
|---|---|
| Button (primary, default, ghost, danger) | rest, hover (fine pointers only), pressed, focus-visible (3px blue ring), disabled (with the reason in words beside it), busy (the sheet says what is happening: "Waiting for your approval in the Polkadot app…", "Sending to Paseo…") |
| Chips (party, day, time) | rest, chosen, full (a time with no table left is greyed and read as "full"), none free that day ("No table for 4 left this day. Try another day, or fewer people."), no more times today, no open days in the next two weeks |
| Booking form | filling, a deposit line when the party reaches the restaurant's deposit size, outside the app (read only, with how to open it in the app), approve in the app, sending, booked, refused with the reason in words |
| Booking card | booked, confirmed, running late (held until), seated, cancelled, late cancel (deposit kept), no-show, deposit to take back; actions Running late, Change, Message, Cancel, Get deposit back |
| Plan bar | booked, confirmed, late with the held stretch, not seated yet, seated; with a message |
| Plan list row | time, name, party, table, and a tag: Confirmed, Late N min, Not seated yet, Seated |
| Booking sheet (owner) | the booking in words, notes from the guest, Seated, No-show, Message, Cancel booking, each with its sending state |
| Phone booking rows | empty, filling, placed (shows the table it will get), doesn't fit (the reason), saving N, saved |
| Share card | the link with Copy, messages off ("Turn on messages"), messages on, paused |
| Rules sheet | hours, times, table time, cancel until, largest party, deposit; saved |
| Join form | each field with its limits, outside the app (disabled with why), approve, opening, opened (goes to the new restaurant) |
| Demo bar | Guest, Booked, Tonight, Phone bookings, as links |
| Pages | loading ("Opening the restaurant…"), broken link ("This link is missing part of its number"), restaurant not found, paused ("Online bookings are paused right now. Bookings already made still stand."), Paseo unreachable (Try again) |

Toasts enter from below in 260ms and leave faster; sheets rise from the bottom on phones and are centred dialogs from 700px.

## Contract

`Reserved.sol` on Paseo Asset Hub (pallet-revive), one contract for every restaurant, at `0xf4e8e9f18639884dd01b8350a9e090562e8d06d9`. No owner of the contract, no admin, no fee, no upgrade. Each restaurant belongs to the account that opened it.

| Function | Who can call | What it changes |
|---|---|---|
| `openRestaurant` | anyone | a new restaurant: name, place, time zone, weekly hours, tables, rules (booking times every 15 or 30 minutes, table time 30 to 300 minutes, cancel until up to 48 hours, largest party 1 to 20, an optional deposit per guest up to $100 from a party size), and the key guests seal details to |
| `setRules`, `setDetails`, `addTables` | the restaurant's owner | rules, name, place, hours and key, more tables (40 at most) |
| `book` | anyone (a verified person, if the restaurant asks for that) | books a table at a time the restaurant is open, no earlier than now and within its rules; refuses a table that's taken at that time (`TableTaken`) or too small (`TableFull`); takes the deposit if one applies; stores the sealed name and request |
| `addBookings` | the owner | saves several phone or walk-in bookings at once, with the same checks |
| `change` | the guest | a new time, party or table, with the same checks |
| `late`, `coming`, `note` | the guest (and the owner for `note`) | running late by 5 to 45 minutes, confirms they're coming, a sealed message |
| `cancel` | the guest | closes it; the deposit comes back before the cancel time and stays with the restaurant after |
| `restaurantCancel`, `arrived`, `noShow` | the owner | closes it; arrived and restaurant cancel give the deposit back, no-show keeps it |
| `claim` | the guest, a day after the time if the restaurant marked nothing | gives the deposit back |
| `setBlocked` | the owner | blocks a guest from booking again there, by their personhood alias when they have one |
| `withdraw` | anyone owed money | sends what the contract owes them |

Views list restaurants, a restaurant's bookings for a range of time, one booking, a guest's bookings and notes. Events for every change.

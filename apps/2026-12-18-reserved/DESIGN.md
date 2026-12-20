# Reserved: design

Rebuilt on 19 Dec 2026 to the design standard ([docs/design-standard.md](../../docs/design-standard.md)) as its worked example. The first version, "linen and wine" (18 Dec), is kept in git history; [the audit](../../docs/design-audit-2026-12-19.md) says why it fell short: a restaurant product with no restaurant in it, the shared template first screen, and nothing that moved.

The words stay plain and short, the way a restaurant would say them to a regular: "Book 8:00 PM for 4", "Running late?", "Held until 8:30 PM". No crypto words on the guest's side; the restaurant's side says "approve in the app" only where something is actually signed.

## Design brief

- **Audience and moment.** A guest on their sofa on Thursday night, phone in one hand, deciding where to eat on Saturday; and the person running a small restaurant, at the till at 8 PM with a full room. The guest has thirty seconds of attention; the owner has five.
- **The job of the first screen.** Home: make a restaurant owner feel "this is for a place like mine" before reading a word, and give them one thing to tap. A restaurant's page: make a guest hungry and confident, then put the booking within reach of the thumb.
- **Three brand words.** *Hospitable*, not cosy-twee: warm light and real food, no clip art. *Assured*, not corporate: a tall condensed face set large, and ink, no blue SaaS gradients. *Quiet*, not empty: generous space, one accent, the photograph does the talking.
- **Anti-goals.** Not the template every earlier daily site used (eyebrow, serif headline, paragraph, two pills, a screenshot in a phone frame, four bordered cards). Not "one accent on cream". Not OpenTable's dense red discovery app. Not a crypto product.
- **Success test.** It sits beside Resy's and Tock's restaurant pages, and a restaurant's own Squarespace site, without looking like the cheaper option.

## References

Visual references beyond the phone apps (section "Phone references"), chosen on 19 Dec 2026 for what each is known for. No screenshots were saved for this rebuild; the next daily site keeps them in its working folder, as the standard asks.

| # | Reference | What we take |
|---|---|---|
| 1 | [Resy](https://resy.com/) restaurant pages | Photography first and full-bleed; the venue's name set large over its own picture; booking sits under it as a compact panel. Our cover and the booking card raised over it. |
| 2 | [Tock](https://www.exploretock.com/) | Calm, editorial restraint around a time picker. Since round 6 our times are not tiles: they are written out hour by hour, like the book's columns. |
| 3 | [Airbnb](https://www.airbnb.com/) listing page | The booking card that overlaps the cover and follows you; one primary action in ink. Our raised card and sticky Book bar. |
| 4 | [Linear](https://linear.app/) home page | Entrance choreography: content assembles in a fast stagger, nothing waits on it; scroll reveals that never get in the way. Our hero sequence and reveals. |
| 5 | [Apple iPhone product pages](https://www.apple.com/iphone/) | One idea per section, huge type against photography, alternating dark and light bands. Our night band for the restaurant's side. |
| 6 | [Kinfolk](https://www.kinfolk.com/) magazine | Editorial serif headlines, hairline rules, generous margins. Our promises list. (We first took its italic turns of phrase too; they went on 19 Dec as a stock habit.) |
| 7 | [Noma](https://noma.dk/) and [Septime](https://www.septime-charonne.fr/) restaurant sites | How the best restaurants present themselves: food photographed in low warm light on dark ground, almost no interface. Our photo direction. |
| 8 | [League Gothic](https://fonts.google.com/specimen/League+Gothic) and [Inter Tight](https://fonts.google.com/specimen/Inter+Tight) specimens (Cormorant until 19 Dec) | A tall condensed gothic, like the painted signs on Calle Ocho and a chalked specials board, for the book's own voice; a narrow, neutral sans that keeps times and party sizes compact. |
| 9 | Restaurant reservation cards and wax seals | A reservation as an object you are handed: a card with the time set large and a round seal that says it's held. Our booking card and its seal. |

What they agree on: the photograph is the brand, the interface is ink on paper, and the booking is a small, calm object placed over the picture.

## Art direction

**Concept: "The book".** (Rewritten on 19 Dec after design review round 5 called "Before service" a mood rather than an idea.) A restaurant's real artefact is its book: the one sheet by the till that holds the whole night, every table a row, every party a mark across the evening. Reserved is that book, open to guests on one side and run by the restaurant on the other, so the product draws the book large and everything else follows from it: the guest keeps a stub of it (the ticket and its seal), the owner works in it (the lane plan), the chat is the margin where plans change.

- **Composition idea.** The home page opens on the book itself (the night poster); every other page opens on a full-bleed photograph, with the name or the promise set over it in League Gothic; the working surface (the booking card, the plan) rises over the photograph's lower edge on a raised bone panel. Below, the page alternates open editorial sections with one night band. The ownable move: *the card over the picture*, on the home page (the product shot rising over the terrace) and on every restaurant (the booking card rising over the food).
- **The bold move:** the night's book drawn as a poster. On the home page, Saturday at Marisol fills the whole width on the night ground, under a headline set across the full width at poster size. On a phone the sheet stands upright: the twelve tables are columns, the evening runs down the page from 5 to 11 PM, the parties are spines with their names set vertically, and scrolling down is the night passing. From 900px the tables lie as rows and the evening runs across. Seated parties are solid paper, parties to come are outlined, the late party is amber, and a lime rule moves to 8:10 PM. It comes from the subject: a restaurant's real artefact is the book, the one sheet that holds the whole night, and the lane plan is the one picture no other booking product has. The same plan, at working size, is the owner's screen.
- **Type.** League Gothic for the book's voice: headlines, names in the lanes, times, the ticket. It is the tall condensed letter of Little Havana's storefronts and of a chalked specials board, and its narrow figures fit a night of times in a row. Inter Tight for everything you read and tap, with tabular figures for times and money. Headlines are plain statements, set large; no italic, no labels over headings, no decorative numbering (design-standard.md 2.5). The earlier Cormorant-and-lime look went on 19 Dec: round 5 named it the stock "luxury restaurant" kit.
- **Colour story.** Night ground and warm paper; one accent, lime, the citrus in the ceviche and the neon on Calle Ocho, used for the now line, the held seal, what you pick and the big promise. Status colours stay muted: sage seated, amber running late, chilli for trouble. The dark moments are planned: the photographs, the night poster, the ticket, and the restaurant's whole side.
- **Imagery direction.** Night and low warm light only; empty tables and plated food; no faces, no logos, no signage; shallow depth of field. Graded dark at the bottom by a scrim so white type always reads.
- **Motion personality.** Unhurried, assured, warm: things settle rather than bounce. Long ease-out curves (`cubic-bezier(0.16, 1, 0.3, 1)`), a slow photo settle, one spring reserved for the seal landing.
- **Texture and detail.** Hairline rules instead of borders, soft long shadows for raised panels, a dashed perforation on the reservation card, the brand mark's candle flame in lime.

## Design system

Tokens are in `src/tokens.css` (the shared names from RECIPE.md section 3, plus ramps and the night band) and the art direction layer at the end of `src/style.css`.

- **Colour:** ramps `--bone-50..300`, `--esp-500..950`, `--lime-200..700`; semantic `--bg`, `--surface`, `--surface-2`, `--fg`, `--fg-2`, `--fg-muted`, `--line`, `--line-control` (3:1 for a field's only edge), `--accent` (ink in light, bone in dark), `--accent-text` (lime for text, 4.5:1), status pairs with `-text` and `-wash`, `--night` and `--on-night` for the photographic bands, and `--focus` in lime.
- **Type scale:** 1.333 ratio, fluid: 13, 15, 16 to 17 (body), 23 to 31, 35 to 54, 46 to 102px. The display size is 2.85 times body on a phone and 6 times on desktop. Display tracking −0.03 to −0.04em, line-height 0.9 to 1.02; body 1.5 to 1.6; labels in sentence case at normal tracking; no small capitals anywhere but the seal.
- **Space:** a 4px scale up to 128px; section padding 96 to 168px on open sections; gutters 20 to 40px; content to 1240px.
- **Radii:** 6, 12, 20 to 28px for raised panels, and pills only for chips and buttons.
- **Elevation:** three shadows: a hairline, a raised panel (the booking card, a reservation), and a lifted object (product shots, sheets).
- **Motion tokens:** `--dur-1` 120ms to `--dur-5` 1400ms; `--ease-out`, `--ease-in-out`, `--ease-in` and `--ease-spring` (a `linear()` spring); `--stagger` 70ms.

## Key screens

The four screens the rest of the product follows, and the reason for each against the references. The live review and the design review judge them.

1. **Home, first screen (phone and desktop).** The book itself, on the night ground: one plain statement, "One book runs the whole night.", one sentence of 10 words, "Every booking from the Polkadot app lands in your book.", and one light button, then a line naming the evening ("Saturday at Cevichería Marisol, 8:10 PM."): 26 words in all and Saturday at Marisol drawn under it as the night's sheet. On a phone the sheet stands upright and its first rows show on the first screen; on desktop the headline spans seven columns with the sentence and button beside it, and the sheet runs off the right edge like a page larger than the screen. The parties draw in on load and the lime rule moves to 8:10 PM. *Why, against Resy and Apple:* round 7 of the design review called a dark restaurant photo with a giant headline the stock hospitality hero and asked for the book to be the first screen, because it is the one picture no other booking product has.
2. **A restaurant's page (phone).** The restaurant's photograph (a tall crop on phones) with its name over it; the booking card rises 48px over the photo's foot; party as a table drawn from above that gains a chair with each tap, beside the numbers 1 to 8 written out; days written as weekday and date; the evening as a lane where the chosen time's stay draws in as the dashed lime mark the owner sees for a new booking, with the times written out hour by hour under it like the book's columns; a lime underline slides to each choice; fields are ruled lines, not boxes; the Book bar sticks to the thumb and its label rolls as the choice changes. *Why, against Airbnb and Tock:* in 1.1 the sample banner and three lines of rules sat between the name and the form; now the sample bar is a slim night strip above the photo and the rules sit under the form as "House rules", so the card meets the photograph.
3. **The signature moment.** After booking, the reservation card lands: it rises and settles, and a round lime seal ("Held for you · Reserved") stamps down and draws its ring and check.
4. **Tonight's plan (owner).** The restaurant's own side is the room after nine in both themes: the kitchen pass under its heat lamps behind a night bar with the name and "8:10 PM · 11 bookings · 38 guests · 7 seated · 1 running late" in lime, then the lanes first (on phones too), each bar wiping in from the left once the view has scrolled to now, and the lime now line sweeping from the evening's start to 8:10 PM before its pill appears. Guest names are sticky inside their bars, so a bar running under the table column keeps its name in view. A guest running late is solid amber, as on the home poster, and the list under the lanes says how long the table is held. Seated parties are solid paper and parties to come are outlined, the same marks as the poster. In the list under it, tags sit on one line beside the name ("Late 15 · held 8:15 PM"). The day is a ‹ › stepper.
5. **The reservation.** A dark ticket in both themes, with the time set large in League Gothic and the lime seal. One filled action (Change); Message and Cancel are words. Once booked the ticket owns the screen and "Book another table" is a link under it. The chat preview speaks like the home page's transcript: the room's messages in Inter Tight behind a lime rule, arriving 120ms apart, its buttons as chips.
6. **Phone bookings (owner).** The plan's own picture: each booking typed in appears in the lanes as a dashed lime bar on the table it would get, springing in, before it is saved. Entries are numbered hairline rows (time, people, name, phone), and "Add another booking" is a text action with a +.
7. **The middle of the home page.** No two sections share a structure: the night poster (the bold move) as the first screen, with one promise under it; the guest's side on paper, the real booking card beside the stub the guest keeps; the chat as one column on the book's bone paper; then the terrace at night for restaurants, with the room's tables drawing in from above beside one statement. In dark mode the three grounds differ (night, a step lighter, a step lighter again) so each stays a moment. No eyebrows, no italic turns, no tilted shots, no numbered promises.
8. **Adding a restaurant (owner).** The kitchen pass at night as the header ("Take bookings from tonight."), then four chapters on the night ground: 1 Your room, 2 Your hours, 3 Your tables, 4 House rules, numbered plainly in a muted tone, each with a large lime numeral (here the order is real), hairline fields and a rule between chapters, and a lime rail under the top bar that fills as the page scrolls. Hours are seven day pills and one shared range, with "Different hours on some days" for the exceptions; the time zone is read from the phone. Tables are drawn from above (round twos and fours, long sixes and eights, a lime dot per chair), and a table just added springs in. The button is always ink; a problem is said under the chapter it belongs to. *Why:* round 2 failed the old form as a template screen (seven checkbox rows and stacked white cards).

## Motion

| Motion | Trigger | What moves | Duration and curve | Reduced motion |
|---|---|---|---|---|
| Hero assembly | Home loads | Headline lines, sentence and button rise 26px and fade in, 60ms apart from 120ms; the product card rises 40px last, from 460ms; all settled by 900ms | 520ms each, card 440ms, `--ease-out` | Shown at once |
| Photo settle | A cover or hero photo finishes loading | Scales from 1.12 to 1.02 while it fades in over its blurred placeholder | 2.2s (hero), 1.8s (cover), `--ease-out` | Fade only, 120ms |
| Scroll reveals | A section reaches the viewport | Rises 24px and fades in, items 70ms apart, once | 760ms, `--ease-out` | Shown at once |
| Page entrance | A new route | The page rises 14px and fades in | 560ms, `--ease-out` | Fade |
| Selection glide | Party, day or time chosen | The lime underline slides and resizes from the old choice to the new | 340ms, `--ease-out` | Jumps |
| Your stay | A time is chosen | The dashed lime stay draws in on the evening lane the first time, then slides to each new time | 520ms draw, 380ms slide, `--ease-out` | Shown at once |
| A chair | The party grows | The new chair at the drawn table springs from 0.2 to full size | 420ms, `--ease-spring` | Shown at once |
| Night poster | The poster scrolls into view | Each party is drawn in along the evening (down on a phone, across on desktop), 22ms apart; the lime rule moves from 5 PM to 8:10 PM | 520ms bars, 680ms rule from 220ms, all done by 900ms | Shown at once |
| Press pop | The chip just pressed | Scales 0.94 to 1.03 to 1 | 300ms | None |
| Book label roll | The Book label changes ("Book 8:15 PM for 4") | New words roll up from below | 280ms, `--ease-out` | Swaps |
| Reservation lands | A booking is made | Card rises 48px from 96%; the seal stamps from 1.9x and −24°, its ring and check draw | 760ms; seal 560ms spring from 480ms; draw 760ms from 700ms | Shown at once |
| Plan bars | Tonight's plan opens | Each bar is revealed left to right (clip-path), 22ms apart, from 140ms | 480ms, `--ease-out`, done by about 900ms | Shown at once |
| Now sweep | Tonight's plan opens | The now line sweeps from the evening's start to now, then its time pill rises | 640ms `--ease-in-out` from 160ms; pill 500ms from 620ms | Shown at once |
| Chat bubbles | The chat preview opens | Each message rises 26px and fades in, 120ms apart | 420ms, `--ease-out` | Shown at once |
| Table added | + on the sign-up's tables | The new table and its chairs spring from 0.2 to full size | 520ms, `--ease-spring` | Shown at once |
| Progress rail | Scrolling the sign-up | A lime line under the top bar fills with the page | Scroll-driven | Static |
| Sheets | A review sheet opens | Rises 48px and fades; backdrop fades and blurs | 320ms, `--ease-out` | Fade |
| Buttons | Press | Scale to 0.97 | 120ms | None |

The guest's screen re-renders on every tap, so motion that must survive a re-render (the glide, the label roll, the pop) is run after each render by `src/ui/motion.ts` from remembered positions. The entrance runs for 1.8s from the first render; a render inside that window keeps the entrance and passes `--elapsed`, which every entrance delay subtracts, so a re-render (a clock tick, data arriving) carries the animation on instead of cutting it.

## Imagery

Five photographs from Pexels, all night-time, low-key and warm, empty of people, listed with their photographers and licence in `photos.json` and `public/photos/CREDITS.md`, fetched and encoded by the "Fetch photos" workflow (AVIF and WebP at 640, 1024 and 1600px, a blurred placeholder and the dominant colour).

| Photo | Where | Why |
|---|---|---|
| `terrace-night` (Hernán Santarelli) | Home hero | Tables laid and waiting on a terrace at night: the moment before service, the concept itself |
| `table-candle` (leonardomartin pagano) | The broken-link page; the soft cover behind any restaurant on Paseo without photos | A laid table by candlelight; blurred and dimmed when it stands in for a restaurant, so it reads as a ground for the name, never as that restaurant's room |
| `marisol-ceviche` and `marisol-ceviche-tall` (Nano Erdozain) | The sample restaurant's cover, wide and tall | One shoot of one dish, lit against black on a worn table, so it sits in the same night as the terrace and the candle (round 2 of the design review failed the earlier bright, high-key bowl). The black above the glass holds the name on phones; on desktop a left-hand shade puts the name on dark ground |
| `kitchen-pass` (Vladyslav Dukhin) | The owner's side: behind the night bar on the plan and phone bookings, and the sign-up's header | The pass after dark under copper heat lamps, tickets pinned up: the room after nine seen from the kitchen, so the restaurant's side is a picture and not just black |

One grade covers every frame: a warm soft-light cast and a fine grain over each photo, and the flash-lit ceviche is warmed further, so five photographers' frames read as one night. The product shot of the ticket on the home page is taken scrolled to the ticket, so the dish appears once there, not twice.

All are licensed under the Pexels License: free use and changes, no attribution required (we credit anyway, in the footer). No faces, logos or signs, so nobody appears to endorse Reserved. A restaurant on Paseo can't upload its own photo yet; storing one on Bulletin with its pointer in the contract is the next step.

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

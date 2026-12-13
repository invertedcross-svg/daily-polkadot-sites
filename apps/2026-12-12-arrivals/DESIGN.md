# Arrivals: design brief

## Who and what
- **Who:** a group travelling to the same place from different cities: wedding guests, friends on a weekend away, a team offsite, a family reunion.
- **Moment:** the week before, when someone asks in the group chat "when does everyone land?", and on the day, standing in arrivals wondering who else is on the way.
- **One job:** show everyone's arrival and departure times in the place's own clock, and point out who lands or leaves together so they can share a ride.
- **Tone:** calm, clear, on time.

## Screens and their one job
- **Home:** start a board, reopen your boards, or try the sample board.
- **Board:** see arrivals or departures in time order on a split-flap board, see who can share a ride, and post or change your own times.
- **Sample board:** the same screen with a Gozo long weekend and eight people, fully playable in any browser, nothing sent.
- **Loading / not found / browser-only:** a skeleton board while Paseo answers, or a plain sentence when a link points nowhere or the page is outside the Polkadot app.
- **Review sheet:** what a signature will do before the Polkadot app asks for it.

## Layouts
- **Phone (360 to 500px):** one column. Board: back link, the yellow sign (trip name, place, local clock), the summary, then Copy invite link and Post my times side by side, all in the first screen. Then the Arrivals / Departures tabs and the board, each person a two-line strip: big flap time, name and status on line one, travel details and place (with lift and car tags) under it. Then Share a ride, then Your times. Room at the bottom for the host's bar.
- **Between sizes (720 to 1039px):** the board gets its full table columns; Share a ride and Your times sit side by side under it.
- **Desktop (1040px and up):** the sign across the top; under it the board on the left (Time, Name, Travel, At, Status columns, like a real departures screen) and a 360px rail on the right with Share a ride above Your times. The rail is not sticky because the form is taller than most windows. Home: a full-width yellow-banded intro with the title on the left and a mini board on the right, then three panels across: Start a board, Your boards with the sample, How it works. Page capped at 1240px and centred, 72px top clearance for the host bar.

## Key flows
1. **First run outside the app:** page loads fully; the chip says it's a browser; Start explains a board needs the Polkadot app; "Open the sample board" gives a full board to try.
2. **Start a board (in the app, signed in):** trip name, optional place, the place's time zone (defaults to the device's zone) → dry run → review sheet → approve → "Sending to Paseo…" → "Included in a block…" → the new board opens empty with "No times yet" flaps and Post my times.
3. **Post my times:** name, then Arriving (date, time in the place's zone, mode, details, place with suggestions from the board) and Leaving, then "I'd like a lift" / "I'll have a car to share" → inline checks (date without time, leaving before arriving) → review sheet listing exactly what goes on the board → approve → the board flips the new row in.
4. **Change times:** the form opens filled with your entry; posting again replaces it, and the row shows "Changed 2h ago" for two days so the group notices (a gate-change on a real board).
5. **Take me off:** removes your entry from the board; you can post again later.
6. **Share a ride:** whenever two or more people arrive at (or leave from) the same place within an hour of the first of them, the rail shows a yellow ride card: the place, the time span, who, and who has a car or wants a lift.
7. **Errors:** every write is dry-run first and a revert becomes a sentence ("Your departure is before your arrival. Check the dates."). A refused permission or rejected signature says nothing was sent; a failed transaction says what didn't happen and that it can be tried again.

## Research findings used
| Finding | Source | Decision |
|---|---|---|
| Flighty copies airport boards ("one line per flight… 50 years of figuring out what's important") and counts down so nobody recalculates. | https://developer.apple.com/news/?id=970ncww4 | One row per traveller with fixed columns; relative time ("in 2h 10m") under the status. |
| TripIt's best part is that people view a shared trip without an account; complaints are clutter and a dated look. | https://www.going.com/guides/tripit-review | No sign-up to view; the share link is enough. Keep the entry form short. |
| Wanderlog: everyone sees the same plan live; complaints about long onboarding. | https://www.whistleout.com/CellPhones/Guides/wanderlog-group-trip-planning-app | The board is the landing screen after a link; the sample opens with one tap. |
| HIG segmented controls: closely related views, equal-width segments, nouns. | https://developer.apple.com/design/human-interface-guidelines/segmented-controls | Arrivals / Departures as two equal tabs with counts. |
| HIG pickers: keep pickers inline, consider coarser minute steps. | https://developer.apple.com/design/human-interface-guidelines/pickers | Native date and time inputs inline, `step="300"`. |
| HIG sheets: one scoped task, always a Cancel. | https://developer.apple.com/design/human-interface-guidelines/sheets | The review sheet has Cancel beside the action, and is the only modal. |
| Ledger: an intent line starting with "Review", then labelled rows in a fixed order, wording that never claims more than happened. | https://developers.ledger.com/docs/device-app/integration/design-guidelines/transactions | "Review your times · Paseo Asset Hub", rows Board, From, Contract, Name, Arriving, Leaving, Rides, PAS sent, Fees. Success says "Posted", not "everyone notified". |
| Solari's split-flap boards: sharp white glyphs on charcoal flaps, loved for the motion as rows update. | https://executivetraveller.com/solari-board | Times drawn as flap cells with a hairline split; a short staggered flip only on rows that changed; off under reduced motion. |
| Schiphol wayfinding: yellow for arrivals and departures, one standard, legible at a glance. | https://wimcrouwelinstituut.nl/nl/research/designing-for-everyone | Yellow only for travel-critical parts: the sign, the active tab, ride cards, lift tags, the primary action. |
| Kinneir and Calvert: mixed case reads better; caps only for short codes. | https://designmuseum.org/designers/jock-kinneir-and-margaret-calvert | Names and places in mixed case; codes (FLT, TRN, SEA), status words and column heads in caps. |
| B612 was drawn for cockpit displays, with generous spacing for legibility. | https://github.com/polarsys/b612 | B612 Mono for the flaps, times and codes; B612 for everything else. |
| WAI-ARIA tabs pattern: tablist/tab/tabpanel, arrow keys, roving tabindex. | https://www.w3.org/WAI/ARIA/apg/patterns/tabs/ | Arrivals / Departures follow it with automatic activation. A real `<table>` with caption and `aria-sort` on Time. |
| Live regions: one small polite region, announce only what changed. | https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions | One `role="status"` line announces the newest change ("Priya arrives today at 15:40"). |
| Time-zone UX: people think in cities, not offsets; show local time with an abbreviation. | https://smart-interface-design-patterns.com/articles/time-zone-selection-ux/ | The board has one IANA zone, picked by city; every time shows in it with the abbreviation, and the form adds "That's 09:40 GMT where you are now". |

## Visual identity: "Concourse"
- **Type:** B612 (UI and body, 400 and 700) and B612 Mono (flaps, times, codes, column heads). Five sizes: 52 display, 40 page heads, 20 headings and flaps, 16 body, 14 and 12 small labels.
- **Palette (light):** floor #e8e6e0, panel #fbfaf7, ink #121417, muted #4d525a, sign yellow #ffcc00 with #121417 on it, board #17191d, flap #26292f, flap ink #f3efe4, flap dim #a3a8b1, board green #74d69f, panel green #1d6b45, red #b3261e.
- **Palette (dark):** floor #0f1012, panel #1a1c20, ink #ecebe6, muted #a6aab2, board #0a0b0d, flap #1c1e23, panel green #74d69f, red #ff8a80. Yellow and the board stay the same: signs don't change at night.
- **Contrast (computed, WCAG 2 formula):** ink on panel 17.7:1 (dark 14.3:1); muted on panel 7.5:1 (dark 7.3:1), on the floor 6.3:1; ink on yellow 12.2:1; flap ink on flap 12.7:1; flap dim on board 7.4:1 and on a flap 6.1:1; board green on board 9.9:1; yellow on board 11.6:1; panel green on panel 6.2:1 (dark 9.6:1); red on panel 6.3:1 (dark 7.5:1); strong borders on panel 4.6:1 in both themes.
- **Layout idea:** an airport display wall: a yellow sign above a charcoal departures screen, with service panels beside it.
- **Icons:** one inline SVG set drawn for the app on a 24px grid, 1.8 stroke: landing and take-off planes, a pictogram per mode (plane, train, bus, car, boat, other), pin, car, raised hand for a lift.
- **Motion:** flaps flip in (360ms, staggered 45ms per character) on rows that change; "Due soon" dot blinks like a board lamp; the review sheet rises; all off under reduced motion.
- **Shape and depth:** 4px radius for controls, 8px for panels; one soft drop shadow for panels; the board itself is flat.

## Contract
`contracts/Arrivals.sol`, deployed by the public dev account; no owner, no admin, no PAS held.
- **startBoard(title, place, tz):** anyone. Creates a board. Checks: title 1 to 48 bytes, place up to 40, time zone 1 to 40. Nothing else can change a board afterwards.
- **setTimes(board, name, arrive, leave, flags):** anyone, for their own entry only (keyed by `msg.sender`). Name 1 to 24 bytes; each leg's mode 0 to 5, details and place up to 40; at least one time; leaving not before arriving; flags 0 to 3. First post adds the account to the board's list (at most 80 people per board, so views stay bounded) and to their own boards list.
- **clearTimes(board):** the caller's own entry only; `NotOnBoard` if they have none. They can post again later.
- **Views:** `getBoard(board, you)` returns everything the header needs plus the chain clock and your name; `getEntries(board, from, count)` pages of up to 40; `boardsOf(who)` the newest 20 boards an account posted on, with counts.
- **Zero, one, many:** an empty board shows "No times yet"; one person shows a single row and no ride cards; 80 people fill a board and the 81st gets "This board is full". Loops in views are bounded by 80 and 40; writes have no loops.
- **Errors to words:** every custom error maps to a sentence in `ERROR_WORDS` (src/board.ts), shown under the button that would have sent it, before anything is signed.
- **Tested:** compiled with zero warnings; deployed in block 4360574 at `0xd9e8…d0d6`; the workflow started board 1 as Alice, posted Alice's times with structured legs, and read them back exactly.

## Critique log

### Live review of 1.0.0 (13 Dec, inside paseo.li, 1280px and 500px)
- **Home, 1280px:** the yellow sign band, headline and the mini board read as one airport sign; three panels sit under it without a stretched look. The time-zone select showed "UTC · UTC · UTC" in a UTC browser. Fixed: plain zones now read "UTC (no daylight saving)".
- **Home, 500px:** one column, headline and mini board in the first screen, start form right after. No sideways scroll. Fine.
- **Sample board, 1280px:** board plus 360px rail, both full height of their content; flaps flip only on changed rows. Two defects: the status cell kept "ARRIVED" and the "Has a car" tag on one line, so the tag rode into the status word; and the rail's "Review the change" button stuck out past the card's right edge. Fixed: the status word is its own line and tags wrap under it; the action row wraps. The details and place inputs in the 360px rail cut "KM 107 from Pa…", so in the rail they now stack one per line.
- **Sample board, 500px:** rows become two-line strips (time, name, status; then travel and place with tags). Rides cards and the form fit cleanly; mode buttons stay 44px tall.
- **Departures tab:** a day more than a day away showed its date twice ("WED 16 DEC WED 16 DEC"). Fixed: the second date only shows beside Today, Tomorrow or Yesterday. The live announcement for such a day now says "on Wed 16 Dec" instead of a lowercased date.
- **Posting on the sample board:** it worked, the row flipped and the ride card updated, but the screen-reader announcement said "You changed their times". Fixed to "Your times are updated on the sample board".
- **Fonts:** B612 draws Maltese letters (ħ, Ċ) correctly at 3x zoom.
- **Dark theme:** the cloud browser can't switch colour scheme, so dark was checked by computed contrast only.

### Live review of 1.0.1 (after pressing the host's Reload)
- Time-zone select reads "UTC (no daylight saving)".
- 1280px: status tags sit under the status word on every row; the rail's buttons stay inside the card; details and place stack one per line in the rail and show in full.
- Departures: day headers read "WED 16 DEC" once.
- Nothing left that I'd point out in someone else's work at either width. Dark theme still unchecked on screen.

### Section 5 self-review
- Setup: own folder, dotNS name `arrivals-board-dec12.paseo` (13 characters before the digits), site.json and config match, icon drawn for the look, logic in src/board.ts with no DOM, strict TypeScript.
- Polkadot app: SignerManager with the host provider and payment permission asked only right before the first signature; product account; chain client with Asset Hub only; planck maths in bigint; page loads fully outside the app with one calm line; status chip shows looking, connected with balance, browser-only or error.
- Transaction UX: review sheet with intent line, from account, contract in plain words, what changes and the fee; "Approve in the Polkadot app", "Sending to Paseo…", "Included in a block…"; success names the board and the block; failures say nothing was sent and how to retry. Checked in code; a real signature is untested.
- UX states: first-run home with three steps and a sample board; loading and missing-board states; inline validation as you type; errors in plain words; flaps flip on success; "Take me off" goes through the review sheet.
- Copy: sentence case, no jargon outside the review sheet, no exclamation marks.
- Layout: phone and desktop plans in Layouts and both match the live page; `minmax(0, 1fr)` tracks; 72px top padding under the host bar; no sideways scroll at 500px; touch targets at least 44px.
- Accessibility: landmarks, headings in order, a real table with caption and row headers, tabs on the APG pattern, labels on every field, dialog for the sheet, aria-live announcements, focus ring visible.
- Performance: fonts bundled, no third-party requests, dist about 1.9 MB, first paint doesn't wait on the chain.
- Contract (4b): no owner, every rule enforced on chain with named errors, events on each change, paged views, bounded loops, compiled with zero errors, deployed and checked with a write and a read back.

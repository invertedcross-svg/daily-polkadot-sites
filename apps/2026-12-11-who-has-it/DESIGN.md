# Who Has It: design brief

## Who and what
- **Who:** neighbours on a street or in a building, a group of friends, a shared house. People who already lend each other ladders, drills, tents and raclette sets, and lose track of them.
- **Moment:** someone needs the drill and wonders who had it last; someone hands over their ladder at the door; someone finds a tent in the cupboard and can't remember whose it is.
- **One job:** show, for every shared thing, whose it is and who has it right now, until it's back.
- **Tone:** neighbourly, orderly, unfussy.

## Screens and their one job
- **Home:** start a shelf, reopen your shelves, or look around a sample shelf.
- **Shelf:** see every thing on the shelf with who has it, check things out and in, and add your own.
- **Sample shelf:** the same screen with seven things and five neighbours, fully playable in any browser, nothing sent.
- **Loading / not found / browser-only:** a skeleton while Paseo answers, or a plain sentence when a link points nowhere or the page is outside the Polkadot app.
- **Review sheet:** what a signature will do before the Polkadot app asks for it.

## Layouts
- **Phone (360 to 500px):** one column. Home: title and pitch, the Start form, Your shelves, the sample link, then the illustration and the three steps (the form is in the first screen after the pitch). Shelf: back link, name, summary, invite and add buttons side by side; then "Who has what" (the answer to the app's question, three or four lines); then filters and the cards one per row; then the add form. Each card's own button (Check it out, I gave it back, It's back) is the main action and sits at the card's foot, within thumb reach. Room at the bottom for the host's bar.
- **Between sizes (720 to 959px):** home puts the intro full width, then the start form beside Your shelves and the sample; the shelf shows cards two across, with Who has what and the add form side by side below.
- **Desktop (960px and up):** home is a 7:5 split: the big title, the stacked index-card illustration and the three steps across on the left; start form, your shelves and sample on the right. The shelf is cards (two across, 280px minimum) on the left and a 340px rail on the right with Who has what and the add form; the rail is sticky only when the window is at least 820px tall. Header title on the left, invite and add buttons on the right of it. Page capped at 1200px and centred, 88px top clearance for the host bar.

## Key flows
1. **First run outside the app:** page loads fully; the chip says it's a browser; Start explains a shelf needs the Polkadot app; "Open the sample" gives a full shelf to try.
2. **Start a shelf (in the app, signed in):** shelf name and your name → dry run → review sheet → approve → "Sending to Paseo…" → "Included in a block…" → the new shelf opens empty with "Add the first thing" and Copy invite link.
3. **Add a thing:** name, optional note (letters left counted), your name the first time on this shelf → review → approve → the card drops onto the shelf.
4. **Check out:** Check it out on a card → the card opens a "How long will you keep it?" panel (3 days, 1 week, 2 weeks, 1 month, each with its due date) and your name if the shelf doesn't know you → Review → sheet ("Records that you have Ana's ladder, due back Thu 18 Dec") → approve → the card is re-stamped "With you · due 18 Dec" with a stamp thunk.
5. **Check in:** the borrower sees "I gave it back", the owner sees "It's back"; either ends the loan. The card goes back to "On the shelf" and keeps "back from Ben on 11 Dec".
6. **Late:** past the due date the card turns to a red "Late · with Ben" stamp, the ledger leads with it in red with a clock, and the shelf summary counts it.
7. **Remove:** an owner can take a thing off the shelf when it's back; the review sheet says it can't be undone.
8. **Errors:** every write is dry-run first and a revert becomes a sentence (for example "Someone has just checked it out."), which also reloads the shelf. A refused permission or rejected signature says nothing was sent; a failed transaction says what didn't happen and that it can be tried again.

## Research findings used
| Finding | Source | Decision |
|---|---|---|
| Lending works best when the uncertainty and discomfort of borrowing are taken away; condition problems and unreported damage hurt trust; people need to browse what's available before they join in. | [Library of Things study, CHI 2023 (Queen's University)](https://labs.cs.queensu.ca/istudio/wp-content/uploads/sites/12/2023/02/Library_of_Things_CHI23.pdf) | Every card shows the owner, a note for condition and what comes with it, and its full loan record (times lent, last back from whom). Anyone with the link can browse the whole shelf before doing anything. |
| Peer lending failed when finding and arranging took more than a few minutes, and when people offered things nobody wanted. | [Shareable, Leihbar post-mortem](https://www.shareable.net/?p=38973) | No marketplace and no messaging: a shelf is a small, known group, a check-out is two taps plus a signature, and arranging the handover stays between neighbours. |
| Libraries of Things keep it to three plain steps (browse and reserve, collect, return) in a friendly voice. | [Library of Things, How it works](https://www.libraryofthings.co.uk/how-it-works) | Three steps on the home page; copy uses everyday verbs: check it out, I gave it back, it's back. |
| Paper circulation used a date-due slip with stamped due dates and a book card where a returned loan's name and date were struck through. | [Smithsonian Libraries, the intricacies of a paper-based library system](https://www.smithsonianmag.com/blogs/smithsonian-libraries-and-archives/2022/04/06/the-intricacies-of-a-paper-based-library-system/); [Click Americana, vintage checkout cards](https://clickamericana.com/media/books-media/remember-vintage-library-checkout-cards-due-date-slips) | Each thing is an index card; the hero shows past borrowers struck through and the current one stamped "Due 18 Dec". |
| Return dates were stamped in mixed coloured inks, often a little off-centre. | [Adam Smyth, Library stamps](https://adamsmyth.substack.com/p/library-stamps) | Status is a rubber stamp: double rule, slight tilt, in violet (out), green (on the shelf) or red (late), always with words, never colour alone. |
| Lists should keep row text succinct, and selection should give clear feedback. | [Apple HIG, Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables.md) | "Who has what" is a three-part row (thing, who, due); tapping it scrolls to and outlines the card. Filters show counts. |
| Review starts with "Review" plus the intent, keeps fields in a fixed order and always offers Cancel. | [Ledger, Signing transactions](https://developers.ledger.com/docs/device-app/integration/design-guidelines/transactions) | Every write gets a sheet: "Review check-out · Paseo Asset Hub", then Shelf, From, Contract, Does, PAS sent, Fees, and a note on what can't be undone. |
| Zilla Slab is a contemporary slab with humanist quirks that works from display to text, made for typography-led publishing. | [Mozilla Open Design, Zilla Slab](https://blog.mozilla.org/opendesign/zilla-slab-common-language-shared-font) | Zilla Slab 700 for titles, card names and stamps (the slab gives the typewritten-card feel without a typewriter face); Libre Franklin for text and tabular dates. |
| A set of buttons where one is chosen behaves as a radio group: one tab stop, arrow keys move. | [WAI-ARIA APG, Radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) | Filters are a `radiogroup` with roving tabindex and arrow keys; loan-length chips are toggle buttons with `aria-pressed`. |

## Visual identity: "Circulation Desk"
- **Idea:** a library's circulation desk: cream index cards with blue rules and a red header line, laid on a steel-grey desk, each stamped with where the thing is.
- **Type:** Zilla Slab (500, 700) for display, titles, card names and stamps; Libre Franklin (400, 500, 600) for text, labels and dates, tabular figures. Scale: 14, 16, 20, 22, 30 to 44 (shelf title), 36 to 60 (display).
- **Light palette:** desk `#e5e8ed`, card `#fffdf6`, manila `#f4eedd`, ink `#1d2230`, muted `#4f5666`, blue rule `#c4d5ea` (decoration), red header line `#cc3d3d`, line `#c9ced8`, strong line `#737c8f`, violet (primary, stamp ink) `#5b3ea8`, green `#1f6a46`, late red `#b2262e`, focus `#1f5fd0`.
- **Dark palette:** desk `#13151b`, card `#1c1f27`, manila `#23252c`, ink `#ebe7dc`, muted `#a7adbb`, rule `#2a3549`, header line `#e06a64`, line `#353a47`, strong line `#7f889b`, violet `#b7a1f7` with `#1a1033` text, green `#79d6a6`, late `#ff8e88`, focus `#8db4ff`.
- **Contrast (computed, worst of desk, card and manila):** light: ink 12.9, muted 6.0, violet 6.3, green 5.3, late 5.3, focus 4.7, strong line 3.4, header line 4.0, white on violet 7.8. Dark: ink 12.4, muted 6.8, violet 6.9, green 8.7, late 6.9, focus 7.4, strong line 4.3, text on violet 8.1.
- **Layout idea:** a card catalogue: a grid of index cards with a ledger at the side, like the circulation desk's loan file.
- **Shape and depth:** 4px radius for cards and controls, 6px for panels; one soft drop shadow for everything that sits on the desk.
- **Icons:** inline SVG line icons at 1.9 stroke drawn for this app (check out, check in, shelf, card, clock, link). Brand mark: an index card with a stamp.
- **Motion:** a new or changed card settles in (320ms) and its stamp lands with a small thunk (380ms); sheets and panels arrive (240ms); the ledger outlines the card it points to. All off under reduced motion.
- **No Unbounded anywhere.**

## Contract
`contracts/WhoHasIt.sol`, deployed at the address in `contracts/deployments.json`.
- **Who can call what:** anyone can `startShelf`, `addThing` to any shelf, and `checkOut` any thing that isn't theirs, isn't removed and isn't out. Only the holder or the owner can `checkIn`. Only the owner can `removeThing`, and only when it's back. Anyone can `setName` on a shelf. No owner, no admin, no pause, no upgrade, no withdrawal; the contract holds no PAS.
- **What each changes:** `startShelf` appends a shelf. `addThing` appends a thing (at most 200 per shelf). `checkOut` sets holder, since, due (1 to 60 days) and counts the loan. `checkIn` moves the holder to last holder and stamps the return time. `removeThing` flags it removed (kept for the record). Names are per shelf and per account; the first action on a shelf needs one.
- **Zero, one, many:** writes touch one shelf and one thing, never a loop. `getThings` pages at most 50; `shelvesOf` reads at most 20 shelves of at most 200 things each (about 0.57 M gas in a dry run, measured).
- **Trust model:** a check-out is recorded by the borrower and either side can end it, which suits a group that already lends by hand; the owner can always correct a record by checking a thing in. The loan record is kept on the card.
- **Errors to words:** `NoSuchShelf`, `NoSuchThing`, `NameEmpty`, `NameTooLong`, `NoteTooLong`, `YourNameNeeded`, `YourNameTooLong`, `ShelfFull`, `ThingRemoved`, `AlreadyOut`, `YourOwnThing`, `BadDays`, `NotOut`, `NotYourLoan`, `NotYourThing`, `StillOut`, each with a sentence in `src/shelf.ts`, shown instead of the review sheet when a dry run reverts.
- **Tested locally:** `tools/test-contract.mjs` runs the bytecode in an EVM (Cancun): input limits, names, own thing, double check-out, stranger check-in, owner and borrower check-in, last holder, overdue counts in `shelvesOf`, removal rules, a full 200-thing shelf, paging, and 25 shelves for one account (all pass).
- **Deployed and tested:** contracts workflow run 48739813218 deployed it, sent `startShelf("Test shelf", "Alice")` as Alice in block 4272118 and read it back with `getShelf(1)` ("Test shelf", "Alice", 0 things). So the first real shelf is #2.

## Critique log
Live review of 1.0.0 inside paseo.li at 1280 and 500 wide, signed out, on the home page and the sample shelf (check out, ledger, filters, add form).

- The shelf summary said "1 late" twice, once in the text and once in the red tag. The text now leaves the late count to the tag.
- The Check it out button used an external-link arrow, which read as "this leaves the page". Check out and check in now use an arrow out of and into a tray.
- The "Yours" filter also counted things you had borrowed, so it went from 2 to 3 when you checked out the drill while the card still said "Ben's". It is now labelled "Yours or with you".
- Kept: on phones the "Who has what" ledger sits above the cards, because it answers the app's own question first; cards keep uneven heights so they read as a pile of index cards.

Fixed in 1.0.1.

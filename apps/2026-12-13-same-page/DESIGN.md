# Same Page: design brief

**Pitch:** Read a book with friends without spoilers: everyone keeps a bookmark, and notes past yours stay folded until you get there.
**Core actions:** move my bookmark; leave a note on a chapter I've finished.
**Category:** learning and social (yesterday was travel).
**Contract:** yes. A shared club needs state every reader sees (bookmarks and notes), and the spoiler rule is one code should enforce: you can only write about a chapter you've reached.

## Who and what
- **Person:** someone in a small book club (2 to 15 friends) reading one book over a few weeks.
- **Moment:** on the sofa after a reading session, phone in hand, wanting to say something about the chapter without ruining it for the slow readers.
- **One job:** keep everyone on the same page: who is where, what's safe to talk about, and what people thought.
- **Tone:** bookish, unhurried, warm.

## Screens and their one job
- **Start page:** explain the idea in three steps, start a club, try the sample, and list Your clubs.
- **Club page:** see the book, where everyone is, the notes you can safely read, and move your own bookmark.
- **Your bookmark card:** set the number of chapters you've finished and save it.
- **Leave a note card:** write a short note on a chapter up to your bookmark.
- **Review sheet:** confirm a signed action before the Polkadot app asks.
- **Loading / missing:** say what's happening, or why a link doesn't open and what to do.

## Key flows
1. **First run:** start page shows the pitch, three steps and an open-book drawing with ribbons. "Try a sample club" opens *The Great Gatsby* with five readers and nine notes, three of them folded past "your" bookmark.
2. **Start a club:** title, optional author, chapters (1 to 150), optional finish-by date (hint shows the pace that sets), your name. Inline validation in plain words. Review sheet, approve in the app, the site finds the new club in Your clubs and opens it. If it can't find it, it says so and the club is at the top of Your clubs.
3. **Join from an invite link:** opens the club, the bookmark card asks for a name, the button reads "Join and save my place".
4. **Move the bookmark:** minus / number / plus control (typing allowed, arrow and Page keys), pace line updates live, button reads "Save: chapter 7". Review sheet shows the old and new place. After saving, notes up to the new place open.
5. **Leave a note:** the chapter list only offers chapters up to your bookmark; live count of characters left; review sheet quotes the note.
6. **Peek:** a folded chapter is a button. Pressing it asks once ("They may spoil what happens"), then opens it with a "Fold again" link.
7. **Remove a note:** "Remove" on your own note opens a review sheet; the note disappears for everyone, and the sheet says Paseo's history keeps it.
8. **Errors:** every contract error maps to plain words (club.ts ERROR_WORDS). The dry run catches them before anyone signs. A refused permission or rejected transaction says "Nothing was sent. You can try again."
9. **Outside the Polkadot app:** the start page and sample work fully; the status chip and the cards say saving needs the Polkadot app; a club link explains it opens in the Polkadot app.

## Layouts
- **Phone (360 to 500px):** one column. Order: back link, book (small cloth cover beside title), Your bookmark card (the main action, in the first screen), Where everyone is (ribbons), Margin notes, Leave a note. The note form sits after the notes because you read before you write.
- **Between (720 to 959px):** book across the top, then the bookmark and note cards side by side, then the ribbons and notes full width.
- **Desktop (960px and up):** a book page with a margin: main column (book, ribbons, notes laid out with the chapter label in its own left column and notes as marginalia beside it, capped at 720px for line length) and a 360px rail holding the bookmark and note cards, sticky when the window is at least 820px tall. Start page: pitch and drawing at 7/12, the start form and Your clubs at 5/12.

## Research findings used
| Finding | Source | Decision |
|---|---|---|
| Fable's chapter rooms are its stand-out feature; a reviewer found the UI slick but confusing with no tutorial, and big clubs barely comment. | https://bookriot.com/fable-book-club-app-review/ | Notes are one short line per chapter, no threads; the fold rule is explained in one sentence on the page. |
| Fable is known for spoiler-free chapter rooms; some readers avoid commentary spaces entirely. | https://authornews.penguinrandomhouse.com/a-deep-dive-on-new-reader-platforms-fable-and-storygraph/ | The chapter is the unit for notes, and a per-book "Hide all notes" switch lets quiet readers use only the bookmark. |
| Bookclubs.com users praise the next deadline at the top and ask for comments hidden until clicked. | https://justuseapp.com/en/app/1485140274/bookclubs-organize-connect/reviews | Finish-by date and days left sit in the book header; folded notes open only with a deliberate press. |
| Kindle Popular Highlights annoy many readers because they intrude on the reading itself. | https://blog.the-ebook-reader.com/2022/01/10/do-you-like-popular-highlights-in-kindle-ebooks/ | Notes live on the club page only, never pushed at you; hiding is remembered per book on this device. |
| HIG steppers: the value must be visible, and pair with a field for big jumps. | https://developer.apple.com/design/human-interface-guidelines/steppers | The bookmark shows "5 of 9" between minus and plus, and the number can be typed. |
| HIG text fields: keep a visible label, size to the expected text, validate at the right moment. | https://developer.apple.com/design/human-interface-guidelines/text-fields | Note textarea keeps its label ("Your note on chapter 5"), shows characters left live, and blocks posting when over. |
| Material progress: determinate indicators when the amount is known; linear for wide areas. | https://developer.android.com/develop/ui/compose/components/progress | Each reader is a determinate ribbon on one shared chapter track. |
| Ledger transaction review: intent first, explicit key-value fields, reject always available, don't claim success early. | https://developers.ledger.com/docs/device-app/integration/design-guidelines/transactions | Review sheet opens with "Review bookmark · Paseo Asset Hub", rows for Club, From, Contract, Bookmark (with the old value), PAS sent, Fees; Cancel always visible; success only after inclusion in a block. |
| Tufte CSS: margin notes beside the text on wide screens, collapsed on narrow ones; warm off-white page. | https://push.cx/assets/tufte-css/ | Desktop lays notes beside a chapter label column like marginalia; phones stack them; ivory paper background. |
| Literata: a serif made for long screen reading (Google Play Books), with optical sizes. | https://www.typetogether.com/fonts/literata | Literata for everything printed: titles, body, labels, numbers (tabular lining figures). |
| Caveat: handwriting whose letters vary naturally; suits short annotations. | https://impallari.com/fonts/caveat | Caveat only for what people write: notes and the names on bookmarks, so the "pencil" is always a person. |
| Penguin Clothbound Classics: real bookcloth, a strict two-colour palette, one motif, one grid. | https://www.penguin.co.uk/discover/articles/clothbound-classics-little-history-making-of | Each club gets a green cloth cover tile with a gilt rule and the title stamped in gilt; two colours only. |
| WAI-ARIA spinbutton: valuenow/min/max/text; arrows step by one, Page keys by more, Home/End to the ends; typing allowed. | https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton | The bookmark number is a spinbutton with aria-valuetext "Chapter 5 of 9 finished", Page Up/Down by 5, Home/End. |
| WAI-ARIA disclosure: a real button with aria-expanded. | https://www.w3.org/WAI/ARIA/apg/patterns/disclosure | Each folded chapter is a button with aria-expanded="false" and the warning in its text, so screen readers hear it too. |

## Visual identity: "Marginalia"
- **Type:** Literata (400, 400 italic, 600, 600 italic, 700) as the workhorse and title face; Caveat (500, 600) for handwritten notes and names. Neither used in earlier sites. Scale: 14, 16, 19, 24, 34, 52.
- **Palette, light:** page #f4eee2, paper #fcf9f2, ink #221e18, muted #5d5548, rule #ddd1bb, strong rule #867960, bookcloth green #1e4a3a (primary) on #fbf6e8, gilt #7f6020 (labels), gilt foil #d4b26a (on cloth), pencil #38342d, ok #2b6a3a, danger #a2271f. Ribbons: crimson #a2271f, navy #27406b, bottle #2f6a52, old gold #8a6418, plum #6c2e5c, teal #1f6470, rust #9a4a1c, slate #4b505a.
- **Palette, dark ("reading lamp"):** page #15130f, paper #1e1b16, ink #ede5d4, muted #b3a891, rule #3a342a, strong rule #786d5a, cloth #8cc5a6 on #0f2419, gilt #dcbc72, pencil #e2d9c6, ok #8fd19e, danger #f09487; ribbons lightened (#e0695f, #7f9fd6, #6fbf98, #d8ae55, #c07bb0, #5fb4c1, #e08a55, #a3a9b4). The cover tile stays green cloth in both.
- **Contrast (calculated):** light ink/page 14.4, muted 6.4, gilt 5.1 (4.6 on folded paper), pencil 10.7, danger 6.4, ok 5.6, on-cloth/cloth 9.3, strong rule/page 3.7, every ribbon ≥ 4.6. Dark: ink 14.8, muted 7.9, gilt 10.1, danger 8.2, on-cloth 8.3, strong rule/page 3.7, ribbons ≥ 5.6. Gilt foil on cloth 5.0.
- **Layout idea:** a book page with a margin: chapter labels in small gilt capitals in a narrow column, notes beside them in pencil, each note edged in its writer's ribbon colour.
- **Iconography:** a small inline SVG set drawn for the app (bookmark, pen, folded page, open book, link, bin). The hero drawing is an open book with three ribbons and a folded slip.
- **Shape and depth:** 4px radius everywhere; one "page lift" shadow (a hairline plus a soft drop). Ribbons end in a swallowtail.
- **Motion:** ribbons drop in on the start page, a pencil scribble draws itself, a saved bookmark card glows once, new notes ink in (all 250 to 900ms, ease-out, off under reduced motion). Ribbon widths ease when a bookmark moves.
- **Why it's new:** no earlier site used Literata, Caveat, a book or bookcloth look; the primary colour (deep bookcloth green) differs from Square Off's pale engineering-paper green and every other primary.

## Contract: SamePage.sol
- **Functions:** `startClub(title, author, chapters, finishBy, name)` anyone; creates a club and joins the caller at chapter 0. `setPlace(id, at, name)` anyone; joins if new (name needed), otherwise updates only the caller's own bookmark (and name if given). `addNote(id, chapter, text)` members only, chapter ≥ 1 and ≤ the caller's bookmark. `removeNote(id, index)` only the note's writer. Views: `clubCount`, `getClub`, `getReaders` (whole list, at most 40), `getNotes(id, from, count)` paged at 60, `clubsOf(addr)` newest 20.
- **Nobody can change anyone else's data;** no owner, no admin, no pause, no PAS held.
- **Bounds:** title 60 bytes, author 48, name 24, note 280, chapters 1 to 150, 40 readers and 600 notes per club; every loop is over at most 40 readers, 60 notes or 20 clubs.
- **Zero, one, many:** a club always has its starter; notes empty is fine (`getNotes` returns an empty list); joining the 41st reader reverts `ClubFull`; a finish date in the past reverts `FinishByPassed`; moving back is allowed (notes you wrote stay).
- **Errors to words:** every custom error has a sentence in `src/club.ts` ERROR_WORDS; dry runs show it before signing.
- **Spoilers are a courtesy, not secrecy:** notes are public on Paseo. The site and review sheets say so.
- **Deployed:** 13 Dec 2026, block 4361308, 0xa799926680d5b466e6597a102d07722078dbe7e0 (contracts workflow run 49093872710). Write test: Alice started club 1 "Test club" (12 chapters) and moved to chapter 3; `getReaders(1)` read back Alice at 3. `addNote` and `removeNote` were not exercised on chain.

## Critique log
(see below, added after the live review)

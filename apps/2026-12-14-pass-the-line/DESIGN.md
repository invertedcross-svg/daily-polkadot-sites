# Pass the Line: design brief

Category: creativity (new; yesterday was learning and social with Same Page).
Pitch: write a poem with friends one line at a time; each person sees only the line before theirs, and the whole poem unfolds when the last line is in.
Core action: add my line ("Pass the line"), signed in the Polkadot app and kept by the PassTheLine contract on Paseo.

## Who and what
- **Who:** a group chat of friends, a class, a writing group or a family across time zones who want a small shared creative game that doesn't need everyone online at once.
- **Moment:** a link lands in the chat; you have two minutes on the bus. You read one line and answer it.
- **One job:** add one line that follows the line you were shown, then pass the link on.
- **Tone:** playful, inky, surprising.

## Screens and their one job
- **Start page:** start a poem (title, number of lines, first line, your name), or try the sample.
- **Your poems:** see which of your poems wait on you, wait on others, or are ready to unfold.
- **Poem, open:** read the one visible line and add the next one, or pass the link if you wrote the line before.
- **Poem, finished:** unfold the whole poem together, pick a favourite line, copy it.
- **Sample poem:** play a whole round on this device: write line 8, watch two friends finish it, unfold it.
- **Review sheet:** confirm exactly what goes to Paseo before the Polkadot app asks for approval.
- **Loading and missing:** a calm message while a poem loads, and plain words when a link is wrong or the page is outside the Polkadot app.

## Key flows
1. **First run in a browser:** start page loads at once; the status chip says actions need the Polkadot app; "Try a sample poem" plays a full round locally.
2. **Start a poem (Polkadot app):** fill title, pick lines (10 preselected), write the first line, name → inline validation → dry run → review sheet → approve → "Sending to Paseo…" → "Included in a block…" → the page opens the new poem and suggests copying the link.
3. **Add a line:** open the link → folded strips above, the newest line visible → write (counter "87 / 140", Enter passes) → review sheet shows the line you're answering and yours → approve → the new strip folds in, "Your line is in. Pass the link to someone else."
4. **Your turn is over:** if you wrote the newest line, the form is replaced with "You wrote line N. The next line is someone else's" and a Copy link button.
5. **Two people at once:** the page re-reads the poem every 20 seconds. If a new line arrives while you're typing, your draft stays and a pink note asks you to read the new line first. The contract turns down a line written against an older line (`LineTaken`), and the site says so in plain words and reloads.
6. **Last line:** the button becomes "Finish the poem"; after it lands, the poem is ready to unfold for everyone.
7. **Unfold:** "Unfold the poem" opens the strips one by one (off with reduced motion) and moves focus to the poem. "Fold it up again" lets a group re-run the reveal on a shared screen.
8. **Favourite:** pick one line someone else wrote; pick another to move it; the most-picked line is marked "most loved".
9. **Errors:** every contract error maps to a sentence (`ERROR_WORDS` in `src/poem.ts`); signing errors say whether nothing was sent and that you can try again; drafts survive reloads (kept on this device).

## Research findings used
| Finding | Source | Decision |
|---|---|---|
| Exquisite corpse players see only the end of the previous turn; the game comes from the parlour game Consequences (write, fold, pass). | https://en.wikipedia.org/wiki/Exquisite_corpse | Show only the newest line on an open strip; everything earlier sits under creased, folded strips. The finish is a literal unfolding. |
| In renga each verse links only to the one before and should then shift somewhere new; the opening verse sets the scene. | https://en.wikipedia.org/wiki/Renga | Hint under the field: "Answer the line above, then turn somewhere new." First line labelled "Set the scene". Length chosen from presets, not a free number. |
| Renga is a chain where each stanza is by a different poet. | https://www.poetryfoundation.org/education/glossary/Renga | The contract forbids two lines in a row by one account (`NotTwiceInARow`); the page explains why. |
| FoldingStory used 10 lines, one visible line, and players loved the drift. | https://gameyum.com/free-retro-games/116276-spotlight-on-indie-6-foldingstory | Default 10 lines; "Line 4 of 10 · 6 lines to go" on every poem with a segmented meter. |
| FoldingStory capped entries at 140 characters; open comment threads drifted off-topic. | https://thenextweb.com/news/read-and-write-fun-collaborative-stories-with-foldingstory | 140-byte line limit enforced in the contract; no comments, only a favourite line. |
| Gartic Phone analysis: players want to applaud at the reveal; progress without spoilers reduces confusion. | https://mechanicsofmagic.com/2023/04/21/critical-play-competitive-analysis_janet/ | "Who's written" shows names and line counts but no text; after the unfold everyone can pick a favourite line, and the top one is marked. |
| Timers and scores take the fun out of party writing games. | https://www.thegamer.com/gartic-phone-all-game-modes-ranked/ | No timers, no scores. |
| Apple HIG: prefer choices to typing, prefill sensible defaults, validate as soon as possible. | https://developer.apple.com/design/human-interface-guidelines/entering-data | Line-count chips with 10 checked; name prefilled from this device; inline validation. |
| Material text fields: right-aligned counter under the field; errors replace the helper text and say how to fix. | https://m1.material.io/components/text-fields.html | "87 / 140" counter top-right of the field, red when over; helper becomes "Trim 6 characters to fit." |
| Ledger: an intent line, named fields, a final step that recaps, reject always available. | https://developers.ledger.com/docs/device-app/integration/design-guidelines/transactions | Review sheet: "Review line · Paseo Asset Hub", Poem, From, Contract, Answers (the line you saw), Your line, PAS sent, Fees; Cancel always visible. |
| Riso inks are semi-transparent and overprint; Good Press publishes Fluorescent Pink 255,72,176 and Medium Blue 50,85,164. | https://goodpress.co.uk/pages/risograph | Palette built on #FF48B0 and #3255A4; brand mark and drawings overprint with `mix-blend-mode: multiply`. |
| Fluorescent pink can't be reproduced digitally and misregistration is part of the look. | https://www.monikerpress.ca/colours/ | Pink used for marks, the headline's offset pass and shadows, never for body text; a darker pink ink (#B0106A) for small text. |
| Syne was drawn by Bonjour Monde for an art centre; its heavy weights are wide and loud. | https://fontsinuse.com/typefaces/81101/syne | Syne 800 for titles and the brand, 700 for labels and buttons only. |
| Newsreader is built for long on-screen reading. | https://productiontype.com/family/newsreader | Newsreader for verse (19px, 24px on the open strip on desktop), body and copy; italic for timestamps and the invite link. |
| Disclosure pattern: a button with `aria-expanded` and `aria-controls`. | https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/ | "Unfold the poem" is a disclosure button controlling the verse list; folded strips are one `role="img"` with a count label. |
| Live regions: prefer polite status regions present in the first markup. | https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions | One polite announcer and per-form polite status lines in the initial HTML; no assertive alerts. |

## Visual identity: "Riso Fold"
- **Type:** Syne (700, 800) for display, labels and buttons; Newsreader (400, 400 italic, 600) for verse and copy. Scale: 14, 16, 19, 24, 34, 52. The open strip's verse is 19 on phones and 24 on desktop.
- **Palette, light:** paper #F3EFE4, strip #FBF8F1, ink #1F2F66 (11.0:1 on paper), blue #3255A4 (6.2:1), pink #FF48B0 (decoration only, 2.7:1), pink ink #B0106A (5.8:1), muted #545C80 (5.7:1), success #1D6A43 (5.7:1), danger #B3261E (5.7:1). White on blue 7.1:1, white on pink ink 6.7:1.
- **Palette, dark:** paper #14162A, strip #1E2142, ink #ECE8F7 (14.8:1), blue #93ACF5 (8.0:1), pink #FF6CC2 (6.9:1), pink ink #FF8CCF (8.4:1), muted #A9AED0 (8.2:1), success #7BD3A3 (9.9:1), danger #FF9A90 (8.7:1). Dark text on blue 8.0:1, on pink 6.9:1.
- **Layout idea:** a zine page. Lines are paper strips stacked down the sheet; earlier lines are folded into thin creased bands, the newest one lies open with a pink tape edge.
- **Iconography:** inline SVG line icons drawn for the app (pass arrow, unfold, fold, star, link, copy, pen); the brand mark is three overprinted strips.
- **Illustration:** CSS-only folded strips with an overprinted pink circle; a newsprint grain from a local SVG filter.
- **Depth:** one shadow style, a hard 4px pink offset like a second ink pass. One radius (2px) plus pills for tags.
- **Motion:** a new strip unfolds down (380ms); the finished poem unfolds strip by strip (420ms each, 90ms apart); the sample's "is writing" dots. All off under reduced motion.

## Layouts
- **Phone (360 to 500px):** header, then the poem title, progress meter, the visible line and your line form all in the first screen (up to four folded strips, the rest summarised as "N more lines folded above"). The rail (Pass it on, Who's written, How it works) follows. Start page: short hero, three steps, sample button, then the start form; the zine drawing is hidden. 96px left at the bottom for the host's bar.
- **720 to 959px:** single sheet column; start form and Your poems side by side; rail cards in two columns with the rules spanning.
- **Desktop (960px and up):** start page is a two-column spread: hero with the zine drawing on the left, the start form and Your poems on the right. A poem is a sheet (max 720px, so verse stays under 75 characters) with a 340px rail; the rail is sticky only when the window is at least 820px tall. Page capped at 1200px, 88px left at the top for the host's bar.

## Contract
`contracts/PassTheLine.sol`, deployed to Paseo Next Asset Hub at `0xe94041fcac36d82173c59cda352b0f84b2be7f09` (block 4405677). Logged write: Alice `startPoem("Test poem", 4, …)`; `getLastLine(1)` read back line 1 by Alice.

- **startPoem(title, length, firstLine, name):** anyone. Creates a poem (title 1 to 60 bytes, 4 to 36 lines) and writes line 1 as the caller. Errors: `TitleEmpty`, `TitleTooLong`, `LengthOutOfRange`, `LineEmpty`, `LineTooLong`, `NameEmpty`, `NameTooLong`.
- **addLine(id, number, text, name):** anyone except the writer of the newest line. `number` must be the next line, so a line written against an older view is refused (`LineTaken`). Name required on your first line in a poem, optional after. Finishing the last line sets `finishedAt`. Errors: `NoSuchPoem`, `PoemFinished`, `LineTaken`, `NotTwiceInARow`, line and name errors.
- **pickFavourite(id, number):** anyone, only once the poem is finished, not on your own line; picking again moves it. Errors: `NotFinishedYet`, `NoSuchLine`, `OwnLine`.
- **Views:** `getPoem`, `getLastLine` (the only text while open), `getWriters` (names and counts, no text), `getLines` (reverts `StillFolded` until finished), `poemsOf(address)` (newest 20).
- **Zero, one, many:** a poem always has at least line 1, so "newest line" is always defined. One person alone can't finish a poem (by design; the page says to pass the link). Every loop is bounded by 36 lines or 20 rows.
- **No owner, no admin, no PAS held.** Events on every change.
- **Honesty:** Paseo is public, so the fold is a game rule kept by the contract's views and the page, not secrecy. The page says so in "How it works" and in the review sheet.
- **Reaching the person:** every custom error has a sentence in `ERROR_WORDS`; the site dry-runs before every review sheet and stops with that sentence instead of asking for a signature that would fail.

## Critique log
- 1.0.0: first build. Self-review against section 4 and 4b below.
- 1.0.0 live review at 1280px and 500px in the paseo.li host: start page, empty-submit errors, the sample from line 8 to the end, unfold, favourite and the phone form all work. Found and fixed in 1.0.1:
  - The waiting card read as a grey box (blue wash on paper); it now uses the strip colour with the dashed blue edge.
  - Folded strips paired up visually (1-2, 3-4) because odd and even strips tilted opposite ways; they now cycle through three small tilts.
  - The highlighter under the most-loved line ran the full width of the row; it now stops at the end of the text.
  - The sample showed an invite link and Copy link that do nothing useful; both are hidden in the sample.
  - The start-page drawing's pink dot sat on top of the strips; it now sits behind them.
  - Headings left one word alone on the last line ("time."); they now use balanced wrapping.
  - The sign-in hint said "top right", but on phones the host's button is at the bottom; it now says "in the bar around this page".
- 1.0.1 recheck at 500px: the fixes landed. Two more found and fixed in 1.0.2:
  - On a favourite that wraps to two lines, the highlighter covered only the second line and ran to the edge; it now follows each line of the text.
  - The start heading still left "time." alone at phone width, as balanced wrapping doesn't act across the line break; "a time." is now kept together.
  - The sample's waiting card asked you to pass a link on; it now says your friends write the next lines.

### Self-review (section 4 and 4b musts)
- Polkadot app integration: SignerManager with host provider, permission asked right before the first signature, product account, Asset Hub only, status chip with balance. ✓
- Outside the host: start page, sample and rules all work; one calm line explains that writing needs the Polkadot app. ✓
- Transaction UX: dry run, review sheet with intent, From, contract, what it does, PAS sent (none), fees and deposit, can't be undone; progress words; success with block number; failure says whether nothing was sent. ✓
- UX states: three-step empty state and one-tap sample; skeletons for Your poems; inline validation and counters; plain errors; arrival and unfold motion. Nothing destructive to confirm (lines can't be removed). ✓
- Layout and accessibility: grid with `minmax(0, 1fr)`, inputs `min-width: 0`, 44px targets, landmarks, labels, `<dialog>`, disclosure button, polite live regions, focus moved into the unfolded poem. ✓
- Performance: fonts bundled with @fontsource, no third-party requests, first paint independent of host and chain. ✓
- No `window.confirm`, `alert` or `prompt`; `[hidden]` rule present; no banned font (checked with grep). ✓

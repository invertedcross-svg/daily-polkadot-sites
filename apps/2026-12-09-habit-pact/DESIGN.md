# Habit Pact: design brief

**Pitch:** Keep a small daily habit with friends: start a pact, share the link, and everyone marks each day from the Polkadot app; a missed day stays missed for everyone.

**Core action:** stitch today's mark.

**Category:** health and habits (yesterday was community and governance).

## Who and what
- **Person:** someone who wants to keep up a small habit (a walk, ten pages, no phone after 10) and knows it sticks better when two or three friends do it too.
- **Moment:** a few seconds once a day, usually on a phone: open the link, see who has done it, tap once. Starting a pact takes a minute, once.
- **One job:** make keeping a daily promise to each other visible and honest.
- **Tone:** warm, steady, crafted.

## Screens and their one job
- **Home, Start a pact:** name the habit, pick how long, give your name, start it today.
- **Home, Your pacts:** jump back into the pacts you started or joined, and see which still need today's mark.
- **Home, How a pact works:** explain the app in three steps, with a sample one tap away.
- **Pact:** see every day of the pact as a stitched sampler, mark today (or join), see each person's days and streak, copy the invite link.
- **Review sheet:** show exactly what will be signed before the Polkadot app asks.
- **Loading / not found:** keep the layout calm while the pact loads, and say plainly when a link points nowhere.

## Layouts
- **Phone (360 to 500px):** one column. On a pact: title and one-line verdict, then the Today card with the big Stitch button (the main action in the first screen), then the sampler (weeks wrap two to a row), then people, then facts. On home: the start form first, then Your pacts and How it works. The host bar sits at the bottom, so the page keeps 96px free there.
- **Desktop (960px and up):** a pact is a two-column composition: the sampler is the wide main column (three weeks to a row at 24px cells) and a 360px rail holds Today, people and facts, sticky when the window is at least 820px tall. Home is 7:5: the start form on the left with generous padding inside a running-stitch border, Your pacts and How it works on the right. Page capped at 1200px and centred; 88px kept clear at the top for the host's floating bar.
- **Between (720 to 959px):** one wider column; the sampler fits three weeks per row, and the start form's button sits beside its note.

## Key flows
1. **First run:** home explains three steps, the mini sampler shows what it looks like, "See a sample pact" opens a full pact (day 10 of 21, four people) where Stitch works locally and says nothing was sent.
2. **Start:** type the habit, pick 1 week / 2 weeks / 3 weeks / 30 days / 66 days, type your name (remembered on this device), Start the pact → dry run on Paseo → review sheet → permission (first time) → approve → "Sending…" → "Included in a block…" → the new pact opens with a toast to share the link.
3. **Join:** a friend opens the link in the Polkadot app, sees the sampler and who's in, types a name, Join → review → approve → "You're in. Now stitch today's mark."
4. **Mark today:** Stitch today's mark → review → approve → the cell for today stitches itself in with a short animation, the verdict and people list update, and the Today card says when the next day opens.
5. **Recovery:** every contract error is mapped to plain words (`ERROR_WORDS`), and the dry run stops anything that would fail before the person signs (already marked today, pact over, pact full, not joined). Failed sends say whether anything was sent and how to try again. Outside the Polkadot app the page explains that joining and stitching need the app and the sample still works.

## Research findings used
| Finding | Source | Decision |
|---|---|---|
| Frame streaks around what people kept, not what they lost; hard resets are the biggest threat; perfection pressure turns habits into anxiety. | [Smashing Magazine, Designing a streak system (Feb 2026)](https://smashingmagazine.com/2026/02/designing-streak-system-ux-psychology/) | The sampler shows every kept day forever; a missed day is a plain bit of cloth, never red or crossed out. Stats lead with days kept, and today's unmarked day never breaks a streak until the day is over. |
| Streaks wins on "obsessive attention to ease of use": one tap to complete, a deliberately small number of goals. | [MacStories, Streaks 3 review](https://www.macstories.net/reviews/streaks-3-review/) | One habit per pact, one big button, and the habit field asks for something "small enough to do on a bad day". |
| Social habit apps work because people don't want to let friends down; reviewers ask for an overview of consistency. | [HabitShare on the App Store](https://apps.apple.com/app/id1048191045) | Everyone's days sit side by side in one grid, with a one-line group verdict ("2 of 4 have marked day 10") and per-person kept/streak counts. |
| One prominent button per view; verb-first labels; at least 44pt targets; show activity in the button while it works. | [Apple HIG, Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) | Only Stitch (or Join, or Start) is filled madder; all labels start with a verb; 48 to 56px buttons; the button disables while busy and the status line under it narrates. |
| Describe the task in progress accurately; keep progress moving and say what to do if it stalls. | [Apple HIG, Progress indicators](https://developer.apple.com/design/human-interface-guidelines/progress-indicators) | "Approve in the Polkadot app" → "Sending to Paseo…" → "Included in a block. Waiting for it to be final…", then a result with the block number. |
| Review starts with "Review" + intent, keeps fields in a fixed order with explicit names, keeps Cancel on every step. | [Ledger, Signing transactions](https://developers.ledger.com/docs/device-app/integration/design-guidelines/transactions) | Review sheet: "Review today's mark · Paseo Asset Hub", then Pact, From, Contract, Does, PAS sent, Fees, and a note that it can't be undone; Cancel always shown. |
| Samplers are linen grounds with alphabets, borders on all four sides, the maker's name and date, and cross stitch in a handful of thread colours. | [Wikipedia, Sampler (needlework)](https://en.wikipedia.org/wiki/Sampler_(needlework)) | Linen weave background, running-stitch border, each member a named thread colour, the pact's dates printed like a sampler's inscription. |
| Margaret Barnholt's 1831 sampler: scenes framed by a vine border, muted khaki and olive with stronger accents. | [Cooper Hewitt, Sampler 1831](https://collection.cooperhewitt.org/objects/18564023) | Muted linen and ink with saturated thread colours used only for stitches and the one action colour. |
| A grid role is for interactive tabular data; read-only data is better served by static structure. | [WAI-ARIA APG, Grid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid) | The sampler is read-only, so it is not an ARIA grid: each week is a labelled group whose visual cells are hidden from screen readers and replaced by one plain sentence ("Mira: 7 of 7 days kept; …"). The people list carries the same numbers. |

## Visual identity: "Sampler"
- **Type:** Fraunces (variable, with its SOFT and WONK axes) for display, numbers in the tally and italic kickers; Work Sans for text and controls. Tabular figures throughout. Sizes: 48 / 32 / 20 / 18 / 16 / 14 (13 for small captions).
- **Palette, light:** linen `#efe8da` page with a 4px weave, cloth `#f7f2e8`, sheet `#fffcf6`, ink `#2a2420`, muted `#625850`, madder `#9b2335` (the action and border colour), ok `#2f6b2a`, bad `#a8251b`. Threads: madder `#9b2335`, indigo `#2b4887`, moss `#47651f`, ochre `#8f5c06`, plum `#723a6c`, teal `#126963`, rust `#9c4419`, slate `#4a5664`.
- **Palette, dark:** linen `#1a1714`, cloth `#221e1a`, sheet `#29241f`, ink `#f2ebdf`, muted `#bcb1a2`, madder `#ef8593` with dark text on it, ok `#8fd08a`, bad `#ff9a8f`; threads lightened to `#ef8593 #91a9ec #a7c66e #e3ac4c #d797cf #62c7bc #f0946a #aebccb`.
- **Contrast (computed):** light ink 12.6:1 on linen, muted 5.7:1, madder 6.4:1 and white on madder 7.6:1, every thread at least 5.1:1 on cloth. Dark ink 15.1:1, muted 8.5:1, madder 7.2:1, every thread at least 6.7:1.
- **Layout idea:** a sampler cloth: weeks of seven days as small stitched panels that wrap, with a side rail on desktop. Nothing like a receipt, a certificate or a placard.
- **Shape and depth:** 6px radius for fields, 12px for cards, pill buttons; one soft paper shadow. Running-stitch dashed borders mark the cloth and the start form.
- **Icons:** drawn inline SVG at 2px stroke (needle and thread, cross, link, back, check, join). Stitches are pure CSS: two crossed diagonals in the member's thread, the underside thread slightly darker.
- **Motion:** a new mark stitches in (clip and settle, 420ms), the pact rises in on arrival (360ms), the review sheet slides up (260ms); all off under reduced motion.
- **Compared with earlier looks:** Receipt (Instrument Serif, Plex Mono, till-paper), Intaglio (Bodoni Moda, JetBrains Mono, ultramarine), Town Hall Placard (Big Shoulders, Public Sans, signal orange). No shared family, primary colour or layout idea. No Unbounded anywhere.

## Contract
`contracts/HabitPact.sol`, deployed at the address in `contracts/deployments.json`.
- **Who can call what:** anyone can `createPact` (becomes its first member). Anyone can `join` an unfinished pact that has fewer than 8 members. Only a member can `markToday`, and only for themselves. There is no owner, no admin function, no pause, no upgrade and no withdrawal; the contract holds no PAS.
- **What each changes:** `createPact` appends a pact (habit, length 3 to 66 days, creator's UTC offset, start day = today in that offset) and its first member. `join` appends a member and their name. `markToday` sets one bit for today in the caller's bitmap. Nothing can be edited or removed afterwards, so nobody can backfill a missed day, mark for someone else or change the pact's terms.
- **Days:** a pact's days turn at midnight in the creator's offset, stored once (`-720` to `+840` minutes). `block.timestamp` is normalised in case it arrives in milliseconds.
- **Zero, one, many:** a pact always has at least one member (the creator). Members are capped at 8, so `getPact` loops over at most 8. `pactsOf` pages at most 20 rows. No write loops over growing storage.
- **Errors to words:** `HabitEmpty`, `HabitTooLong`, `LengthOutOfRange`, `OffsetOutOfRange`, `NameEmpty`, `NameTooLong`, `NoSuchPact`, `PactOver`, `PactFull`, `AlreadyJoined`, `NotJoined`, `AlreadyDoneToday`, each with a sentence in `src/pact.ts`. The site dry-runs every write first and shows that sentence instead of a review sheet when it would revert.
- **Deployed and tested:** contracts workflow run 48243892640 deployed it, sent `createPact("Walk for 20 minutes", 7, 60, "Alice")` as Alice and read it back with `getPact(1)` (start day 20796 = 9 Dec 2026, one member, no marks).

## Critique log
Reviewed live at https://habit-pact-dec09.paseo.li inside the paseo.li host, at 1280px and 500px wide, home (empty) and the sample pact (filled), before and after stitching. Light theme only: the browser tool can't switch to dark, so dark contrast was computed (see Visual identity).

**1.0.0**
- Today's cell in the sampler jumped out of its week and landed at the end of the grid with a red top border. Cause: the cell class `today` collided with the Today card's `.today { order: 2; display: grid; border-top }`. Renamed the cell state to `now` (cells and key).
- Desktop: the people list sat in the rail and wrapped each line ("10 of 10 days · 10 in a row" on two lines), making the rail far taller than the main column and leaving a band of empty linen under the sampler. Moved "In this pact" under the sampler as a two-column list on desktop, with the invite button beside its heading; the rail now holds only Today and the facts. Shortened the line to "10/10 days kept · 10 in a row".
- The legend read "Today ▢" with the swatch after its word (negative margin hack). Rebuilt as label pairs.
- The mini sampler in How a pact works sat left with dead space on its right: centred, larger cells.
- Screen-reader summary for future weeks said "0 of 0 days kept" for everyone; now "These days are still to come."

**1.0.1 → 1.0.2**
- Phone: the sign-in hint said "top right of the page", but on phones the host bar and its Sign in button are at the bottom. Now "in the Polkadot bar" everywhere.
- Phone: "Done for today" box and the tally touched; the today card body is now a grid with 12px gaps. "17 h 8 min" no longer breaks across lines.
- Phone: the five lengths wrapped 3 + 2; minimum chip width lowered so they sit on one row at 360 to 500px.
- Desktop: the 1.0.2 auto-fill chip grid left empty tracks to the right of "66 days"; now five equal columns at every width. On phones the 1.0.2 chips wrapped "2 / weeks" left-aligned and ragged; below 600px each chip now stacks the number in Fraunces over its unit, centred (1.0.3). The new markup split the chip's grid into two rows on desktop too ("1" over "week"); the chip is now a centred flex row on desktop and a column only on phones (1.0.4).
- Sample pact: the viewer was named "You" and then tagged "you" again; renamed to Sam.

**Checklist (section 4 and 4b musts):** product account via `getProductAccount`, chain client with only Asset Hub, payment permission asked right before the first signature, status chip with four states, page fully usable outside the host with a one-line explanation, review sheet before every signature with intent, From, contract, what it does, PAS sent, fees and storage deposit, progress copy, success with block number, failure saying whether anything was sent; empty state with three steps and a sample; skeleton while loading; inline validation; delight on a new stitch; `[hidden]` rule; `minmax(0, 1fr)` columns and `min-width: 0` inputs; 44px+ targets; landmarks, labels, `<dialog>`, focus styles, `aria-live` status; no third-party requests; contract with no owner, dry-run before every write, every revert mapped to words.

**Size:** `dist/` is 1.8 MB, mostly the Paseo Asset Hub metadata (962 kB) that every site on this network bundles.

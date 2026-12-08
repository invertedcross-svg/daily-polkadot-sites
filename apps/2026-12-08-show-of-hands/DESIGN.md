# Show of Hands: design brief

## Who and what
For anyone who has to get a group to decide something small, fast and fairly: a team picking where Friday's lunch is, a flat choosing a cleaning day, a community picking the evening for its monthly call. The moment: the group chat has gone round in circles and someone says "let's just vote". One job: ask one question, share one link, and let everyone raise one hand. Hands can move until the poll closes; then the count is final and nobody, including whoever asked, can change it.

Tone: plain, fair, a little rowdy. It should feel like a town hall where someone holds up a placard and the room raises its hands.

Pitch: "Settle a group decision in minutes: ask one question, share the link, and everyone raises one hand from the Polkadot app." Core action: raise my hand.

Category: community and governance (yesterday was productivity and proof, the day before finance).

## Screens and their one job
1. **Ask (home):** write the question, two to six answers and when it closes, then post it.
2. **Poll:** see the question, the live count as bars, and raise or move your hand.
3. **This poll (rail):** hands raised, time left with a meter, closing time, who asked, and the share link.
4. **How it works (rail):** three steps and a sample poll, for first-time visitors.
5. **On Paseo now (rail):** the newest polls anyone has posted, with hands and time left.
6. **Review sheet:** exactly what the transaction does before the Polkadot app asks for approval.
7. **Sample poll:** a local poll to try every interaction outside the Polkadot app. Nothing is sent.

## Key flows
- **First run:** the Ask placard with examples as placeholders, "How it works" beside it and "See a sample poll". Outside the Polkadot app the form still validates; the Post button stays disabled with one calm line saying posting needs the Polkadot app.
- **Ask:** type the question (counter in characters against the 140 limit) → answers A to F (Enter moves to the next and adds one; remove buttons once there are three) → Closes in: 1 hour, 1 day, 3 days, 1 week → Post the poll → inline errors if anything is off → dry run against the contract (catches any rule the contract would refuse) → review sheet → permission (first time only) → Approve in the Polkadot app → Sending to Paseo → In a block → final → the new poll opens with "Poll #N posted. Share the link."
- **Vote:** open a link `#p=N` → skeleton while reading → bars with counts → tap an answer (or arrow keys) → Raise my hand → dry run → review sheet ("Adds your hand to Tacos" or "Moves your hand from Thai to Tacos") → approve → progress → "Hand raised for Tacos in block #N", the yellow Your hand tag pops, counts refresh.
- **Live updates:** the poll re-reads every 30 seconds while visible and the countdown ticks from the chain's own clock. A refresh button reads it now.
- **Recovery:** contract refusals arrive as plain words (for example "This poll has closed, so hands can't be raised or moved."); signing rejected or permission refused → "Nothing was sent. You can try again."; Paseo unreachable → says so and keeps the draft; unknown poll number → "There's no poll with this number on Paseo" with Ask and Sample buttons; a broken link → "This link doesn't point to a poll"; no PAS for fees → says to add test PAS; in the host without an account → "Use Sign in with Polkadot on the Polkadot bar".

## Research findings used
| Finding | Source | Decision |
|---|---|---|
| Doodle makes poll setup quick, but people complain about ads and clutter, locked features, sharing by email being paid so they copy links by hand, and confusing text answers. | https://www.whocan.org/en/blog/doodle-review | No sign-up, nothing locked, no clutter: one placard. Sharing is a single "Copy the poll link" button, because copying a link is how people share anyway. Answers are fixed choices, never free text. |
| Slido's facilitation guide: show the live count to encourage participation and set each poll in context; don't just show results and move on. | https://blog.slido.com/?p=7810 | Results are live and always visible, as bars with percentages and counts, plus a one-line verdict above them ("Tacos is leading", "Closed in a tie: A and B", "Decided: Thai"). |
| Chicago's municipal typeface Big Shoulders is for headings, titles, banners and posters; heavier weights for large signage; all capitals recommended. | https://design.chicago.gov/typography/ | Big Shoulders Display 800 in capitals for the question, headings and numbers: civic signage you can read from the back of the room. Weight 700 only where smaller. |
| Public Sans (USWDS) is a neutral, legible civic workhorse with "few quirks as possible", nine weights, made for government services. | https://eyeondesign.aiga.org/the-u-s-governments-public-sans-is-a-typeface-fit-for-civic-duty/ | Public Sans 400, 600, 700 for body, labels and answers, with tabular figures, so the civic pairing is display placard plus public-service text. |
| WAI-ARIA radio group: `radiogroup` labelled by its question, each option `role="radio"` with `aria-checked`, Tab enters on the checked one, arrows move and check, Space checks. | https://w3.org/WAI/ARIA/apg/patterns/radio | Each result bar is a radio in a radiogroup labelled by the question, with roving tabindex, arrow keys and Space, and a full spoken label ("Tacos: 5 hands, 45 percent, your hand, leading"). |
| Apple HIG segmented controls: closely related, mutually exclusive choices, at most about five segments on iPhone, equal widths, noun labels. | https://developer.apple.com/design/human-interface-guidelines/segmented-controls.md | "Closes in" is a four-segment control of equal widths with noun labels (1 hour, 1 day, 3 days, 1 week), built from real radio inputs. |
| Ledger clear signing: show the action readably, never raw data; name the contract, asset, amount and destination; confirm intent before approval. | https://www.ledger.com/academy/topics/ledgersolutions/what-you-sign-matters-clear-signing-in-ledger-wallet-4-0 | The review sheet names the contract ("Show of Hands contract 0x56bf…abaf"), says in words what the call does, says PAS sent: None, the fee and any storage deposit, and that it's public and final. Every call is dry-run first so nobody signs one that would fail. |
| Müller-Brockmann's "Der Film" poster: purely typographic, the title is the image, set on a structured grid. | https://fontsinuse.com/uses/6396/der-film-exhibition-poster-and-catalog | The question itself is the illustration: set huge in capitals on the placard, no pictures, everything else on a strict grid beneath it. |

## Visual identity: "Town Hall Placard"
- **Type:** Big Shoulders Display (700, 800) for display, numbers and headings, in capitals; Public Sans (400, 600, 700) for everything else, tabular figures on. Scale: 14, 16, 20, 28, 48, 72 px. Self-hosted, Latin only. No Unbounded anywhere.
- **Palette (light):** paper `#efeee8`, placard `#fbfaf6`, ink `#131313`, muted `#56544e`, rule `#d2cfc5`, field border `#77746b`, signal orange `#e5461f` (bars, brand, accents), orange text `#b2350e`, second bar fill `#f3b3a0`, marker yellow `#ffd43b` (your hand), success `#1d7a3a`, danger `#b42318`, focus `#1f5fd1`.
- **Palette (dark):** paper `#121211`, placard `#1c1b19`, ink `#f2f0e8`, muted `#b0ada3`, rule `#3a3934`, field border `#8a877e`, signal `#ff6b3d`, orange text `#ff8a63`, bar fills `#a8320f` and `#5c2818`, marker `#ffd43b`, success `#5ccb83`, danger `#ff8f80`, focus `#8fb4ff`. The placard's hard shadow turns orange in the dark.
- **Contrast (calculated, WCAG):** ink on paper 15.98 (dark 16.43); muted on placard 7.25 (7.66); ink on the leading bar 4.63 (5.88); ink on the other bars 10.41 (10.39); orange text 5.90 (7.43); success 5.16 (8.46); danger 6.29 (7.78); field borders 4.02 (5.22); focus ring 5.56 (8.31). All pass 4.5:1 for text and 3:1 for UI.
- **Layout idea:** a placard held up at a town hall. One heavy-bordered card with a hard offset shadow carries the question; the answers are thick result bars like tally boards; the rail beside it is the notice board.
- **Shape and depth:** 3px radius everywhere; one shadow style, a hard 6px offset in ink (3px on primary buttons).
- **Iconography:** a small inline SVG set drawn for this app at 2px strokes: raised hand, plus, cross, link, back, refresh, check, alert. The raised hand is the mark and the icon.
- **Motion:** bars grow to their share (400ms ease-out); the Your hand tag lifts and tilts when a hand is raised (400ms); a poll lands with a small scale-in (300ms); the toast slides up (200ms). All off under `prefers-reduced-motion`.

## Layouts
- **Phone (360 to 719px):** one column. Top bar with the brand and the status chip. The placard comes first: on Ask, the question field, answers, Closes in and Post; on a poll, the question, the verdict and the bars, with Raise my hand at the foot of the placard within thumb reach. The rail cards follow (This poll, How it works, On Paseo now). The review sheet docks to the bottom edge. 96px bottom padding leaves room for the host's bar.
- **720 to 959px:** a 760px column. The placard at full width, then the rail cards as a two-column grid (This poll spans both), so it doesn't read as a stretched phone.
- **Desktop (960px and up):** a 1200px desk split 7 to 5. Left: the placard, with the question at 72px. Right: the rail, sticky only on screens at least 820px tall. 88px top padding clears the host's floating bar. Text lines are kept to 46ch in ledes; answers sit in bars that use the full placard width on purpose, because their length is the data.

## Contract
`contracts/ShowOfHands.sol`, deployed to Paseo Asset Hub at `0x56bf66c57746dfc9ceddb507b3b6a48d9ef2abaf` (block 4137349). The workflow's write test posted poll #1, "Which evening suits a monthly community call?" (Tuesday, Wednesday, Thursday; 30 days), and read it back.

- **Who can call what:** anyone can `createPoll(question, options, durationMinutes)`; anyone can `vote(id, option)` on an open poll. Views: `getPoll`, `handOf`, `recent`, `pollCount`, `clock`. There is no owner, no admin, no pause, no upgrade, no selfdestruct, and the poll's creator has no special powers either: no edit, no delete, no early close.
- **What each changes:** `createPoll` appends one poll (question up to 140 bytes, 2 to 6 distinct non-empty answers up to 60 bytes each, open 5 minutes to 30 days). `vote` sets the caller's single hand on a poll: a first hand adds one voter and one count; moving it subtracts one from the old answer and adds one to the new. Counts can never be inflated by one account.
- **Zero, one, many:** no polls → `recent` returns empty lists and `getPoll` reverts `NoSuchPoll`; one voter → voters 1; many voters → each mapped by address, no loops over voters anywhere. `createPoll` loops at most 6 answers (15 duplicate comparisons); `recent` returns at most 20.
- **Time:** pallet-revive versions differ on whether `block.timestamp` is in seconds or milliseconds, so the contract normalises it. The live deploy reported seconds (poll #1 opened at 1796704716, 8 Dec 2026 04:38 UTC). A poll closes at exactly `closesAt`; the site counts down from the chain's own clock.
- **Errors reach people as words:** each custom error maps to a sentence in `src/poll.ts` (`ERROR_WORDS`). Every write is dry-run first; a revert stops before the review sheet with that sentence.
- **Holds no PAS.** No `payable` functions; posting pays only the network fee and a storage deposit, shown in the review sheet.
- **Tested** locally on an EVM (Cancun) with 28 cases: every validation error, creating, voting, moving a hand, `SameChoice`, closing at the exact second, paging in `recent`, and the millisecond clock. Then deployed with a logged write and read.
- **Known fact:** `msg.sender` for Alice was `0x9621…f99d`, the same as `deriveH160` of her public key, so creator addresses match `ss58ToH160` in the site.

## Critique log
Live review at https://show-of-hands-dec08.paseo.li inside the paseo.li host (no account signed in), at 1280px and 500px: Ask (empty), poll #1 read live from the contract, and the sample poll before and after raising a hand.

- Contract reads work inside the host: "On Paseo now" listed poll #1 and the poll screen showed its question, answers, counts, the chain's clock (29 days left) and the closing time.
- v1.0.0 → 1.0.1: the "How it works" steps broke into one word per line, because the bold lead and the sentence became separate grid cells (the same trap Witness Mark hit). Each step is now wrapped in one span.
- The question placeholder used the muted text colour at 48px and read like typed text. It now uses the lighter field colour (4.02:1, fine for large text).
- A tie between two long answers made a two-line verdict ("The Thai place on Merchant Street and Tacos by the harbour are tied"). Long ties now read "Two answers are tied"; the bars already carry Tied tags.
- The sample's "This poll" card kept an empty share row. The share row now hides as a whole.
- Checked: the sample moves the count by one when a hand is raised (11 → 12) and percentages still add up to 100; the Your hand tag, Leading and Tied tags all show; no horizontal scroll at 500px; at 1280px the placard and rail fill the 1200px desk; the primary action sits at the foot of the placard on phones.
- Self-review against section 4 and 4b: host connection, product account, permission asked only before the first signature, dry run before every write, review sheet naming the contract and the action, progress and failure copy, plain-word errors, keyboard radio group, focus styles, reduced motion, `[hidden]` rule, `minmax(0, 1fr)` tracks, no third-party requests, dist 1.8 MB.
- Not tested: signing inside the Polkadot app (posting a poll or raising a hand from a real account), because that needs a signed-in Polkadot app account.

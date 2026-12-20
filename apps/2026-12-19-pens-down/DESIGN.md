# Pens Down: design

The process in [docs/design-standard.md](../../docs/design-standard.md), in its order: brief, references, art direction, system, key screens, motion, imagery. Then the recipe's sections: research, phone references, signature interaction, layouts, components and states, and the contract review.

## Design brief

- **Audience and moment.** Two people at one pub on a Tuesday at 8 pm. Dev, the host, stands at the end of the bar with a microphone in one hand and his phone in the other; he has thirty seconds between rounds and a room getting louder. Priya sits at a sticky table with three friends and a pint, typing answers into the one phone the table shares while someone whispers "it's Ulan Bator". Both are reading in pub light, glancing, not studying.
- **The job of the first screen.** In five seconds a stranger sees a round being marked by piles and wants to host one. They should feel "that's the twenty minutes of marking gone", and see where to start.
- **Three brand words.**
  - *Decisive, not frantic*: one obvious thing to do on every screen; never a dashboard.
  - *Papery, not twee*: the paper of an answer sheet, cut clean; no torn edges, no doodles, no chalkboard.
  - *Pub-warm, not cosy*: dark wood and lamp light from the photographs, no beer emoji, no neon "QUIZ NIGHT" signs.
- **Anti-goals.** Not the template the audit found in fourteen sites (eyebrow, serif headline, paragraph, two pills, framed screenshot). Not Reserved's poster (tall condensed type on a night ground) or Open Books' ruled ledger. Not Kahoot's primary-coloured shapes and big-screen countdown. Not a "game show" with neon, confetti or a podium. Not a "crypto app" with wallets, glows and gradients.
- **Success test.** Sits next to the NYT Games app's Connections board and Monzo's split-the-bill screens without embarrassment.

## References

Phone apps (gate 4) are under "Phone references" below. Visual references, each with what is taken:

1. **NYT Connections**, [nytimes.com/games/connections](https://www.nytimes.com/games/connections): sixteen tiles that slide into four solved rows. Taken: grouping as motion you watch, a solved group as one calm band, and the satisfaction of a group landing. Our piles are Connections' rows, made of paper.
2. **Linear**, [linear.app](https://linear.app): a product surface shown large on a dark ground with hairline structure. Taken: the product itself as the hero, and restraint in everything around it.
3. **Experimental Jetset, Whitney Museum identity**, [experimentaljetset.nl](https://www.experimentaljetset.nl/archive/whitney-museum): a single responsive line that organises everything. Taken: the ruled line of the answer sheet as our one structural device (lines on the sheet, the sweep at pens down, hairlines between rows).
4. **Printed exam answer sheets** (optical mark forms), [Wikipedia: Optical mark recognition](https://en.wikipedia.org/wiki/Optical_mark_recognition): numbered lines in a heavy margin column and faint blue printed rules. Taken: the question number set heavy in the margin, the pale blue rule colour, the bold bar under the sheet's header.
5. **Things 3**, [culturedcode.com/things](https://culturedcode.com/things/): the weight of a tick that draws itself. Taken: ticks drawn as a stroke, not swapped as an icon, at about 300 ms.
6. **Monzo, split the bill**, [monzo.com/features/split-the-bill](https://monzo.com/features/split-the-bill): money split between people in plain figures. Taken: the pot as one large number with its split in plain lines beneath, no charts.
7. **cottonbro studio's "drinks at a barrel table" shoot**, [pexels.com/@cottonbro](https://www.pexels.com/@cottonbro/): seen from above, hands and glasses, no faces, low warm light. Taken: the whole site's photography, and the top-down view as the composition (the phone is the table).

**What the references agree on.** The product is the picture: show the grouping happening, large, and let everything else stay quiet. One structural line, one heavy typographic voice for numbers, one ink colour for what people write. Satisfying motion is about objects landing (tiles, ticks), not decoration.

## Art direction

**Concept: "The pile."** After pens down a pub quiz turns into a heap of paper: a dozen sheets, the same answers spelled a dozen ways. Pens Down shows that heap sorting itself: every team's answer is a strip of paper on the dark table, and strips that say the same thing fall into one pile you can mark with one tap.

**The bold move:** the first screen is the marking moment itself, live. Over the photograph of a team's table seen from above, question 1's answers arrive as a column of paper strips and slide into piles ("Ulaanbaatar" with its misspellings in one, "Beijing" alone), and a stranger can tap the right pile and watch the tick draw. It comes straight from the subject: the twenty minutes of marking is the pain, and the piles are the product's whole answer to it, so the page leads with the thing a host would screenshot.

- **Composition.** The phone is the table, seen from above. Paper objects (strips, the sheet, your own row of the table, the quiz number card) lie on the dark ground; everything else is type on the table. Ownable move: paper strips stacked into piles with a heavy count beside them.
- **Type.** Archivo Black for numbers and names read across a room: question numbers, counts, scores, places, the night's name. It is wide and heavy like the numbers stencilled on quiz sheets and pub scoreboards, and it is no earlier site's face. Archivo (400, 500, 600) for reading and tapping. Scale ratio 1.333 with fluid sizes; display at 4.5 times body on desktop. Details: tabular figures everywhere; display set at -0.03 to -0.05em; question numbers in the sheet's margin at the display weight; answers in 500 weight in ink.
- **Colour story.** Three ramps: stout (the table and the room, near-black warm brown), paper (sheets and strips), biro (what teams write, the ticks, the one button that acts). Tungsten (lamp) appears only in the photographs and the pot's figure. The night is the default; the light theme is the same table under a skylight: paper ground, the photo bands stay night.
- **Imagery.** One shoot by cottonbro studio: four people round a barrel-top pub table, from above, warm low light, faces out of frame. The round table for the first screen and the night's header; the toast for the pot and the final screen. Graded together in CSS (warmer, lower, a little sepia).
- **Motion personality.** Decisive, papery, quick: things slide and land with a soft deceleration (`cubic-bezier(0.16, 1, 0.3, 1)`), ticks draw, nothing bounces except the score landing.
- **Texture and detail.** Paper strips with a single printed blue rule; a 2 px stout bar under the sheet's header; hairline rules between rows; no grain, no icons beyond the tick, the cross and the pen mark.

## Design system

Tokens in `src/tokens.css`: the recipe's names (`--bg`, `--surface`, `--surface-2`, `--fg`, `--fg-muted`, `--line`, `--accent`, `--on-accent`, `--accent-text`, the status pairs and `--focus`) for both themes, plus paper tokens that hold in both themes (`--sheet`, `--on-sheet`, `--ink`, `--rule`, `--tick`, `--cross`). Ramps: stout 950 to 200, paper 50 to 300, biro 200 to 700, lamp 300 and 500. Type steps `--t-xs` to `--t-2xl` and `--t-num` for the large figures. Space on a 4 px scale; radii 4 (paper), 10, 18 and pill; three elevations, all "paper on a table". Motion: `--dur-1` to `--dur-5`, `--ease-out`, `--ease-in-out`, `--ease-in`, `--ease-spring` (a `linear()` spring), and a reduced-motion override.

Components: the pile (`src/ui/pile.ts`), the answer sheet (`src/ui/paper.ts`), the table (`src/ui/table.ts`), the review sheet (`src/ui/sheet.ts`), buttons (one filled biro primary; a tonal secondary; text buttons), steppers, a segmented choice with a sliding paper indicator, the dock (the sticky action area in thumb reach).

## Key screens

Built first, then the rest in their language:

1. **Home, first screen (phone and desktop).** The table photo, the giant question number, the piles falling, one sentence and two actions. Desktop puts the piles on the left at full size and the headline in a right column.
2. **The host marking a question.** The question number large, the piles, the question tabs with a sliding paper indicator, paper teams ticked by hand, and the dock with Back and the next question.
3. **A team's sheet while a round is open.** The paper sheet overlapping the night's photo band, numbers in the margin, answers in ink, and "Hand in round 3" in the dock.

Critique against the references after the first build, from the CI screenshots on phone and desktop:

- **Weaker than Monzo on the phone's top bar.** The brand, the sample pill and two nav items fought for 390px, so "Join a quiz" broke one word a line. Now the nav never wraps, Host a quiz leaves the bar below 560px (the hero carries it), and the pill says only "Sample night".
- **Weaker than FotMob on structure.** A class name shared by the stepper's buttons and the steps of "How a night runs" turned the steps into a one-word column and printed the step numbers on the + and - buttons. Renamed; the steps read as a numbered list again, like FotMob's match timeline.
- **Weaker than Connections on calm.** The sample's stage bar and the dock both stuck to the bottom of the phone and covered the piles being marked. The stage bar now sits under the night's title, in the page, and in the sample the dock sits after the work; in a real night the dock still stays at the thumb.
- **Strips too long on desktop.** A pile stretched to 1000px and its count floated away from it. Piles stop at 38rem, so the count sits beside its strips the way Connections keeps a group's tiles together.
- **Kept:** the first screen is the marking moment itself, the giant question number over the table photo, and ink-blue answers on paper strips. No other screen in the references starts with the product's own core action.

## Motion

| Motion | Trigger | What moves | Duration and curve | Reduced motion |
|---|---|---|---|---|
| First screen entrance | Load | Photo settles from 106%; question number, question, headline, line and actions rise 18 px, staggered 70 ms | 560 to 1100 ms, `--ease-out` | 160 ms fades |
| **The piles fall** (signature) | First screen load; first view of each question while marking | Each strip starts in a column (one row per team, join order, slightly tilted) and slides into its pile; labels and counts fade up after | 820 ms per strip, 55 ms stagger, `--ease-out` | None: piles are simply there |
| A pile marked | Tap a pile | The tick draws as a stroke; the stack lifts 3 px and settles | 300 ms `--ease-in-out`; 320 ms `--ease-out` | Tick appears |
| **Handing in** (signature) | Hand in approved | A blue rule sweeps down the sheet, each line's rule draws, then the sheet lifts and tilts away | 520 ms sweep, 420 ms lift, `--ease-in-out` then `--ease-in` | No movement; the next state appears |
| Phase change | Round opens, pens down, marks sent, finished | The page cross-fades and rises (View Transitions) | 180 ms out, 380 ms in | 120 ms fade |
| Table reorder | Marks arrive | Rows slide from their old place to the new (FLIP), staggered 40 ms | 560 ms `--ease-out` | Rows jump |
| Score lands | A round's marks on a team's phone; the final place | The figure rises and springs into place | 560 ms `--ease-spring` | 160 ms fade |
| Quiz number card | Host's joining screen | The number card is dealt onto the table | 560 ms `--ease-out` | 160 ms fade |
| Selection | Question tabs, prize split, sample steps | A paper indicator slides to the new choice | 340 ms `--ease-out` | Instant |
| Scroll reveals | Sections entering view | Rise 22 px with opacity, staggered by `--i` | 700 ms `--ease-out` | 160 ms fade |
| Sheets and toasts | Open and close | Rise 40 px; toasts rise 16 px | 320 ms `--ease-out` | Fade |

## Imagery

| Photo | Source | Use | Crop |
|---|---|---|---|
| `table-round` | [Pexels 5530168](https://www.pexels.com/photo/photograph-of-a-group-of-friends-holding-their-drinks-5530168/), cottonbro studio | First screen, night header, create and error pages | Focus 55% 60%: the barrel top stays in frame on a phone |
| `table-toast` | [Pexels 5530172](https://www.pexels.com/photo/overhead-shot-of-people-s-hands-doing-a-toast-5530172/), cottonbro studio | The pot band and the finished night | A tall frame, so the phone crop keeps all four glasses |

Same photographer, same table, same light, one CSS grade. Never shown: faces, logos, signs, neon, game-show podiums. Fetched by the "Fetch photos" workflow, credited in `public/photos/CREDITS.md` and the footer.

## Research

| Source | Decision it drives |
|---|---|
| [Paul's Quiz, how to present a pub quiz](https://www.paulsquiz.com/how-to-present-a-pub-quiz) | "A recognisable attempt counts": spellings fold into one pile, and the host decides once per pile |
| [De Andere Quiz on marking time](https://www.deanderequiz.nl/kennisbank/hoe-voorkom-je-lange-wachttijden-tussen-pubquizrondes/) | Marking is the screen to make fastest: one tap per pile, the next question in the dock |
| [Kahoot type answer support page](https://support.kahoot.com/hc/articles/115002308428) | Typed answers stay typed (48 characters, not 20), and "accept other answers" becomes piles |
| [SpeedQuizzing on the App Store](https://apps.apple.com/us/app/speedquizzing/id409839077) | "No undo": a team can change and hand in again until pens down |
| Apple HIG, [Steppers](https://developer.apple.com/design/human-interface-guidelines/steppers) and [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) | Steppers for rounds, questions and players; review sheets from the bottom on phones |
| Material 3, [Segmented buttons](https://m3.material.io/components/segmented-buttons/overview) | The prize split as a three-way segmented choice |
| [Ledger clear signing](https://www.ledger.com/academy/topics/security/what-is-clear-signing) | Every review sheet names what is signed in plain words, the amount in dollars and exact CASH |
| [WAI-ARIA tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) and [toggle button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) | Question tabs; piles as toggle buttons with `aria-pressed` |
| `docs/research/product-design.md` | One primary action per screen in the dock; plain verbs on buttons |

## Phone references

| App | Link | Taken |
|---|---|---|
| NYT Games (Connections) | [App Store](https://apps.apple.com/us/app/nyt-games-word-games-sudoku/id307569751) | Grouping you can watch, solved groups as calm bands, a board that fills the phone |
| FotMob | [App Store](https://apps.apple.com/us/app/fotmob-soccer-live-scores/id488575683) | A league table on a phone: place, name, points, a small delta, your team highlighted |
| Monzo | [App Store](https://apps.apple.com/gb/app/monzo-bank-mobile-banking/id1052238659) | Money in one large figure, split lines below, one filled button at the bottom |

Screenshots of each are kept in the session's working folder for the reviewers, not in the repo.

## Signature interaction

**Marking by piles.** States: piles falling (entrance), unmarked, marked right (tick drawn, count in ink, the top strip's edge inked), focused (ring around the pile), pressed (stack scales to 0.98). Blank answers form a last pile that can't be marked. Paper teams sit below as dashed slips the host ticks by hand. Each question remembers its marks on the host's phone until they're sent.

## Layouts

- **Phone (360 to 500 px), first.** One column with 20 px margins. Night pages: a photo header band, then the console column; the primary action lives in the dock at the bottom, above the safe area. The team's sheet overlaps the header band so the paper sits on the table.
- **Desktop (1280 px).** Home: a two-column first screen (piles left, headline right), bands on a 1200 px grid with 96 px section padding, alternating split, table, full-bleed photo, split and a five-step row. Night pages: the console centred at 760 px (marking at 1100 px), the dock flows inline.

## Components and states

| Component | States |
|---|---|
| Pile | falling, rest, hover (top strip lifts), pressed, focus-visible, marked, blank (not markable), read only |
| Answer sheet | editable, focused line, handed in, sealing (sweep), locked, marked (tick, cross, struck through), left blank |
| Table row | rest, you (paper strip), paper team, gained this round, won |
| Buttons | rest, hover, pressed (0.97), focus-visible, disabled, loading (spinner) |
| Stepper, segmented choice | rest, pressed, selected (sliding indicator), focus-visible |
| Review sheet | open, sending (status words), done, error (nothing sent / may still go through) |
| Night page | loading skeleton, quiz missing, Paseo unreachable, joining, writing, pens down, marking, between rounds, ready to finish, finished, cancelled, broken link |

## Contract

`contracts/PensDown.sol`, no owner. Who can call what:

| Function | Who | Changes |
|---|---|---|
| `create` | anyone (becomes the host) | a new quiz with fixed rounds, questions, entry, split, host key, finish-by |
| `join` | anyone, once per quiz, before the first pens down | adds a team, pulls exactly `entryPerHead × players` CASH |
| `joinPaper` | the host, same window | adds a paper team, pulls the entry from the host |
| `openRound` | the host, after the last round's pens down | opens the next round |
| `handIn` | a joined team, while its round is open | stores the sealed sheet and its commitment (replaceable until pens down) |
| `pensDown` | the host | seals the open round |
| `mark` | the host, rounds in order, once each | adds each team's right answers; a team with no sheet can't score unless it's on paper |
| `finish` | the host, after every round is marked | pays the pot by rank into `owed` (ties share exactly; dust to the first-joined tied team) |
| `cancel` | the host before the first pens down; anyone after finish-by | every team is owed its entry back |
| `withdraw` | anyone owed | pays out with checks-effects-interactions |

**Attacks and how they're stopped:** joining twice (`AlreadyJoined`); handing in for another team (sheets are keyed to `msg.sender`'s team); handing in after pens down (`RoundNotOpen`); a host marking twice or out of order (`AlreadyMarked`, `WrongRound`); a host giving points to a team with no sheet (`NoSheet`); a host walking off with the pot (no path pays the host except a paper team's winnings, and anyone can cancel after finish-by); re-entrancy through the token (owed zeroed before transfer; tested with a re-entering token); dust and the largest entries (pot in `uint256`, payouts sum exactly; fuzz-tested). **Errors to people:** every custom error has a plain sentence in `src/chain/types.ts` `ERROR_WORDS`.

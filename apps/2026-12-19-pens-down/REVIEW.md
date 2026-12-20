# Pens Down: review

The builder's evidence for each bar, then the independent reviewers' verdicts. The builder does not score the site; the scores are the reviewers'.

## Independent review

### Round 1, 20 Dec 2026 (fresh reviewer, general-purpose subagent with the final review prompt; headings demoted to fit this file, words as written)

#### Pens Down: final review (gates 4–6, toy tests, scores)

The live site (https://pens-down-dec19.paseo.li) is blocked from my environment: the proxy refused it with a 403. So this review is based on the CI screenshots (390px phone, light and dark, plus desktop), the README, the hero webps and the source. I edited nothing in the repo.

##### Step 1: first impression, before reading the builder's notes

**What it's for:** running a weekly pub quiz from phones. Each team writes answers on one phone. The host says "pens down" and every sheet locks. The host marks each question by tapping piles of matching answers, scores go to every table, and an entry pot pays the winners.

**Who would use it:** a freelance pub-quiz host first, and team captains second.

**Would I use it?** As a host, yes. The pile-marking idea is the first thing in this series that I can picture someone actually wanting on a Tuesday night. As a player I'm less sure: I'd have to install the Polkadot app at the bar just to join.

**The first thing that looks worse than the reference apps** is the team's marked sheet (`demo-marked`, and the "Round 3 … Marked: 8 of 8" sheet on the home page). It is the payoff screen and it has no ticks. The big "+8 / 8 of 8 right" sits above eight plain lines in blue biro, and nothing on the sheet says right or wrong. NYT Games would never show a solved grid without its colours. This is a bug, not a style choice:
- In `src/ui/paper.ts`, `tickSvg("line-mark")` replaces the default `tick` class, so the SVG's only class is `line-mark`.
- `style.css:169` styles `.line-mark.tick`, which never matches. The path has `fill: none` and no stroke, so it is invisible. Crosses are invisible for the same reason.
- Screen readers hear "right" from the hidden `sr-only` text, but sighted users see nothing.
- The README's "Every team's phone then shows its ticks" is false in the shipped build. The `marked-phone-dark.webp` hero shows the bare sheet.

Close behind it:
- **Join by number** (`join-number`, phone and desktop): this is the screen most players will land on, and it has no title. The "Quiz number" label is hidden under the fixed top bar, colliding with the "Pens Down" wordmark. The placeholder "12" is set in heavy grey and reads like a typed value. A blue focus-style outline wraps the bottom of the whole section. `screens/mine.ts` has no page head to clear the fixed bar.
- **Final standings** (`demo-final`): the winner's name breaks as "Les / Quizerable / s", with a lone "s" on its own line, on the row the night ends on.

##### Step 3: gates and checks

**Gate 4, phone first: FAIL.** The art direction is real: the pub-table photography, the Archivo Black numerals, a sheet that looks like paper, and a hand-in bottom sheet that would sit comfortably next to Monzo. On the home page, "Host a quiz night" is in thumb reach (about y=793 of 844). But the working screens don't hold up next to FotMob or Monzo:
- **Actions below the fold:** in every sample screen the primary action is below the fold. "Hand in round 3" is at y≈1097, "Pens down" at about 1055, "Open round 1" at about 1066 and "Question 2" at about 1169. The sticky `.dock` is turned off on the demo route (`style.css:411`), and the sample is the only flow a stranger can see.
- **Clipped controls:**
  - The stage bar has seven tabs, but only six fit at 390px. "Paid" is cut off with no scroll hint. On `demo-final` the selected tab sits off-screen as a white sliver, and "Scores" is clipped against the right edge on `demo-marked`.
  - The question strip on `demo-marking` shows chips 1–7 of 8. Chip 8 is scrolled out of sight with the scrollbar hidden, and the selected chip is near-white on cream, so you can barely see which one is selected.
- **Squeezed header and meta line:** on every sample screen the "Pens Down" wordmark wraps onto two lines. The meta line wraps with an orphan "•" starting the second line ("• $44 in the pot").
- **Lists as heavy boxes, not rows:** standings and the "Wait" list are columns of filled rounded boxes. Names wrap unevenly ("Quiz Team / Aguilera", "Universally / Challenged") and the "You" row is a raised box of a different width. FotMob does the same table as clean hairline rows.
- **Redundancy on the marking screen:** each pile says its answer twice: "Ulaanbaatar" on the paper strip, then "Ulaanbaatar" again as a caption under it. Its count ("4") floats far to the right, detached from the pile. "1" set huge sits next to "Question 1", which is decorative numbering.

**Gate 5, chat in the app: FAIL.** There is no `proof/app-chat.*`, and REVIEW.md says "Not yet proven". The chat isn't central either:
- The landing page introduces it as "**Or** answer from the quiz's room in Chats", an alternative.
- That section shows four command chips ("4 Ulaanbaatar", "hand in"), not the room.
- No screen sends people to Chats at the moment it matters.

A worker exists (`src/worker/`), but nobody has shown it running.

**Gate 6, explained: PASS (narrowly).**
- The README's "Why it's useful" is concrete: one minute instead of ten, no copying, scores on every phone, a pot that pays itself out, paper teams. "Mark a quiz round in a minute." with a live pile above it tells a host what this is in ten seconds.
- The hero shots are the real product, but they are poorly cropped. `sheet-phone-dark` starts with "$44 in the pot" sliced off the top edge. `marking-phone-dark` starts mid-page with no app context.
- `marked-phone-dark` shows the tickless sheet, which undercuts the caption "The marks land on the team's phone".
- There is no shot of the chat.
- A player who arrives with a number gets only a small "Join a quiz" text link in the corner of the first screen.

**The owner's Fair Shake points:**

| Point | Fixed? | Why |
|---|---|---|
| UI on mobile | **Not yet** | Much better direction than Fair Shake, but the payoff screen is broken (no ticks), the join screen is broken, there are mid-word wraps, controls are clipped, and actions sit below the fold. |
| Real purpose | **Yes** | A weekly, researched pain (5–10 minutes of marking per round, arguments over spelling, a cash pot), and pile-marking answers it directly. |
| Chat integration | **No** | No proof, and the chat is framed as "Or". |
| Hero screenshots | **Partly** | They are real, but the crops are poor, one shows the bug, and none shows the chat. |
| Why it's useful | **Yes** | The README and landing page say it plainly, with real numbers. |
| Creativity | **Yes** | A new `live-game` shape. Answers grouped into tappable piles is a genuinely original signature interaction. |

**The eight toy tests:**
- **Pass:** 1 (the contract enforces pens down, the split and the pot), 2 (a host plus teams), 3 (CASH moves and sealed sheets matter), 5 (Damerau-Levenshtein grouping and payouts, property-tested), 6 (it's weekly) and 7 (not a template).
- **Fail on evidence: 4, the demo is the product.** Every screenshot of the core moment is the sample night. REVIEW.md "Untested" lists every in-app write (create, join with the CASH approval, handIn, pensDown, mark, finish, withdraw), sealing between real keys, and the statement store. Only a dev-key smoke round on Paseo has run.
- **Fail on evidence: 8, it ignores the app.** The chat, notifications and the app's storage are all unproven inside the app.

##### Step 4: scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 3 | The host's story is clear in ten seconds. The player's path (the most common visitor) is a corner link leading to a broken join screen. In the sample, the screens switch between Dev's, Priya's, Ben's and Tom's phones in one tab bar. |
| Visual craft | 2 | Strong type and photography, but: invisible ticks on the payoff sheet, "Quizerable s", the label under the header on join, a two-line wordmark, an orphan bullet, clipped tabs and chips, wrapping filled-box rows. |
| Interaction quality | 3 | The hand-in bottom sheet names the blanks, who can read the sheet and the cost. Piles tap. But in the sample every primary action is below the fold, question 8 and the "Paid" stage are hidden, and "Cancel the night" sits right beside "Open round 1". |
| Accessibility | 3 | Axe is clean, targets are 44px and right/wrong is in sr-only text. But sighted users get no visual mark, the join label is hidden, and many meta lines are 12–13px ("Also written…", "4 players", "Tap the right pile."). |
| Performance | 3 | Responsive avif/webp at 640/1024/1600 with lazy loading. The bundle carries viem plus polkadot-api and was never measured. At 0ms the first frame is a grey blur with only "Tap the right pile." showing. |
| Robustness | 3 | 103 unit and property tests, 73 Foundry tests with fuzz and attack cases, a deploy smoke round and a broken-link page. Nothing has run from a real phone in the app. |
| Depth of Polkadot use | 3 | The design is load-bearing: a contract for pens down and the split, CASH entry and payout, XChaCha-sealed sheets, statement-store presence. Two of the four areas (statements, app) and the batched CASH approval were never exercised. |
| App integration | 2 | A worker with team and host rooms is written, but there is no capture. The chat is presented as an optional "Or". |

##### Step 5: the three changes that would most improve it

1. **Prove the app and make the chat the main path.**
   - Run one real night: a host phone and two team phones in the Polkadot app. Join with a CASH approval, then answer `4 Ulaanbaatar` and `hand in` in the team's room. Pens down, mark, collect.
   - Save the capture to `proof/app-chat.*` and fill in "In-app proof".
   - Replace the home page's four command chips with a screenshot of that room.
   - After joining, send captains to Chats ("Continue in Chats"), not "Or".

   This is what clears gate 5 and toy tests 4 and 8.
2. **Fix the visible bugs on the core screens, then re-shoot the heroes.**
   - **Ticks:** pass `tickSvg("line-mark tick")` and `crossSvg("line-mark cross")`, or style `.line.right .line-mark`.
   - **Join screen:** give it a page head that clears the fixed bar, a "Join a quiz" title, and a lighter placeholder.
   - **Names:** stop names breaking mid-word in standings; let the name column take the space.
   - **Wordmark and meta line:** stop the wordmark wrapping and remove the orphan meta bullet.
   - **Stage tabs:** show all seven and keep the selected one in view.
   - **Question chips:** show all eight chips, or fade the edge so it's clear the row scrolls.
3. **Recompose the working screens for the thumb.**
   - Keep the sticky dock on in the sample too, so "Hand in", "Pens down" and "Question 2" are always in reach.
   - Turn the standings and live lists into FotMob-style hairline rows, not stacked filled boxes.
   - Say each pile's answer once, with its count attached.
   - Give players a front door on the first screen: a "Got a quiz number?" field next to "Host a quiz night".

Verdict: not yet: Gate 4 (phone first) and Gate 5 (no in-app chat proof, chat framed as optional) fail; toy tests 4 and 8 are unproven; scores under 4: visual craft 2, app integration 2, product clarity 3, interaction quality 3, accessibility 3, performance 3, robustness 3, depth of Polkadot use 3.


## Design review

### Round 1, 20 Dec 2026 (fresh reviewer, general-purpose subagent with the design review prompt; headings demoted to fit this file, words as written)

#### Design review: Pens Down (2026-12-19), gate 8

The live site (pens-down-dec19.paseo.li) is blocked from my environment (the proxy returned 403), so I judged from the CI screenshots, the motion filmstrips and the three reference app pages. I also read `DESIGN.md`, `style.css` and a few UI modules to confirm causes. I edited nothing.

##### Step 1: first impression

**The idea in one sentence:** a pub quiz's answer sheets shown as paper on a dark barrel-top table, where every team's spelling of an answer slides into one pile that the host marks with one tap.

**Template or another product?** Not the first screen. A giant "1", "Capital of Mongolia?" and stacked answer strips over a top-down pub table is ownable, and it comes from the subject. After that the product turns generic:
- Below the hero, the home page is a headline, a paragraph and an object, four times over.
- The night screens (Before, Join, Wait, Scores, the host form) are cream lists of rounded rows plus a big blue button. They could belong to any booking or admin tool.

**The single weakest screen:** `join-number` (phone and desktop, both themes). It is visibly broken:
- the "Quiz number" label sits under the fixed top bar, with only "Qui…" showing behind the logo;
- the input's top edge is cut off;
- there is no heading;
- a stray 2px blue rule runs across the whole viewport at about y=447 (phone) and y=390 (desktop);
- the bottom half of the screen is empty.

This is where every player who arrives with a number lands.

Among the screens that do work, the weakest is `demo-final`, which should be the climax of the night:
- the winner's row breaks "Les Quizerable / s" mid-word;
- the selected "Paid" tab is scrolled off the right edge, so all that shows is a white sliver;
- the moment itself is "1st" in black type over a list.

**What would a designer screenshot and send to a friend?** Possibly the hero's pile frame from `motion-home` at 300ms: three blank strips fanned under "Ulaanbaatar", about to collapse into a stack. That is the only candidate, and it lands at half strength. Once settled, the strips read as **Material text fields** (a white box with a pale blue underline stopping at 60% width), not as paper. The counts "4" and "1" also float 50px (phone) to 60px (desktop) away from their piles. Nothing else in the product would get sent.

##### Step 2: does it deliver the team's intent?

Partly, and only on the first screen.

**What they deliver**
- **"The pile" concept and the bold move.** They are real on the home hero and on the host's marking screen. The `motion-home` strip shows the strips dealing in and stacking (150 to 600ms), then the headline rising, then the actions. That is genuine entrance choreography, and the best thing here.
- **Imagery.** As promised: one cottonbro shoot, two frames, one grade.

**What they don't deliver**
- **"The phone is the table, seen from above; paper objects lie on the dark ground."** True only of the hero. Light theme is the default in half the captures, and there every night screen is cream rows on a cream page. The table and the paper vanish.
- **Ticks that draw "about 300ms, the weight of a tick" (from Things).** On `demo-marked`, Priya's sheet says "8 of 8 right" and shows **no marks on any line**, in every theme, on phone and desktop. In `ui/paper.ts`, the code calls `tickSvg("line-mark")`, which gives the SVG the class `line-mark` only. The CSS colours `.line-mark.tick`, so the stroke is never set. The signature moment's landing is invisible.
- **"The team's sheet overlaps the header band so the paper sits on the table."** On `demo-sheet`, the opaque tab bar cuts off the top of "Round 3", so it reads as a clipping bug, not paper on a table.
- **"Selection: a paper indicator slides to the new choice."**
  - On the phone marking screen the question strip shows 1 to 7. Question 8 is cut off with no sign the strip scrolls.
  - In light theme the selected "1" is white on near-white and barely visible.
- **"Nav never wraps" (their own critique).** The wordmark "Pens Down" wraps to two lines on every night screen on the phone.
- **"Decisive, never a dashboard."** On desktop, the night pages put a 7-tab bar across 1280px with "Nothing here is saved. This is Dev's phone." on the left. It reads as an admin console.
- **Desktop "split, table, full-bleed photo, split, five-step row" on a 1200 grid.**
  - In the scoreboard section the phone mock drops below the left column, leaving about 500px of empty space beside it.
  - In "How a night runs", the step titles sit on three different baselines ("Teams join" about 8px high, "Each round" about 9px low).

##### Step 3: hard fails

1. **Banned first screen, or 30+ words above the fold on a phone: yes.** There is no eyebrow and no framed screenshot, but the first 844px of the phone home holds about 45 words: nav 5, "Capital of Mongolia?" 3, strip and pile labels 4, "Also written: Ulan Bator, ulaanbaatar" 5, "Tap the right pile." 4, headline 7, "One phone per team. You mark piles, not sheets." 9, two buttons 8.
2. **No photography or illustration: no.** Two Pexels frames by cottonbro, credited.
3. **Nothing animates on load or on the main interaction, or it rebuilds without a transition: no.** The piles deal on load (`motion-home`), the marking view replays them, phases use View Transitions and the table uses FLIP. Caveat: the night screens' entrance is a whole-page fade from a grey wash (frame 0 of every `motion-demo-*` strip). And the marked sheet lands with no ticks at all.
4. **Value section of equal bordered cards: no.** "How a night runs" is a numbered, borderless list of steps.
5. **One accent on cream: no, narrowly.**
   - Every screen has a dark stout or photo band, and the pot figure brings in amber.
   - But in light theme every working surface below the header (Before, Join, Wait, Write, Mark, Scores, the host form) is cream, with biro blue as the only hue. It is one step away.
6. **Stock photos that don't belong together, or a sliver crop on the phone: no.** One shoot, one grade. The phone crops keep the barrel top and the glasses.
7. **A screen I would call a template: yes.**
   - `host-form`: a stock form with a browser-default `<select>` chevron, stepper boxes, and "Winner takes all" wrapping to two lines inside the segmented control on the phone.
   - `demo-join` and `demo-start`: an input, a stepper and a blue button, or four equal rounded rows.
   - `join-number`: broken, as above.
8. **Stock AI design habits: yes.**
   - **Tilted device.** Home, "Every table has its score…" section: Priya's phone screenshot sits in a dark device frame with `transform: rotate(-2deg)` and a large shadow (`.phone-shot img`, style.css line 493). The art direction gives no reason for it.
   - **Two-beat / "not X, Y" headline copy.** Home hero: "One phone per team. You mark piles, not sheets."
   - **The section kit.** Home below the hero, on the phone: "Pens down locks every sheet at once." + paragraph + object, then "Every table has its score…" + paragraph + object, then "The pot pays itself out." + paragraph + object, then "Or answer from the quiz's room in Chats." + paragraph + object. That is four sections in a row with one structure. On desktop, three of them are the same text-left, object-right split.
   - **Three-item copy rhythm.** Home: "No whiteboard, no totals added wrong, no shouting the scores over the music."
   - **Coloured glow (minor).** Every primary button carries a blue-tinted drop shadow (`0 10px 22px -12px oklch(40% 0.2 265 / 0.8)`), which reads as a glow under "Host a quiz night", "Pens down" and "Collect $30.80".
   - **Borderline eyebrow.** "Nothing here is saved. This is Dev's phone." is a small muted line sitting above the night's tab bar on every demo screen.

##### Step 4: scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | "The pile" is a real idea from the subject and is visible on the home hero and the Mark screen. It disappears everywhere else: the Write sheet is a white card, Scores and Final are lists, and the light theme loses the table. |
| Composition and layout | 2 | Home is the section kit four times. The desktop scoreboard leaves about 500px of empty space beside the phone mock. Step titles sit on mismatched baselines. The phone tab strip overflows ("Scores" cut on Marked, "Paid" off-screen on Final). The "You" row in the table is indented about 8px more than the other rows. |
| Typography | 3 | Archivo Black has a voice, and the big figures ("1", "+8", "$44", "4 of 5") are the best type on the site. But every heading is the same face at the same weight, so hierarchy is size alone. The home paragraphs run 60 to 80 words. Meta text such as "Also written: …" and "Sofa So Good" is about 12px grey on a photo or on cream. |
| Colour and tone | 3 | The stout, paper and biro ramps exist, and the dark mode is lit, not inverted (the paper stays cream on brown). But the light theme is cream plus blue on every working screen, and the lamp ramp appears in exactly one place (the pot figure and the payouts). |
| Imagery | 3 | One shoot, one grade, sensible crops. But only two frames are repeated on every page, under a heavy scrim that turns them into murky brown texture. The photos never carry a moment (for example, the toast at the end of the night). |
| Motion | 3 | The hero's pile deal is genuinely choreographed. Elsewhere, screens fade the whole page up from a grey wash. The signature landing on `demo-marked` has no ticks because of the CSS class bug. I couldn't verify the hand-in sweep from the evidence. |
| Craft and polish | 2 | The join-number page is broken, "Les Quizerable / s" splits mid-word, the wordmark wraps, tabs are clipped, ticks are missing, the select is browser-default, "Paid in CASH" is in caps, and the sheet top is clipped under the tab bar. |
| Distinctiveness | 3 | The first screen couldn't be swapped with another daily site, and the bold move exists. But it lands at half strength (the strips read as text fields), and everything after the hero could carry any logo. |

##### Step 5: the five changes that would most improve it

1. **Fix the breakages before any styling.**
   - **`join-number`:** stop the autofocus scroll and remove the stray focus outline on `main`. Compose the screen like the others: the photo band, "Join a quiz" as the night title, and a quiz-number card styled like the host's dealt `code-num` card, with the input inside it.
   - **Phone tab strip:**
     - Option A: replace the 7-tab strip with "Step 5 of 7: Mark", with previous and next arrows and a sliding paper indicator.
     - Option B: keep the strip, but scroll the selected tab into view and fade the edge to show it scrolls.
   - **Wordmark:** add `white-space: nowrap` to the brand.
   - **Final table:** stop the mid-word break by letting the name wrap to two lines and moving the payout under the name.
   - **Ticks:** have `tickSvg` add the `tick` class to the one passed in, so `.line-mark.tick` matches. Then draw the eight ticks down Priya's sheet with a 60ms stagger before "+8" springs in. That is the signature landing they specified.

2. **Make the strips paper, and the piles the hero.**
   - Drop the input-field look (white rectangle plus a 60%-width blue underline).
   - Each strip becomes a torn-free paper slip: the printed blue rule runs edge to edge, with a faint margin column carrying the team's table number.
   - Fan the stack 2 to 4px per sheet so the alternate spellings ("Ulan Bator", "ulaanbaatar") peek out from under the top slip. This replaces the "Also written" text line.
   - Set the count flush against the stack's right edge at the strip's cap height.
   - On desktop, scale the piles to about 60% of the hero width so the marking moment dominates instead of sharing the screen with the headline.

3. **Cut the hero to 30 words or fewer and lose the two-beat line.**
   - Remove "Also written: …" (shown by the fanned slips instead), "Tap the right pile." and "One phone per team. You mark piles, not sheets."
   - Keep "Mark a quiz round in a minute.", one filled "Host a quiz night" button and a text link "Try the sample night".
   - Teach the tap with motion: after the deal, a ghost tick draws on the Ulaanbaatar pile at 1.2s.

4. **Recompose the home page below the hero and drop the tilted phone.** Give each section its own structure:
   - **"Pens down":** a full-width row of five or six team sheets, with one blue rule sweeping across all of them at once as they lock. This is the hand-in sweep, played as an illustration.
   - **The score:** the table at full width as the object, reordering with its FLIP when scrolled into view. Show Priya's screen flat and cropped to the "+8, 2nd with 20" moment, with no device frame and no rotation.
   - **The pot:** keep it as the one full-bleed dark band, and give it the toast frame un-scrimmed at the top.
   - **The Chats section:** set it as an actual chat transcript, not chips beside captions.
   - **"How a night runs":** align the five step titles to one baseline.
   - Remove the blue glow from the primary button.
   - Cut each paragraph to 35 words or fewer.

5. **Give the night screens the table and an ending.**
   - Make the night (stout) theme the product's default inside a night, as the art direction says. Then Before, Wait and Scores sit on the dark table, with paper only for paper objects (the sheet, the quiz card, your own row).
   - Turn `demo-final` into the climax: the toast photo full-bleed, the winning team's name in Archivo Black at the `--t-num` size in lamp-300, the pot figure rolling up to $30.80, then "Collect $30.80".
   - Restyle the host form's `<select>` and segmented control in the paper language, so the host's first screen doesn't read as a stock form.

Verdict: fail: hard fails 1 (about 45 words above the fold on the phone), 7 (host form, join and join-number read as template, and join-number is broken) and 8 (tilted device, two-beat hero line, section kit, rule-of-three copy, coloured button glow); criteria under 4: concept and art direction 3, composition and layout 2, typography 3, colour and tone 3, imagery 3, motion 3, craft and polish 2, distinctiveness 3.


## Changes since round 1

- Ticks and crosses now show on every marked sheet, drawn one line after another (the class bug both reviewers found).
- Join a quiz has its own page head over the toast photo, a title and a lighter placeholder; no stray focus outline on the page.
- The wordmark never wraps, the meta line has no orphan bullets, all seven sample stages and all eight question chips fit at 390px, and the selected chip and split read clearly in both themes.
- Standings and the teams list are hairline rows; your own team is the one paper strip; a payout sits under the team's name, so names no longer break.
- Piles say each answer once (on the slip), with the count beside the stack; slips are paper with the sheet's margin line and an edge-to-edge rule.
- The first screen is down to about 27 words: no lede, no "Also written" and no hint text; a faint tick draws itself on the right pile once to show what a tap does.
- The home page: shorter paragraphs, no three-part copy, the score band leads with its heading then the table and a flat, untilted phone screenshot side by side, the Chats band is the team's room as a conversation in the worker's own words, and its heading no longer says "Or".
- A night always sits on the dark table; the final is the toast photo with the place in lamp light; "Cancel the night" moved away from "Open round 1"; no coloured glow under buttons; the host form's select and split control are drawn in the site's own style ("All to 1st").

## In-app proof

Not yet proven. The worker is published at `https://worker.pens-down-dec19.paseo/worker.js`; the owner's capture of the team's room in Chats goes in `proof/app-chat.*`.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (Dev, who hosts the Tuesday quiz at The Wheatsheaf on paper sheets, and the six captains; 31 dated, sourced complaints).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (paper sheets, SpeedQuizzing, Kahoot, Kwizzbit, and a Google Form in "Beats the obvious alternative").
3. Original: `site.json` `originality` (shape `live-game`, first use), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (NYT Games, FotMob, Monzo), the 390px screenshots in Quality checks, `public/hero/*-phone*.webp` from the sample night.
5. Chat in the Polkadot app: the worker (`src/worker/`) and "In-app proof" above; not yet proven.
6. README and hero screenshots: `README.md` ("Why it's useful", "How it works", "Why Polkadot", "For developers"), six hero shots in `public/hero/`, the landing page's phone screenshot in the scores band, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (round 2: Verdict: build) and "Independent review" above.
8. Design reviewed: "Design review" above.

## Minimums

- **Useful:** the pitch and the scenario in `PRODUCT.md` (The Wheatsheaf on a Tuesday, six teams, $44 pot, Les Quizerables first, a tie for second shared to the cent, a paper team, a late hand-in). The sample night (`src/demo.ts`) plays that night on the in-memory chain with real sealing.
- **Deep:** `algorithm` (grouping answers into piles: normalising case, accents, articles and spaces, then a bounded Damerau-Levenshtein chain so every spelling of one answer lands in one pile; payouts by place with ties shared and the remainder to the first-joined; both property-tested), `crypto` (each sheet sealed with X25519, HKDF and XChaCha20-Poly1305 to the host's key and the team's own, plus a keccak commitment on chain), `multiparty` (host, teams on phones, paper teams, all reading one night), `realtime` (statement store signals for who handed in, lines written and a phone that left the sheet).
- **Stack-deep:** `contracts`, `assets`, `statements`, `app`; see "Stack depth".
- **Technical:** 103 unit and property tests (`npm test`, fast-check for piles, payouts, money words, names and chat parsing), 73 Foundry tests including a fuzz test that payouts add up to the pot and six attack tests, a smoke round on Paseo after deploy.
- **Native:** the product chat (`src/worker/`): a room per team and one for the host; teams write `4 Ulaanbaatar`, `4 -`, `sheet` and `hand in`; the host gets the count coming in, pens down by number and the final summary; numbered options for every next step; notifications when a round opens and at pens down. Also the app's account, its username on the join form, its storage for drafts and the sealing seed, its theme, and CASH paid from the app.
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "When I say pens down, every table's sheet stops at the same moment, and nobody can change the split after they've seen the scores, me included."
- The flow: `create` fixes rounds, questions, entry, split and finish-by; `join` and `joinPaper` take the entry; `openRound`, `handIn` (sealed sheet and commitment), `pensDown`, `mark` (one bit per question per team, refusing points to an app team with no sheet), `finish` (pays by the split, ties shared) and `cancel` and `withdraw`.
- The removal test: with a server in its place, the host could take a sheet after pens down or change the split at 9:55, and someone has to run the server every Tuesday.

**Assets (CASH)**
- The person's words: "I pay $8 for our four at the door from my phone, and if we win, the $30.80 comes back to my phone before the last bus."
- The flow: the entry is approved and pulled in one batched approval (`Assets.approve_transfer` with `Revive.call`); the pot sits in the contract; `finish` credits each winner and `withdraw` pays out; a cancelled night credits every entry back.
- The removal test: without it, the pot is coins in a pint glass and someone works out a three-way split on a beer mat.

**Statements (statement store)**
- The person's words: "I can see who's handed in and that The Mitochondria are on 7 of 8, so I know when to call pens down."
- The flow: each phone publishes its latest state on `pens-down/v1/live/<quiz>` (handed in, lines written, left the sheet for n seconds); the host's screen subscribes; nothing in it is an answer.
- The removal test: without it, the host walks round the tables asking who's done.

**App (the Polkadot app as host)**
- The person's words: "I answered round 4 from our room in Chats without opening anything else, and it told me when the round opened."
- The flow: the worker on each phone reads the night, posts each event once, takes answers into the same draft the page shows, seals and hands in, and tells the host the count and when everything is in.
- The removal test: without it, every team needs the page open in a browser tab all night.

## Invariants

| Promise | Test |
|---|---|
| No sheet goes in after pens down, and only a team's own | Foundry `test_attack_handInAfterPensDown`, `test_attack_handInForAnotherTeam`, `test_handIn_revertsBeforeAnyRound` |
| Rounds are marked in order, once, and an app team with no sheet scores nothing | Foundry `test_attack_markOutOfOrder`, `test_attack_markTwice`, `test_attack_hostGivesNoSheetTeamPoints`; `src/chain/fake.test.ts` "NoSheet: an app team that handed in nothing can't score, a paper team can" |
| Payouts always add up to exactly the pot, ties shared | Foundry `testFuzz_payoutsAddUpToPot`, `test_payout_tieForSecond`, `test_payout_dustGoesToFirstJoinedTiedTeam`; `src/domain/score.test.ts` "the payouts always add up to exactly the pot", "payouts match the contract's finish exactly" |
| Every entry comes back if the night is cancelled | Foundry `test_cancel_hostBeforeAnyRoundRefundsEveryone`, `test_cancel_anyoneAfterDeadlineBothSides`, `test_paper_refundOnCancelGoesToHost` |
| Only the team and the host can read a sheet | `src/domain/seal.test.ts` "the host and the team both open what the team sealed, for any keys and answers", "the wrong round, quiz or key opens nothing", "flipping any bit of any byte makes the sheet unreadable" |
| Every spelling of one answer is in one pile, whatever order the sheets came in | `src/domain/answers.test.ts` "every answer is in exactly one pile", "the piles don't depend on the order the sheets arrive in", "all seven spellings of Ulaanbaatar in one pile" |
| Each chat post goes out once, and a stale number can't act | `src/worker/logic.test.ts` "first sight posts only what still matters; later each event goes once; a restart repeats nothing", "a number means what the room showed, checked against the quiz as it is now" |
| What a team types never crashes the parser | `src/domain/chat.test.ts` "parsing never throws, and every answer is in range, trimmed and short enough" |
| Money survives the words people type | `src/domain/money.test.ts` "whatever is shown parses back to the same amount" |
| Withdrawing can't pay twice, even through the token | Foundry `test_attack_withdrawTwice`, `test_attack_reentrancyThroughToken` |

## Musts

- Architecture: `src/domain` pure and shared by page and worker, `src/chain` one adapter per capability with timeouts plus an in-memory fake, `src/ui`, `src/screens`, `src/worker`; TypeScript strict. Done.
- Money in `bigint` with CASH's 6 decimals; dollars shown with symbol, cents only when there are some. Done (`src/domain/money.ts`).
- Demo mode on the fake chain with the scenario's names, real sealing, seven moments reachable by links. Done.
- `quality.json`: twelve states (home, seven sample moments, hand-in, host form, join by number, broken link). Done; axe and overflow clean on phone and desktop in light and dark since commit `af246ee`.
- Interaction: in-page sheets that name the outcome, no `window.confirm`, transform and opacity motion only, reduced motion honoured, 44px targets. Done.
- Transaction UX: each sheet says what the call does, what it costs and who can read what; status words through approval and sending. Done.
- Contract: no owner or admin, 23 custom errors mapped to words, events for every change, bounded loops (24 teams, 16 questions), views listed in `ECOSYSTEM.md`. Done; deployed with a smoke round.
- Listing: README row, `ECOSYSTEM.md` row, `docs/ideas.md` row. Done.
- Never Unbounded: Archivo Black and Archivo. Done.
- Worker code is ASCII only: regexes with accented letters and dashes use `\u` escapes. Done.
- **Fixed during the build:** non-ASCII bytes in the worker bundle; a class name shared by the stepper buttons and the steps list (the steps collapsed to one word a line on phones and the step counter printed on the + and - buttons); the "On paper" label picking up the paper sheet's styles; the sample's stage bar and dock covering the piles; the top bar wrapping on phones; header text contrast on light pages; tabs and stage links with the wrong ARIA attributes; pile buttons whose spoken names didn't match their text; a page opening scrolled to the bottom; the hand-in button still saying "Hand in" after the sheet was in.

## Polish

Checked live on Paseo (pens-down-dec19.paseo.li) through the dot.li browser bar, signed out, in a 500px phone window, light theme: the home page's piles mark on a tap ("4 teams get the point"), the sample sheet takes an answer, the hand-in sheet names the blanks, who can read it and the cost, and the sheet then shows "Handed in". The Quality checks run adds 390px and desktop shots in light and dark.

- **First screen:** the marking moment itself: question 1 large over the pub table photo, the Ulaanbaatar pile of four and Beijing alone, tappable, then "Mark a quiz round in a minute." with Host a quiz night and Try the sample night.
- **Real content everywhere:** the sample is the PRODUCT.md night (Dev, Priya, Tom, Hannah, Kwame, Rosa on paper, Ben); empty states say what will appear.
- **Numbers:** "4 of 5" handed in, "Writing, 7 of 8", "+8" and "2nd with 20", "$30.80", plural forms, "1 team".
- **Copy:** buttons say what happens ("Hand in round 3", "Open round 4", "Join and pay"); sheets say who can read answers and what it costs.
- **Dark mode:** its own palette in `src/tokens.css`, the default for a pub at night; light is the paper ground.
- **Edges:** a broken link has its own page; a browser visitor sees why joining needs the app and is offered the sample.

## Adversarial

- **Copying the next table:** sheets are sealed on the phone; the chain and the other tables see ciphertext only.
- **Handing in after the answer is read out:** the contract refuses any sheet after pens down.
- **A host changing the prize after seeing the scores:** the split is fixed at `create`; `finish` pays by it and nothing else.
- **A host giving points to a team that wrote nothing:** refused for app teams (`NoSheet`); paper teams are ticked by hand, as on paper.
- **A host who disappears with the pot:** after the finish-by time anyone can cancel, and every entry goes back.
- **Googling on a second phone:** not stopped, and the site says so; the host sees when a team's sheet was left for another app during a round.
- **Acting twice or late from the chat:** options carry the quiz and round and are checked against the night as it is now.

## Untested

Not yet run in the app:
- the product chat in Chats (a team's room and the host's room), numbered options and typed answers;
- signing `create`, `join` with the batched CASH approval, `handIn`, `pensDown`, `mark`, `finish` and `withdraw` from the app;
- sealing between two real accounts' keys from the app's storage;
- the statement store signals between two phones;
- notifications when a round opens and at pens down, the username on the join form, host storage for drafts, the theme, and opening the night inside the app.

The contract itself is tested on Paseo Asset Hub by the smoke round after each deploy (a full round, marking and withdraw).

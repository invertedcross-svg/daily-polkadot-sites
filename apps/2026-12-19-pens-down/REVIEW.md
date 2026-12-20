# Pens Down: review

The builder's evidence for each bar, then the independent reviewers' verdicts. The builder does not score the site; the scores are the reviewers'.

## Independent review

### Round 3, 20 Dec 2026 (fresh reviewer, after the round 2 fixes; the last round the recipe allows; headings demoted to fit this file, words as written)

#### Pens Down: final review (gates 4–6, toy tests, scores)

I could not reach the live site from here: the proxy refused `pens-down-dec19.paseo.li` with a 403. Everything below comes from the CI screenshots (390px, light and dark), the hero webps, the README, the docs and the source.

##### Step 1: first impression, written before reading the builder's notes

**What it's for:** running a pub quiz from phones. Each table writes its answers on one phone. The host calls "pens down", sees every spelling of an answer grouped into one pile and taps the right piles to mark the round. The scores then reach every table, and the entry pot pays out to the winners.

**Who would use it:** the person who runs a weekly pub quiz (Dev at The Wheatsheaf), and one captain per table.

**Would I?** If I hosted a quiz, the marking-by-piles screen is the first thing in any of these daily sites I'd want to try. As a player, I'd balk at needing the Polkadot app at the table. I'd also notice that most pubs ask you to put your phone *away* during a quiz. The site admits this in "What it can't do", but it doesn't solve it.

**First thing that looks worse than the reference apps:** the home page.
- The first screen puts two white slips over a dimmed, busy photo. The "4" and "1" next to them have no label, so a stranger doesn't know they're team counts or that the slips can be tapped.
- The giant "1" is jammed right under the top bar.
- Below that is a 6,228px marketing page with:
  - a tilted paper sheet;
  - a framed "phone" whose text is about 10px and whose last row ("Agatha Quiztie") is cut off;
  - a hand-drawn chat mock;
  - a beige "What it can't do" box;
  - two stacked full-width buttons.

NYT Games, FotMob and Monzo show app screens. This shows a landing page about an app.

The night screens are a different story:
- Sheet, Wait, Mark and Scores are clean.
- Rows are hairline lists with big numerals.
- The main button is docked at the bottom.

They are close to FotMob-level.

##### Step 3: gates and checks

**Gate 4, phone first: fail, narrowly.**
- **What passes:** the night screens (demo-sheet, demo-live, demo-marking, demo-marked, demo-final) would sit comfortably next to FotMob, and their main action is docked in thumb reach. The home page's first-screen buttons are at about y=795, also in reach.
- **What fails:**
  - **Card in a card:** the host form (host-form) is a paper card holding bordered stepper boxes and a bordered segmented control.
  - **Decoration that carries no information:** the tilted paper motif repeats everywhere (the join-number card, the tilted "1" sticker on demo-start, the tilted Round 3 sheet on home).
  - **The framed phone on home** is a picture of a screen you can't read at phone size.
  - **Mixed themes:** in light mode the home page is cream, but every night screen is forced dark (the light and dark captures are near-identical). Tapping "Try the sample night" flips the whole app from cream to black.
  - **The main action dead-ends in a browser:** "Host a quiz night" leads to a form with **no submit button** outside the app. `create.ts` only renders the dock when `inHost` is true, so a stranger fills in six fields for nothing.

**Gate 5, chat in the app: fail.**
- There is no proof. REVIEW.md "In-app proof" says "Not yet proven", and "Untested" lists the chat, every signed call, sealing between real accounts, statement-store signals and notifications as never run in the app.
- What a stranger sees of the chat is a CSS mock on the home page. The sample night never shows a room.
- The worker's rooms are plain text with "Reply with a number" options, not buttons.
- Joining and paying the entry can't be done in chat; a room only appears after joining on the page.
- The host is told to "Finish the night on the quiz page to pay out the pot". So the chat is a side channel for answers and collecting winnings, not the main flow.

**Gate 6, explained: pass.**
- The README's first line and "Why it's useful" make the purpose clear in ten seconds. "Mark a quiz round in a minute." on the first screen does too, for a host.
- The six hero shots are the real product (the sample night on the live build).
- Weaknesses:
  - The heroes are bare element crops with no app frame.
  - The marking hero slices the question-chip row in half at the top.
  - None of them shows the chat, which the README leads with.

**The owner's Fair Shake points:**

| Point | Fixed? | Why |
|---|---|---|
| UI on mobile | Partly | Night screens yes; home page and host/join forms still read as a marketing site with decorative paper cards. |
| Real purpose | Yes | Marking piles of answers and paying out the pot are real Tuesday-night chores. Open risks: phones at the quiz table, and every table needing the app (paper teams soften the second). |
| Chat integration | No | Unproven, text-only, and not where joining, paying or finishing happens. |
| Hero screenshots | Yes | They exist and are real. |
| Why it's useful | Yes | Covered in README "Why it's useful" and in PRODUCT.md "Beats the obvious alternative". |
| Creativity | Yes | Marking by piles is a genuinely new interaction, and the pub/paper art direction is distinctive. |

**Toy tests (RECIPE "The bar, made concrete"):**

| Test | Result | Reason |
|---|---|---|
| 1. Contract is a database | Pass | The contract refuses sheets after pens down, fixes the split at `create`, holds the CASH pot, and stops points for app teams with no sheet. |
| 2. One person alone | Pass | Host, app teams and paper teams all act. |
| 3. Polkadot part is a token | Pass on design | Statements and the app area are only token-proof once they run for real. |
| 4. Demo is the product | **Fail on evidence** | See below. |
| 5. No hard part | Pass | Answer piles (normalising plus bounded Damerau-Levenshtein), payouts to the cent, X25519/XChaCha20 sealing, all property-tested; 73 Foundry tests. |
| 6. Nobody comes back | Pass | The quiz is weekly. |
| 7. Looks like a template | Pass | Not a template. |
| 8. Ignores the app | Pass on code, unproven | Same gap as gate 5. |

On test 4: the only place anyone has seen the core moment (sheets locking, piles marked, scores landing, the pot paid) is the sample night. In a browser, hosting has no submit and joining toasts "Open this page in the Polkadot app". The in-app path has never been run (REVIEW "Untested"). The on-chain smoke round proves the contract, not the product.

##### Step 4: scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 3 | The headline and README are clear, but the first screen's unlabelled "4"/"1" slips and the 6,000px home page bury the point. A browser visitor's main button leads to a form that can't be sent. |
| Visual craft | 3 | Coherent pub/paper direction, real photography, and good night screens (hairline lists, big numerals). Held back by the tilted-paper habit, card-in-card forms, the 10px framed phone on home, and the cream-to-black theme flip. |
| Interaction quality | 3 | Docked primary buttons, a hand-in sheet that names blanks/readers/cost, and tappable piles are good. But: the host form dead-ends outside the app; the sample hops between five people's phones (Dev, Ben, Priya, Tom) across seven tiny tabs; chat is numbered text. |
| Accessibility | 3 | Axe is clean at serious and above, targets are 44px and reduced motion is honoured. Against that: night screens ignore a light-mode preference, the home phone mock's text is about 10px, and a lot of grey caption text sits on near-black (e.g. "Read out by Dev in the sample", the team names under piles). |
| Performance | 3 | Unmeasured, since the live site is unreachable. The entrance finishes by about 840ms per the filmstrip; the photo-heavy pages are plausible but unproven on a phone. |
| Robustness | 3 | Strong domain and contract tests plus a broken-link page. But nothing in the real app path (signing, sealing between accounts, statements, chat) has ever run, and sheets are sealed to one host phone's key. |
| Depth of Polkadot use | 3 | On paper this is four areas on one flow: the contract enforces pens down and the split, the CASH pot, sealed sheets, and statement-store presence. It would be a 4 if the statements and app halves had run once. |
| App integration | 2 | A worker exists with rooms, notifications and collect. There is no proof, no buttons, and no join/pay or finish in chat; the chat is an illustration on the site. |

##### Step 5: the three changes that would most improve it

1. **Run one real night in the Polkadot app and capture it.** Use two phones, host and team, and record the room through:
   - the "Round 3 is open" notification;
   - `4 Ulaanbaatar` and `hand in`;
   - pens down, the marks arriving and "Collect $30.80".

   Fix whatever breaks. Then replace the home page's drawn chat mock and add a README hero with that capture. This alone moves gate 5, toy test 4, robustness, depth and app integration.
2. **Make the chat the main flow.**
   - Let a captain join and pay the entry from the room after typing the quiz number.
   - Let the host open, pens-down, mark-confirm and finish from the host room.
   - Use buttons or cards where the host app supports them, keeping numbered text only as the fallback.
   - In a browser, turn "Host a quiz night" into a clear hand-off: a big "Open in the Polkadot app" button or QR code at the top, instead of a form with no submit.
3. **Make the outside of the app look like the inside of the app.**
   - Cut the home page to the first screen plus one live marking moment and the scores.
   - Drop the illegible framed phone and the "What it can't do" box (put that caveat in the README).
   - Stop tilting every paper element.
   - Flatten the host form into one surface (no card-in-card).
   - Label the pile counts on the first screen ("4 teams").
   - Either honour light mode on night screens or make the switch to dark a deliberate, animated step into the night.

Verdict: not yet: Gate 4 (card-in-card host form, decorative tilted cards, host action dead-ends outside the app), Gate 5 (no in-app proof; chat not in the main flow), toy test 4 (core moment only ever seen in the sample night), app integration 2.

### Round 2, 20 Dec 2026 (fresh reviewer, after the round 1 fixes; headings demoted to fit this file, words as written)

#### Pens Down: final review (gates 4–6, toy tests, scores)

I couldn't reach the live site from here: the proxy refused `pens-down-dec19.paseo.li` with a 403. Everything below comes from the 390px screenshots (light and dark), the desktop shots, the README and hero images, and the source.

##### Step 1: first impression, before reading the builder's notes

**What it's for.** It runs a pub quiz from one phone per team. Teams type their answers, and "pens down" locks every sheet at once. The host marks each question by tapping piles of matching answers. The scores land on every phone, and the entry pot pays out to the winners.

**Who would use it.** A freelance quiz host who runs a weekly night on paper, and the team captains at that night.

**Would I?** As a captain, yes: I'd see my ticks and my place on my phone, and our winnings would come back before we leave. As a host, I'd hesitate. On the first night at an ordinary pub almost no team has the Polkadot app. I'd end up running two workflows: piles for the app teams, plus ticking paper sheets by hand on the same screen. I'd still be holding cash for the paper teams' entry and their winnings. The marking win only shows up once most tables have the app.

**The first thing that looks worse than the reference apps.** Every screen inside a night spends about 383px of an 844px phone (45%) on chrome before any content:
- a photo header with "The Wheatsheaf, Tuesday";
- a line of facts under it;
- the sample's stage bar;
- the line "You're looking at Dev's phone".

The sticky button then covers whatever comes next. On **Mark**, the core host screen, the first view shows one pile. The team names under it and the whole "Beijing" pile sit behind the Back / Question 2 dock (motion-demo-marking-2000ms.png). FotMob and Monzo put the content straight under a compact top bar. The README's marking hero image is cropped below the header, so it hides this problem.

##### Step 3: gates and checks

**Gate 4, phone first: fail.**
- **Mark:** the pile board starts at y≈680 and the dock covers it at y≈772.
- **Wait:** the dock hides the row the host needs most. "The Mitochondria", the only team still writing, is listed fourth and sits under the "Pens down" button. Still-out teams aren't sorted to the top.
- **Join:** "$8 entry for 4 players, into tonight's pot" sits half under the "Join and pay" button. That puts the price behind the pay button.
- **Paid:** there's a rounded card with its own photo ("1st Les Quizerables won $30.80") under a page header that already uses the same photo. That's decoration twice, close to a card in a card.
- **Home:**
  - The scores band shows a phone screenshot in a dark rounded frame, at about 70% scale, on a phone, with its bottom row clipped ("4 Dali").
  - It's the third time the home page shows the Round 3 sheet (once as the big tilted sheet, once in this frame, and once more as the team's view).
  - The closing "Host a quiz night" and "See a team's phone" buttons are stacked, left-aligned and of different widths. It looks unfinished.
- **Light mode:** a user's light setting is ignored on 8 of the 12 states, because every night screen is always dark. It's a deliberate choice, but no reference app does it.
- **What works:** the paper-slip and biro-blue idea is distinctive. The hand-in bottom sheet and the "+8 / 2nd with 20" result are good phone moments.

**Gate 5, chat in the app: fail.**
- There is no `proof/` directory. REVIEW.md says "Not yet proven", and its "Untested" section lists every app path: the chat, signing, sealing between real keys, the statement store and notifications.
- The worker sends only `{ tag: "Text" }` messages, with numbered options and no buttons (`src/worker/main.ts:95`).
- In the room you can answer, hand in, and collect. Joining and paying entry happen only on the page, and the room appears only after that, so paying can't be finished in chat. Marking and finishing the night are page-only too: the host's room says "open the quiz page to mark it by piles".
- The chat block on the home page is a drawn HTML mock, not a capture from inside the app.

**Gate 6, explained: pass.**
- The README's first line, "Why it's useful" and the Dev scenario make the product clear in ten seconds.
- On the home page's first screen, "Mark a quiz round in a minute." sits over a live pile of slips (Ulaanbaatar ×4, Beijing ×1), with two clear buttons in thumb reach.
- The four hero images are the real sample night on the live build.
- Small issues:
  - For the first second, the big "1 / Capital of Mongolia?" at the top of the home page reads like a game, not a tool for hosts.
  - None of the hero images shows the chat, though the README calls it central.
  - The hero shots are cropped below the header, so they flatter the layout.

**The owner's Fair Shake points:**
- **UI on mobile: partly fixed.** It is clearly not the template, but the night screens bury the main action under the header and the dock (see Gate 4).
- **Real purpose: fixed.** Marking piles answers a real weekly pain with sourced quotes. The cold start, where every team needs the app, is the weak spot. The site states it honestly but doesn't solve it.
- **Chat integration: not fixed.** There's no capture, the room is text-only, and the home page's chat is a mock.
- **Hero screenshots: fixed.** There are four, all of the real product.
- **Why it's useful: fixed.** The README's "Why it's useful" section is concrete and specific.
- **Creativity: fixed.** Grouping free-text answers into tappable piles is a fresh signature interaction, and `live-game` is a new shape.

**The eight toy tests:**
1. **Contract is a database: passes.** The contract refuses sheets after pens down, holds the pot and fixes the split at create.
2. **One person alone: passes.** A night needs a host and teams.
3. **Polkadot part is a token: passes, mostly.** The "left the sheet" signal is self-reported by the team's own page through `visibilitychange` (`night.ts:80,543`). A team that answers in its Chats room has left the page by definition, so the anti-cheating signal and the chat path undercut each other.
4. **Demo is the product: unproven.** It doesn't fail on the letter of the test, but in a browser the demo is the only way to see the core moment, and no real night has run in the app.
5. **No hard part: passes.** The answer grouping is property-tested, the sealing is property-tested, and payouts are fuzz-tested in Foundry.
6. **Nobody would come back: passes.** The quiz is weekly.
7. **Looks like a template: fails.** At 1280px the night screens are the phone layout stretched: one column, 560px slips beside 500px of nothing, and a "Question 2" button about 1036px wide (demo-marking-desktop-dark.png). The home page's desktop layout is properly two-column.
8. **Ignores the app: not failed in code** (a chat worker, notifications, host storage), **but unproven.** In practice that's Gate 5's failure.

##### Step 4: scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 4 | The README and the first screen say exactly what it does and for whom. Docked a point from 5 because the first-night adoption problem (paper teams, cash still held by the host) is stated but not solved. |
| Visual craft | 3 | There's a real concept (paper slips, biro blue, a pub table at night). Against it: a 45% header on every night screen, a photo card under a photo header on Paid, a phone screenshot framed on a phone, a stretched desktop, and light mode ignored. |
| Interaction quality | 3 | The hand-in sheet clearly names the blanks, who can read the answers, and the cost. But the docks cover the second pile, the still-writing team and the price. The browser host form lets you fill six fields before telling you at the bottom that you can't submit. |
| Accessibility | 3 | axe is clean and targets are 44px. Much of the secondary text is 12–13px muted grey on near-black ("Also written: …", "4 players"), and the light setting is ignored on night screens. |
| Performance | 3 | Unmeasured; I couldn't load the site. Two full-bleed photos on most screens, and no numbers in REVIEW.md. |
| Robustness | 3 | 103 unit and property tests, 73 Foundry tests, and a smoke round on Paseo after deploy. Nothing on the app side has run: the room, signing, sealing between two real keys, and statements between two phones. |
| Depth of Polkadot use | 3 | It's designed well: the contract enforces pens down and the split, the CASH approval is batched with join, sheets are sealed to the host's key, and the statement store carries live signals. Only the contract is proven on chain. The live signals are self-reported and never ran between phones. |
| App integration | 2 | Text-only room, no capture, joining/paying and marking not in chat, and nothing run in the app. |

##### Step 5: the three changes that would most improve it

1. **Make the room real and prove it.**
   - Run one real night on Paseo with a host phone and one team phone.
   - Capture the team's room taking `4 Ulaanbaatar` and `hand in`, the "Round 3 marked: 8 of 8, 2nd" message arriving, and a Collect.
   - Move join-and-pay and collect into the room as real action buttons, not numbered text.
   - Replace the drawn chat block on the home page with that capture, and add it as a hero image.
2. **Rebuild the night screens for the thumb.**
   - Inside a night, collapse the photo header into a sticky bar about 64px tall (night name, round, pot), and fold the sample's stage bar into a small control.
   - **Mark:** fit the question and every pile above the dock.
   - **Wait:** sort still-out teams first and keep them clear of the "Pens down" button.
   - **Join:** keep the price line visibly above "Join and pay".
   - **Paid:** drop the second photo card.
3. **Give the night a desktop layout and tighten the home page.**
   - **Desktop:** put piles beside the teams list and standings in two panes, with no 1000px buttons.
   - **Home:** remove the phone screenshot in a frame, which is the third repeat of the Round 3 sheet, and fix the ragged closing buttons.
   - **Host form:** put "Open this page in the Polkadot app to make a night" at the top of the form, not after six fields.

Verdict: not yet: Gate 4 (phone first), Gate 5 (no in-app proof, text-only room), toy test 7 (stretched desktop night screens), app integration 2, and visual craft, interaction quality, accessibility, performance, robustness and depth of Polkadot use all at 3.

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

### Round 3, 20 Dec 2026 (fresh reviewer, after the round 2 fixes; the last round the recipe allows; headings demoted to fit this file, words as written)

#### Design review: Pens Down (2026-12-19), round judged from CI screenshots

I couldn't open the live site from here (the proxy refused the host), so this review is based on the CI screenshots, the filmstrips, the reference images, DESIGN.md and the CSS.

##### Step 1: First impression

**The idea in one sentence:** a pub quiz's answers are strips of paper on a dark barrel table, seen from above, and they fall into piles that you mark with one tap.

**Template or another product?** The first screen is neither. Nothing in the earlier daily sites or the template opens on the product's core action like this: the giant "1", "Capital of Mongolia?", then the "Ulaanbaatar" pile with its heavy 4 and "Beijing" with its 1. That is real. Inside the product it changes. The night screens (`demo-join`, `demo-live`, `demo-start`, `host-form`) use the same kit throughout:
- a short photo strip with the night's name;
- a segmented tab row;
- hairline list rows;
- a full-width blue button with a 2px darker bottom bevel.

That kit is any dark Polkadot-app mini-app. Swap the logo and you couldn't tell which site it is.

**Weakest screen: `demo-final` (Paid), the payoff of the whole night.**
- A team just won $30.80 and the screen gives it a greige "1st" in Archivo Black, so low in contrast it reads as disabled.
- Under it sits a bold line, a blue "Collect $30.80" bar and a leaderboard with small amber "Wins $6.60" captions.
- There is no moment, no money and no paper. The filmstrip shows the whole page doing the same 150ms fade-up as every other screen.

Close behind is the "Dev's phone meanwhile" miniature on the home page:
- It is a shrunk phone screenshot in a dark rounded frame, cut off mid-row at "Agatha Quiztie".
- On desktop its type renders at about 9px.
- In dark mode it melts into the ground with no edge.

The standard's section 5 calls this exact thing the template look.

**What a designer would screenshot:** almost something. The hero **in motion** (filmstrip 150 to 2000ms): the strips come in tilted, stack into a pile, the 4 and the 1 land, then the tick draws on Ulaanbaatar. Someone might send that clip. **As a still it doesn't land.** The strips are plain white rectangles with blue sans text, so on a phone screenshot "Ulaanbaatar [4]" reads as two text inputs, not paper. Things the art direction promises are missing in the still:
- the "single printed blue rule" on each strip;
- the misspellings visible in the pile;
- any sense of a stack of different sheets.

So the bold move exists, but it is under-built.

##### Step 2: Intent against delivery

| DESIGN.md says | What ships |
|---|---|
| **Concept, "The pile"** | Delivered on the home hero, the marking screen (`demo-marking`) and the answer sheet (home's tilted "Round 3" with hand-drawn biro rules; `demo-sheet`). It thins out everywhere else. The host form, join, live, scores and final screens carry no paper idea beyond a slight rotation of a white card. |
| **"The phone is the table, seen from above. Paper objects lie on the dark ground"** | True on the hero. Inside the product the table is only a 200px photo strip: at the phone crop of `demo-sheet`, `demo-marking` and `demo-final` it is a dark-red blur where you can't read a glass, a hand or the barrel. The rest is a flat near-black page. |
| **Type: Archivo Black for numbers read across a room** | Kept, and it works for "1", "4 of 5", "+8", "21" and "$44". It is also used for every heading at the same heavy weight, so nothing changes voice between a score and a section title. |
| **Colour: stout, paper and biro ramps; tungsten only in photos and the pot** | The ramps exist in tokens.css. On screen, the product is near-black + white + one blue, with amber in 13px captions. |
| **"The light theme is the same table under a skylight"** | That light theme reaches only the home page. The light and dark captures of `host-form`, `join-number`, `demo-join`, `demo-live`, `demo-final` and `broken-link` are byte-identical (md5 checked). |
| **"Handing in" signature (a blue rule sweeps down the sheet, then the sheet lifts away)** | Not visible in any capture, so I can't credit it. `demo-handin` shows a standard bottom sheet with a key–value table. |
| **Imagery: one cottonbro shoot, two frames** | Consistent, warm, no faces: correct. But two frames are stretched over every screen: the hero, the "Dev's phone" header, every night header, the host form, the error page, the pot band, the final header and the join page. |

##### Step 3: Hard fails (section 6)

1. **Banned first screen / 30+ words above the fold:** no. The hero leads with the live pile over a full-bleed photo. About 28 words above 844px with numerals counted ("Pens Down", "Join a quiz", "1 Capital of Mongolia?", "Ulaanbaatar 4", "Beijing 1", "Mark a quiz round in a minute.", "Host a quiz night", "Try the sample night"). Under the limit, but barely.
2. **No photography or illustration:** no. Two cottonbro / Pexels frames from one shoot.
3. **Nothing animates on load or on the main interaction:** no.
   - Home: the photo settles, the strips fall into piles and the tick draws.
   - `demo-marked`: the ticks draw down the sheet in sequence.
   - `demo-final` and `demo-sheet` are only a whole-page fade.
4. **Value section of equal bordered cards:** no. "How a night runs" is a numbered list of real steps: 5 unbordered columns on desktop, a list on the phone.
5. **One accent on cream:** no, narrowly.
   - The default theme is dark, with two full-bleed photo bands.
   - But the light home's cream sections ("Pens down locks every sheet at once", the leaderboard, the chat section, "How a night runs") are cream + black + one biro blue, plus a default-looking lavender "You" row.
6. **Stock photos that don't belong together, or a phone crop that shows a sliver:** no. Same table, same light. The night-header crops are illegible mush rather than slivers.
7. **A screen I would call a template or generic: yes.**
   - **`host-form`:** a white card holding a form, two bordered − / + steppers, a three-way segmented control and plain inputs. It is any SaaS settings form, tilted 0.4°.
   - **`demo-join` ("Join tonight's quiz"):** heading, input, stepper, full-width blue button.
   - **`demo-live`:** big number, list rows, blue button.

   None of the three uses the paper / pile / ink language that makes the hero.
8. **Stock AI habits (2.5):** no habit as listed, with these notes.
   - No italic or coloured emphasis inside a headline, no two-beat headline, no eyebrows, no spaced-caps labels (no `text-transform` in the CSS), no em dashes, no "seamless"-type words, no glow or glass.
   - The tilted "Round 3" sheet with its big soft shadow (`.band-sheet .paper { rotate(-1.4deg) }`) is the product shown tilted. The art direction justifies it ("paper objects lie on the table"), so I accept it.
   - The tilted **forms** are not in that list of objects: `.create-form` at −0.4deg, `.num-form` at −1.2deg. Rotating live inputs and labels is a craft fault, not a concept.
   - The "Viewing only" pill next to the wordmark on the desktop host form is functional, not filler.

##### Step 4: Scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 4 | "The pile" is a real idea about the subject, and it shows in the hero, the marking piles, the biro-ink answers and ticks on every sheet. It drops out of the join, host, live and final screens. |
| Composition and layout | 3 | The phone hero is a true composition. Below it on desktop: the leaderboard hugs the left 936px with a dead right third; the chat split's heading floats low and off the mock's top edge; the "Dev's phone" miniature is shrunk and clipped. `demo-start` has a ~150px void before "Cancel the night". |
| Typography | 3 | The numbers are strong ("1", "4 of 5", "+8"). Everything else is one heavy Archivo Black voice. "$44" and "1st" are set in washed-out greige that reads as disabled, and the mock's type is about 9px on desktop. |
| Colour and tone | 3 | In practice the product is near-black + white + one blue. The amber "tungsten" appears only as small captions. The light theme stops at the home page (byte-identical light and dark captures elsewhere). In dark mode the mock and chat panels don't step up from the ground. |
| Imagery | 3 | One shoot, one grade, no faces: right subject. But two frames are reused on about ten screens, and every in-product header crop is an unreadable dark-red blur. |
| Motion | 3 | The pile fall and the tick cascade are good and on-subject. Every other state is the same whole-page fade-up. The payoff (Paid) has no moment, and the hand-in sweep isn't in evidence. |
| Craft and polish | 3 | Rotated form inputs. A clipped mock row. A dashed-border "Agatha Quiztie" box that looks like a default. A bevelled blue primary button. The pinned dock covers the Beijing pile's team names on the first view of `demo-marking`. |
| Distinctiveness | 3 | The hero could only be this product. The night screens could belong to any dark mini-app. The bold move lands in motion but not in a still. |

##### Step 5: The five changes that matter most, in order

1. **Make the hero piles unmistakably paper, as a still.**
   - **Today:** the strips are white boxes with blue Archivo 500 text and read as text inputs.
   - **Give each strip** the printed pale-blue rule the art direction promises.
   - **Each strip gets its own small rotation** (±0.5–2°), so a pile looks like a dealt stack.
   - **Show the misspellings.** Fan the Ulaanbaatar pile so "Ulan Bator", "ulaanbaatar" and "Ulaanbaatar" each peek out, in ink as written.
   - **Set the pile counts** at the same display size as the question "1", so they read like a scoreboard.
   - **On desktop,** scale the piles to fill the left half at strip heights of about 72px rather than 50px.

   This is the bold move; it has to work as the screenshot people send.

2. **Rebuild the payoff (`demo-final`) and the pot band as the second signature moment.**
   - **Lead with money, not a greige "1st":** make "$30.80" the hero figure in tungsten amber at display size.
   - **Show the split physically:** the $44 pot figure divides into the winners' amounts, which roll into place.
   - **Make "Collect $30.80" print** as a paper slip or receipt that drops onto the table, in the same paper language as the strips.
   - **Give it its own motion spec** instead of the shared page fade.

3. **Carry the paper language into the generic screens, and stop rotating forms.**
   - **Host form:** make it an answer sheet. Heavy margin numbers (1 Name of the night, 2 Rounds, 3 Questions, 4 Entry, 5 Split), with the inputs as ruled lines where the host's entries appear in biro ink. No card, no bordered steppers inside a card.
   - **Join a quiz:** the quiz number entered on the dealt number card (`.code-num` already exists).
   - **`demo-join`:** the team name written onto a strip that lands on the table.
   - **Remove `rotate` from `.create-form` and `.num-form`.** Objects can tilt; live inputs must not.

4. **Replace the "Dev's phone meanwhile" miniature with a full-size band.**
   - **The band:** "4 of 5" huge across a crop of the table photo, and the five teams as strips that are handed in or still writing.
   - **Cut the shrunk screenshot,** the clipped row and the 9px type.
   - **In the same pass,** step dark-mode surfaces up in lightness so the chat panel and mocks have an edge against the stout ground.
   - **Fix the light theme's lavender "You" row:** use a biro-100 tint from the ramp.

5. **Fix the desktop rhythm below the hero, and fix the in-product photo strip.**
   - **Leaderboard section:** heading and copy in 4 of 12 columns, the table in 8, with the FLIP reorder playing once when it scrolls into view. Today it is left-hugging with a dead right third.
   - **Chat split:** align the heading to the top of the chat mock.
   - **Night header:** use more frames from the same cottonbro set (pens, sheets, the barrel edge) with a crop that is legible at 200px tall. Or drop the photo from in-product headers in favour of the stout ground with the night's name huge. Right now it is a red blur on every screen.
   - **Light theme:** either carry it into the product screens or remove it deliberately and say so in DESIGN.md.

Verdict: fail: hard fail 7 (`host-form`, `demo-join` and `demo-live` are generic dark-app template screens); criteria under 4: composition and layout 3, typography 3, colour and tone 3, imagery 3, motion 3, craft and polish 3, distinctiveness 3.

### Round 2, 20 Dec 2026 (fresh reviewer, after the round 1 fixes; headings demoted to fit this file, words as written)

#### Design review: Pens Down (2026-12-19-pens-down)

I worked from the screenshots and filmstrips only, because the live site (pens-down-dec19.paseo.li) is blocked from this environment (proxy 403). I edited no files.

##### Step 1: First impression

**The idea in one sentence.** A pub quiz seen from above: answers are paper strips on a dark stout table, and the strips sort themselves into piles you mark with one tap.

**Template or another product?** It isn't a template on its first screen. The big "1 / Capital of Mongolia?" set over the barrel-table photo, with the "Ulaanbaatar 4 / Beijing 1" slips, is a real composition, and no earlier daily site looks like it. Below the hero it turns back into a familiar product page: a heavy grotesque headline, a muted paragraph and a product object on the right, three times. The app screens open with a dark photo band, a seven-item segmented tab bar, then the content. That is competent dark-mode app chrome, but you could swap in another dark dashboard's logo.

**The single weakest screen: Host a quiz night (host-form, phone).** It is the screen a host uses to start a night, and it has none of the concept:
- A generic form on cream: grey-square − / + steppers, a default select with a chevron ("6 hours from now"), and a segmented control whose selected state is a black slab.
- A white boxed block at the bottom with a three-line Archivo Black headline ("Open this page in the Polkadot app to make a night") and a grey button.
- No paper, no sheet, no pile.

**Join a quiz** is close behind: one field, one button, a paragraph, then about 230px of empty cream.

**What a designer might screenshot.**
- The "Round 3" answer sheet on the home page, with each answer underlined by a slightly crooked hand-drawn biro rule and a drawn tick. That is the one bit of real charm.
- The hero piles *in motion* (slips dropping in tilted, stacking, the tick drawing) could have been the bold move.

It doesn't land in a still frame. At 390px the piles read as two white **text inputs**: a red margin rule plus a blue baseline is exactly how a form field is drawn. The "stack" is three 4px offsets, and the counts 4 and 1 float off to the right. As shipped, nothing gets sent to a friend. It is close but safe.

##### Step 2: Does it deliver the team's intent?

- **"The pile" concept, the bold move.**
  - *Promised:* the first screen is the live marking moment, and a stranger can tap the right pile and watch the tick draw.
  - *Shipped:* the piles are there and animate. The tick draws by itself at about 2 s, and I couldn't verify that it can be tapped. The piles are under-scaled and under-built: no paper depth, no variation between strips, no team marks on the edges.
  - The concept vanishes on the host form, the join page and most of the home page below the fold.
- **Key screens.**
  - *Marking screen (phone):* fails the team's own critique ("the dock covered the piles being marked… now the dock sits after the work"). The motion frame `motion-demo-marking-2000ms.png` is the phone viewport, and it shows **Back / Question 2 pinned over the Beijing pile and the team names**. On first view of the signature screen, the second pile is invisible.
    - The reason: the photo band, night title, stage tabs and "You're looking at Dev's phone" take about 380px before any marking starts.
  - *Sheet screen:* delivers.
- **Colour story.**
  - The stout/paper/biro ramps exist in `tokens.css`, and the dark night is well judged.
  - The promised light theme ("the same table under a skylight") exists only on home, host and join. Every `demo-*` screen is dark in the light screenshots, and `demo-live`, `demo-join` and `broken-link` are byte-identical light vs dark.
  - Tungsten "only in the pot's figure" renders as a muddy taupe on "$44" and on the final "1st", not lamp light.
- **Motion.**
  - The entrance and the falling piles exist (home strip: slips drop at 150–600 ms, headline at 600, buttons at about 1200, tick at 2000). That breaks the standard's "total under 900 ms": the primary action shows up after about 1.2 s.
  - Frame 0 of the home strip is a **pale grey flash** under the dark bar. The placeholder isn't the photo's dark dominant colour.
  - The marked screen's sequential tick-drawing is good.
  - The final screen ("1st / Les Quizerables won $30.80") only fades in: no landing, no roll, no spring, despite "Score lands… springs into place" in the motion table.
  - I couldn't verify the hand-in sweep, the FLIP reorder or the sliding tab indicator from stills.
- **Imagery.**
  - One cottonbro shoot, so it is coherent and has no faces. This part is delivered.
  - The grade crushes it into brown murk. `table-round` is repeated in the hero, the phone mock on the same page, every app header, host, join and the error page.
  - On the phone, the pot band's crop of `table-toast` reads as a white T-shirt and a forearm; the toast itself is barely legible.

##### Step 3: Hard fails (standard section 6)

1. **Banned first screen or 30+ words above the fold: no.** About 28 words above 844px, counting nav and numerals. The hero is led by the question number and the piles, not the eyebrow/serif/paragraph/pills pattern.
2. **No photography or illustration: no.** Two Pexels photos from one cottonbro shoot, credited in the footer.
3. **Nothing animates on load or on the main interaction: no.** The home strip shows the photo settling, slips falling and stacking, the headline rising and the tick drawing. The demo-marked strip shows ticks drawing one by one. Phase changes fade in from black.
4. **A value section of equal bordered cards: no.** "How a night runs" is an unbordered numbered list of real steps (5 columns on desktop).
5. **One accent on cream: no, but borderline.** The default is the dark stout night. The light home page is cream plus biro blue everywhere; dark photo bands and the dark chat mock break it up.
6. **Stock that doesn't belong together, or a sliver crop: no.** Same shoot, same table. The toast crop on the phone is weak but not a sliver.
7. **A screen I'd call a template or generic: yes.**
   - **Host a quiz night** (host-form, phone and desktop): stock form controls, a default select chevron, and a boxed "Open this page in the Polkadot app" panel.
   - **Join a quiz** (join-number): one input, one button, a paragraph, empty ground.
   - Neither uses the paper/table language at all.
8. **Stock AI design habits: yes.**
   - **The section kit, home page desktop:**
     - "Pens down locks every sheet at once." (headline, two short paragraphs left, tilted sheet right);
     - "Every table has its score before you've read the next question." (headline, a line, a list left, phone mock right);
     - "Answer from your team's room in Chats." (headline, three lines left, chat mock right).
     - The first two are consecutive, which breaks "no two in a row share a structure".
     - On the phone the same three collapse into identical stacks: huge headline, paragraph, object.
   - **Glass, lesser instance:** the top bar becomes a frosted `backdrop-filter: saturate(1.2) blur(12px)` panel on scroll (`style.css` line 41). The art direction names no reason for it.
   - **Pill badge, lesser instance:** "Sample night", a blue pill beside the logo in the desktop top bar on the demo screens. It carries information, but it is the "New"-pill move.
   - Not found: italic or coloured emphasis in headlines, two-beat headlines, eyebrows, tiny spaced capitals (none in the CSS), decorative numbering (the 1–5 are real steps), a tilted device (the tilted paper sheet comes from the subject), the serif "premium" pairing, em dashes, "seamless"-type words.

##### Step 4: Scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | "The pile" is ownable and shows on the home hero, the sheet and the marking screen. It is absent from host, join and most of the home page below the fold, and the pile itself is too thin to carry the idea in a still frame. |
| Composition and layout | 3 | The phone hero is a real composition (giant "1", piles, headline at the thumb). Demo screens spend about 380px on photo band, title and tabs before the work. Desktop home leaves dead half-widths: left of the tilted sheet; right of the leaderboard down to the small phone mock. The split kit repeats. |
| Typography | 3 | Archivo Black / Archivo is a fresh, subject-led choice with a good scale (hero "1" about 11rem, "$44" about 15rem). One heavy weight carries every heading, the tab bar and the counts, so nothing has contrast. On desktop, the step headings in "How a night runs" sit on three different baselines ("Teams join" 18px above "Each round"). |
| Colour and tone | 3 | Real OKLCH ramps and a designed dark night. The light theme stops at the app screens. The "You" row becomes a glaring paper slab on dark. Tungsten "$44" and "1st" render as muddy taupe, not lamp. The light home page leans on cream plus one blue. |
| Imagery | 3 | One shoot, coherent, no faces. The grade is murky. `table-round` is reused five-plus times, including twice on the home page. The phone crop of the toast reads as a T-shirt and an arm. |
| Motion | 3 | The falling piles and the sequential ticks are good ideas, well executed in the strips. The entrance runs about 2 s (the CTA at about 1.2 s, past the 900 ms budget), there is a grey frame-0 flash, and the final "1st / won $30.80" only fades: no signature landing visible. |
| Craft and polish | 2 | The phone dock hides the Beijing pile on the signature marking screen's first view. Desktop step headings are misaligned. The "Quiz Team Aguilera / You" row's text is indented 8px off the other rows. The host form uses a default select chevron. Grey placeholder flash. |
| Distinctiveness | 3 | Unlike earlier sites at the hero. The biro-ruled sheet is the one charming detail. The bold move exists in motion but doesn't land as a still, and the rest reads as a competent dark product page. |

##### Step 5: The five changes that would do the most

1. **Build the pile properly, on the hero and the marking screen.**
   - Each strip becomes a cut paper slip: a slightly different width, a 1–2° rotation each, a visible edge every 6–8px of stack depth, and the team's initials on a torn tab.
   - Drop the red margin line and blue baseline, which make the strips read as text inputs.
   - Set the count in Archivo Black inside the stack's edge, not floating 20px away.
   - On home, make it truly tappable: tap Ulaanbaatar, the tick draws (300 ms), the count rolls into "+1 to 4 teams", and the four slips fan out with team names.
   - Finish the whole entrance, primary button included, inside 900 ms.
   - Why: this is the bold move, and right now it reads as a form.
2. **Give the marking and app screens back to the work on a phone.**
   - Once a round is live, collapse the photo band, night title and seven-tab bar into a 56px compact bar (the night name plus "Round 3 · 6 teams").
   - Make the sample's stage switcher a small control in the bar's menu.
   - Reserve bottom padding equal to the dock's height plus a gradient, so the question, both piles and their team lists fit above Back / Question 2 on an 844px screen.
   - Why: the signature screen hides half its content on first view.
3. **Re-compose the home page below the hero and break the split kit.**
   - "Pens down locks every sheet": a full-bleed stout band with the sheet centred and large, its biro sweep drawing as it scrolls into view, the copy set beneath as one line.
   - The leaderboard: full-width on desktop, playing its FLIP reorder when it enters view, the "You" row marked by a biro rule rather than a white slab.
   - Chats: lay the chat thread on the table photo as a phone-free object, not another dark card on the right.
   - On desktop, fix the misaligned step headings and the indented "You" row.
4. **Bring the host and join screens into the paper language.**
   - *Host:* the setup becomes a blank answer sheet that builds as you go. The rounds × questions steppers redraw a ruled grid preview, entry and split show as the pot figure in Archivo Black with its 70/30 lines beneath, and the default select becomes a set of paper chips with a sliding indicator.
   - *Join:* the quiz number becomes the paper number card dealt onto the table photo, with the input set in the display face inside it.
   - Make "Open this page in the Polkadot app" one sentence, not a boxed panel.
5. **Light the room.**
   - Lift the photo grade: keep the lamp highlights warm and the shadows brown-black, not uniform murk.
   - Paint the dark dominant colour as the placeholder (kills the grey flash).
   - Render "$44" and the final "1st" in true `--lamp-300` with no muddying overlay.
   - Use crops of the second photo instead of repeating `table-round` in the hero and the phone mock.
   - Give the finished night its landing moment: the winning figure springs up, and "$30.80" is stamped onto the Collect line with weight.
   - Remove the frosted glass top bar (use a solid stout bar) and the "Sample night" pill (say it in the stage line).

Verdict: fail: hard fail 7 (Host a quiz night and Join a quiz read as generic forms), hard fail 8 (the repeated section kit on the home page, plus a frosted glass top bar and a "Sample night" pill badge); criteria under 4: concept and art direction 3, composition and layout 3, typography 3, colour and tone 3, imagery 3, motion 3, craft and polish 2, distinctiveness 3.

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


## Changes since round 2

- Inside a night the header is compact on phones (about 110px under the top bar), so the marking screen shows the question and both piles above Back and Question 2; the sample's stage bar says whose phone it is in one short line, and the "Sample night" pill is gone.
- Answer slips are cut like paper: each a little narrower or wider and turned, an edge every 6px, no form-field rule or margin line, the count beside the stack.
- Hosting and joining sit on the dark table with their forms as a sheet of paper; the host form shows what the night would pay as you set it ("Six tables of four: a $48 pot. 1st $33.60, 2nd $14.40."), and says at the top, in one sentence, that the night is made in the app.
- The home page: the pens-down band is centred with the sheet and the host's live phone under it, the score band is the full-width table alone (no framed phone, no third copy of the sheet), and the Chats band mirrors the split. Closing buttons are one even row; step titles share a baseline.
- Wait lists the teams still writing first; the price rides on the join button ("Join and pay $8"); the finished night's photo is the header, with no second photo card; your own row is a biro rule, not a paper slab.
- The top bar turns solid stout on scroll (no frosted glass), photos sit on a dark placeholder (no grey flash), the grade is warmer, the lamp colour is brighter, and the first screen's entrance finishes by about 840ms.
- On desktop the marking screen puts the piles and the paper teams side by side, and buttons in the dock stop at 22rem.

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

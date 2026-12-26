2026-12-25 orient done. Last retro: Fifty Across, 9 faults caught late, mostly motion with nothing to see and loose details on finished screens. Untried shapes: open-public, chat-first.
2026-12-25 pitch done. Round 1: Last Bunch got build. Settled from its review: the lowest price is shown, the promise is "never more than your yes", the number left is as visible as the price. Next: stage 2.
2026-12-25 direction done. A31 type as image, B18 clay 3D, midtone violet ground, springs. Palette seen, fonts Pally and Chivo fetched-checked. The clay is rendered offline by a small ray marcher and drawn on a canvas. Next: contract and stage 3.
2026-12-25 first screen, round 1: commit 9105459, total 22, rework (typography, composition and economy 3). Fixing: the deal in the button, sample said beside the name, the seller link below the fold, desktop controls beside the figure, flowers with paperwhite petals.
2026-12-25 direction.json: first_screen and the first voice line now say "Take one at $8.00" and "if it stops lower, you pay the lower price". The critic could not tell from "Yes at $8.00" what a yes buys.
2026-12-25 reader 1: 95 words unneeded, unsure on 7 screens, so a second reader follows. Kept against it: the price inside the buttons (it says what will be signed), "14 left" on the opening form (it is how many are left on the table).

First screen, round 2 (b9d5fea): total 24, rework. Purpose 3: the rule about the final price was hard to follow, the unit was not named, and 8 00 beside a countdown read as a time. Changed: a clay dollar sign, "Take a bunch at $8.00", "Everyone pays the final price: $8.00 or less.", "Tell me when lower" beside the clock, no two pieces with the same thumbprint.
Reader 2 (b9d5fea): 92 unneeded, unsure on 9 screens. Changed: the sample links, the yes sheet's rows, the refund link, the grower's lists and totals, home says what it is.
Walk of preview 2 at 500 px: skipping ahead after watching the sample for a minute left one bunch unsold (the script skipped buyers whose time had passed). Fixed; also the shadow's cut edges, the lit walking time, and the screen now returns to its top when its news changes.

First screen, round 3 (722f545): total 24, rework, composition 3. Three rounds are used. Changed anyway: the clay sinks as the time runs out, the promise stands right above the button, the dollar sign inside the margin, fainter thumbprints, the stall's name across the top on a wide screen.
Walk of preview 3 at 500 px: after opening a stall the empty form came back, because the browser's step back landed after the move to the new stall. Fixed in src/start.ts, and a state "opened" now photographs it. Closing times are on five-minute marks.
Finish pass (2728ee3): 67 rows. Most are fixed; the ones left are in reviews/weak-spots.md with the reason. The wide layout, the home screen, the sheet's columns, the dents, the bouquet's shadow and the grower's lists changed. One excuse in quality.json: the width check does not count a canvas.

Design critic, round 1 (547cdb6): 41 of 50, lowest finish 3 and layout 3. Product reviewer, round 1: 20 of 30, lowest 3 (better, chain, app, return). Both said rework.
Changed: a stall has a place, shown before and after paying and in the chat (a new contract field). A refund waits 15 minutes after anyone was served, so taking flowers and asking for the money back is harder. The home screen is the stall that is selling, with its flowers and its price. A sale can end with bunches left over. The page says who just took one. The words wait for the clay. Wide screens put what follows a wide button under it.

Design critic, round 2 (bf81dd1): 41 of 50, lowest layout 3 and finish 3. Product reviewer, round 2: 24 of 30, every score 4, pass, needs in-app proof.
Changed: the empty table is one large place where a flower stood, cut by a small program of its own (clay/hole.py). The bouquet is rougher and as large as a price. A buyer's button and what follows it stay under the number on a wide screen from the yes on. The grower's list runs in two columns there. The opening form ends with its button. The refund link asks "Nobody there?", and the grower is told what to ask for before handing over.
Finish pass, second (c8b3fed): 44 rows. Fixed, or in reviews/weak-spots.md with the reason.
Walk of preview 1.0.9 at 1280 px: a fall on the home screen, a yes, the stop and a collect, by mouse and by keyboard. "Newcomer" stood as a first name in the sample; the two visitors have names now.

Design critic, round 3 (311dea2): 44 of 50, every score 4 or more, pass. Changed after it: the bouquet's top leaf sits on the flowers, and the green button lands with the last price. The empty lower left beside the grower's form stays (reviews/weak-spots.md).

Ship: 1.0.11 is up, stages first-screen, build, copy and critique pass on ea84cd3. The first screen used three rounds without a pass and went on with the best candidate.

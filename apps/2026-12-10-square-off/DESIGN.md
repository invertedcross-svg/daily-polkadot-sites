# Square Off: design brief

## Who and what
- **Who:** two to four friends, family or colleagues in different places and time zones who want a light game together without installing another app or being online at the same moment.
- **Moment:** a spare minute on the bus, between meetings, after dinner. They open the link, see the board and whose move it is, draw one line, and put the phone away.
- **One job:** play a fair, slow game of dots and boxes by turns, with a board nobody can lose or fiddle.
- **Tone:** playful, crisp, unhurried.

## Screens and their one job
- **Home:** start a game (board, players, time per turn, your name), practise against the house, and reopen your games, with the ones waiting on you marked "Your move".
- **Game:** see the board and the score, and take your turn (or a seat, or pass a late turn on).
- **Practice:** the same game screen against a local opponent, playable in any browser with nothing saved.
- **Loading / not found:** a calm skeleton while Paseo answers, or a plain sentence when a link points nowhere.
- **Review sheet:** what a signature will do before the Polkadot app asks for it.

## Layouts
- **Phone (360 to 500px):** one column. Home: title and one-line pitch, then the start form (board chips, players and turn time side by side, name, Start), then practice, your games, the sample board and the three steps. Game: back link, title and score line, the board at full width (the board is the content and the control), then the turn card with the chosen line, its hint and Draw, then scores and facts. The primary action sits right under the board, within thumb reach, above the host's bottom bar.
- **Between sizes (720 to 959px):** home puts the intro and the start form full width, then practice and a sample board side by side; the game puts the board centred at up to 640px and the turn card and scores side by side under it.
- **Desktop (960px and up):** home is a 7:5 split. Left: the big title, a framed sample board with its scores, and the three steps across. Right: start form, practice, your games. The game is the board on the left (up to 680px, capped by window height so the whole board shows) and a 320 to 360px rail on the right with the turn card, scores and facts; the rail is sticky only when the window is at least 820px tall. Page capped at 1200px and centred, 88px top clearance for the host bar.

## Key flows
1. **First run outside the app:** the page loads fully; the chip says it is in a browser; Start explains that games need the Polkadot app; "Play the house" starts a practice game at once.
2. **Start a game (in the app, signed in):** choose board, players and turn time (remembered on this device), type a name, Start → dry run → review sheet → approve → "Sending to Paseo…" → "Included in a block…" → the game opens with "Waiting for players" and a Copy invite link button.
3. **Join:** open the invite link → the board and the waiting players show → type a name → Take a seat → review → approve. The last seat to fill starts the game and the starter moves first.
4. **Take a turn:** tap a line (it shows dotted in your ink) → the turn card names it ("Line B2 to C2") and says what it does: closes a box and you draw again, leaves a box open for the next player (warning), or is safe → Review and draw (or tap the same line again) → review → approve. While it sends, the line marches in your ink; after inclusion the board reloads, the new line inks itself in and any box you closed fills with your hatch.
5. **Waiting:** while it is someone else's move the board re-reads Paseo every few seconds and animates their new line; the card says how long they have left.
6. **A late turn:** once the mover's turn time has passed, every other player sees "Pass Ana's turn on", reviews and signs; the turn moves to the next seat.
7. **End:** the last line ends the game; the card names the winner or the tie and offers a new game.
8. **Errors:** every write is dry-run first. A taken line or a move that's no longer yours reloads the board and says so plainly. A refused permission or rejected signature says nothing was sent. A failed transaction says the line wasn't drawn and that it can be tried again.

## Research findings used
| Finding | Source | Decision |
|---|---|---|
| Last move usually decides the game: long chains are left for the end, and the player forced to open one hands the other the advantage. Open the shortest chain when forced; take what's offered. | [UCLA, Some strategy for dots and boxes (Tom Ferguson)](https://www.math.ucla.edu/~tom/Games/dots&boxes_hints.html) | The house plays exactly this: takes any box on offer, otherwise draws a line that leaves no third side, otherwise gives away the shortest run (it beat a random player in 160 of 160 test games). The turn card warns "this leaves a box for Ana to close" before you commit, teaching the core idea in play. |
| Asynchronous games should only interrupt people when something affects them, keep sessions free of drudgery, and let players preview the outcome of a move before committing it. | [Game Developer, Quality of life in Subterfuge](https://www.gamedeveloper.com/design/quality-of-life-in-subterfuge) | One tap chooses a line and shows its exact outcome; nothing is sent until Draw. "Your games" marks only the games waiting on you. The board updates itself while you wait, so nobody has to refresh. |
| Teach through play, start with great defaults, defer permission requests to the moment they are needed, keep text legible and buttons at least 44pt. | [Apple HIG, Designing for games](https://developer.apple.com/design/human-interface-guidelines/designing-for-games.md) | Practice needs no setup; defaults are a 4×4 board, two players and a day per turn; the transaction permission is asked right before the first signature; body text 16px+, buttons 48px, and each line's hit area is a diamond the size of half a box (50 to 70px on phones). |
| Dots-and-boxes apps sell on quick multiplayer but lean on ads, power-ups and loot boxes; nothing in them guarantees a fair, lasting board between friends. | [Dots and Boxes on the App Store](https://apps.apple.com/us/app/dots-and-boxes/id6448725788) | No ads, no extras: the plain game, with the board and every rule kept by a contract on Paseo, so a game lives as long as the link. |
| A grid lets keyboard users move with arrow keys between cells with one tab stop for the whole widget. | [WAI-ARIA APG, Grid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid) | The board is one tab stop (roving tabindex over the lines); arrow keys move to the nearest line in that direction, Enter or Space chooses and then draws, Escape clears. Each line is a button named by its dots ("Line B2 to C2, free"), with the chart letters and numbers printed round the board. |
| Bricolage Grotesque has a 96pt display master with tighter spacing and a 12pt text master with open counters, ink traps throughout; quirky in display, neutral when small. | [Bricolage Grotesque specimen, Atelier Triay](https://ateliertriay.github.io/bricolage/) | One family for display and text with optical sizing: heavy 96pt for titles, automatic optical size for body; DM Mono for scores, chart coordinates and labels. |
| Review starts with "Review" plus the intent, keeps fields in a fixed order, and always offers Cancel. | [Ledger, Signing transactions](https://developers.ledger.com/docs/device-app/integration/design-guidelines/transactions) | Every write gets a sheet: "Review your move · Paseo Asset Hub", then Game, From, Contract, Does (with what happens next), PAS sent, Fees, and a note that it can't be taken back. |
| Engineering and dot-grid pads: pale green ground, fine minor rules with a heavier major rule every fifth line, made for drafting. | [Graph paper, Wikipedia](https://en.wikipedia.org/wiki/Graph_paper); [Rhodia dot grid pads](https://www.thejournalshop.com/products/rhodia-no-16-head-stapled-dot-pad-a5-dot-grid) | The page is engineering paper (24px minor, 120px major rules); the board sits on a plain sheet with registration marks at its corners so the grid never competes with the game's own dots. |

## Visual identity: "Graph Pad"
- **Idea:** a game played in fountain-pen ink on engineering paper. Dots and drawn lines are ink black; each player owns one ink, and their boxes are hatched in it like a technical drawing, with their initial.
- **Type:** Bricolage Grotesque (variable, optical size 96 for display at 750 weight; automatic for text) and DM Mono (400, 500) for scores, coordinates, labels and codes, tabular figures. Scale: 14, 16, 20, 26, 40 to 60 (display clamp), plus 42 in-board letters in SVG units.
- **Light palette:** paper `#eef2ea`, sheet `#fbfcf8`, ink `#17231e`, muted `#4c5c54`, rule `#cfdbcb`, strong rule `#7d9186`, jade (primary and player 1) `#0b6b5d` on white, plum `#7d2c6c`, saffron `#8a5300`, slate `#3a4d80`, danger `#a8261c`, focus `#2f55c4`.
- **Dark palette:** paper `#101613`, sheet `#161f1b`, ink `#e4ede7`, muted `#a3b4aa`, rule `#2a3832`, strong rule `#6b8277`, jade `#4cc9ad` with `#062a22` text, plum `#e597d6`, saffron `#f0b552`, slate `#a3b6ee`, danger `#ff8f84`, focus `#8fb0ff`.
- **Contrast (computed, worst of paper and sheet):** light: ink 14.3, muted 6.3, jade 5.7, plum 7.6, saffron 5.6, slate 7.3, danger 6.3, white on jade 6.4, strong rule 3.3. Dark: ink 14.1, muted 7.8, jade 8.2, plum 7.8, saffron 9.2, slate 8.4, danger 7.6, text on jade 7.5, strong rule 4.1.
- **Layout idea:** drafting table: a framed sheet (the board) beside a narrow column of notes (the rail).
- **Shape and depth:** 4px and 8px radii; cards with one soft drop shadow; buttons with a hard 2px ink offset shadow like a stamped key, which presses in on click.
- **Icons:** inline SVG line icons drawn for this app at 1.9 stroke; the brand mark is a box with one side still dotted.
- **Motion:** new lines ink themselves in (380ms), claimed boxes settle in (400ms), the chosen line pulses gently, a sending line marches; page arrival 320ms. All off under reduced motion.
- **No Unbounded anywhere.**

## Contract
`contracts/SquareOff.sol`, deployed at the address in `contracts/deployments.json`.
- **Who can call what:** anyone can `createGame` (taking seat 1) and `join` an open game with a free seat. Only the player whose turn it is can `move`. Only a player who is not the mover can `passTurn`, and only after the turn time has run out. There is no owner, no admin function, no pause, no upgrade and no withdrawal; the contract holds no PAS.
- **What each changes:** `createGame` appends a game (3 to 6 boxes a side, 2 to 4 seats, 1 hour to 7 days a turn). `join` adds a player; the last seat starts the game with seat 1 to move. `move` sets one line bit, claims any box it closes for the mover (3 bits per box), keeps the turn on a claim, otherwise passes it on, and ends the game with the last line. `passTurn` moves the turn on and restarts the clock. Nothing can be edited or removed.
- **Zero, one, many:** a game always has its creator; seats cap at 4 so `_seatOf` loops at most 4 times; `move` looks at at most two boxes; `gamesOf` pages at most 20 rows. No write loops over growing storage.
- **Errors to words:** `BadSize`, `BadSeats`, `BadTurnTime`, `NameEmpty`, `NameTooLong`, `NoSuchGame`, `GameStarted`, `AlreadyIn`, `NotPlaying`, `NotYourTurn`, `NoSuchLine`, `LineTaken`, `NotAPlayer`, `MoveInstead`, `TurnNotLate`, each with a sentence in `src/game.ts`. The site dry-runs every write and shows that sentence instead of a review sheet when it would revert; a taken line or lost turn also reloads the board.
- **Tested locally:** `tools/test-contract.mjs` runs the compiled bytecode in an EVM (Cancun) through every rule: bad inputs, join twice, full game, wrong turn, taken line, a single and a double claim keeping the turn, passing early, by the mover and by a stranger, a late pass, a whole game to the end with all boxes owned, a 6×6 game with 4 players and line 83, and `gamesOf` paging (29 checks pass). `tools/test-game.ts` checks the site's mirror of the rules and the house (160 full games).
- **Deployed and tested:** contracts workflow run 48495059273 deployed it, sent `createGame(3, 2, 86400, "Alice")` as Alice and read it back with `getGame(1)` (open, 3×3, 2 seats, one player).

## Critique log
Reviewed live at https://square-off-dec10.paseo.li inside the paseo.li host, at 1280px and 500px wide, on the home (empty start form, sample board) and a practice game against the house (filled: drawn lines, a giveaway, a claimed box). Light theme only: the browser tool can't switch to dark, so dark contrast was computed (see Visual identity). Live game views (#g=N) need a signed-in Polkadot app account, so they were checked against Paseo with the contracts workflow (createGame then getGame read back) rather than on screen.

**1.0.0 → 1.0.1**
- The sample board on the home page read "Mira 1, Theo 4" with almost every box plum, which looked like a rout, not a game in progress. Rebuilt the move sequence so it shows Mira 3, Theo 2, five lines still free and no box left on three sides.
- Practice: after the house moved, the turn card said only "Pick a line"; the note naming the house's line was cleared on the same render. The note ("The house drew C2 to D2.") now stays until your next move.
- Desktop: on a 4×4 game the bottom row of dots sat below the fold at 1280×992. The board now caps at the window height minus the header (100vh − 380px, never under 440px), so the whole board and the rail fit.
- Phone: after picking a line, the "Draw it?" panel was under the board and out of view, so the only visible way to draw was the undiscoverable second tap. Below 720px the pick panel is now pinned to the bottom of the screen with Clear and Draw, and the page gets room to scroll past it.
- Checked and fine: chips, disabled Start with the sign-in hint, line hover diamond, safe/careful hints, the house claiming a box and drawing again, the score line "The house leads with 1, 15 boxes left."

**Checklist (section 4 and 4b musts):** product account via `getProductAccount`, chain client with only Asset Hub, payment permission asked right before the first signature, status chip with four states, page usable outside the host (practice works with no app), review sheet before every signature with intent, From, contract, what it does, fees and storage deposit, progress copy, success with block number, failure saying whether anything was sent; empty state with three steps and a sample board; skeleton while loading; inline name validation; delight on a fresh line and a claimed box; `[hidden]` rule; `minmax(0, 1fr)` columns and `min-width: 0` inputs; 44px+ targets; landmarks, labels, `<dialog>`, focus styles, roving tabindex and arrow keys on the board, `aria-live` status; reduced motion; no third-party requests; contract with no owner, dry-run before every write, every revert mapped to words.

**Size:** `dist/` is 1.8 MB, mostly the Paseo Asset Hub metadata that every site on this network bundles.

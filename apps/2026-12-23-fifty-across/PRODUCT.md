# Fifty Across

## Person

Ruth Okafor solves one crossword with her Sunday breakfast. She quit a games subscription when it put the small puzzle behind the plan. It is 8:12 am, the kettle is on, and she wants one good puzzle. Dev Malhotra makes one every week and has 300 followers.

## Problem

Every week a solver is asked to subscribe, and a maker is asked to give up the puzzle or give it away.

- "What I'd love would be a platform (web-based and android app) that let me make micropayments when I start a new puzzle." [sparklemotion, solver](https://metafilter.com/161953/Indie-Crossword-Puzzlers-Are-Shaking-Up-A-Very-Square-World)
- "I have a hard time justifying the cost of a regular subscription to the American Values Club or similar." [Same solver](https://metafilter.com/161953/Indie-Crossword-Puzzlers-Are-Shaking-Up-A-Very-Square-World)
- "I am boycotting the nyt games app bc they paywalled the mini crossword. I feel hurt and betrayed." [@reallyboringtbh](https://www.dailydot.com/news/nyt-mini-crossword-paywall-reactions/)
- "That clue was swapped without permission." [Natan Last, maker](https://tempestmag.org/?p=2755)
- "Constructors see none of it; introducing a residual system for when our work is collected into books is a must-have." [Natan Last](https://tempestmag.org/?p=2755)
- "our minute share of crossword earnings is frustrating and unfair" [Ben Tausig, maker](https://www.marketplace.org/story/2012/12/11/gridlock-crossword-constructors-puzzled-pay)

## Today

The task: sell, or buy, one crossword for 50 cents.

- **A subscription app.** Ruth pays for a plan. The makers get a flat fee once.
- **A card checkout on Dev's page.** [Stripe's price](https://stripe.com/pricing?tp=1) is 2.9% plus 30 cents, so 31 of the 50 cents go in fees.
- **A free host with a tip jar.** Ruth can solve it. Dev earns when somebody remembers.
- **A newspaper.** One fee, the rights gone, and clues changed on the way.

## Why this wins

First minute in a subscription app: pick a plan. First minute here: Ruth is already solving the free top half. The answers she has filled run on into squares that are still locked, and one tap opens them for 50 cents.

Polkadot is the reason. The contract moves the 50 cents from Ruth to Dev, and 5 of them to the friend who tested it, in one step, with no company taking a share and Dev asleep. It fixes the grid and clues by fingerprint, so nobody can swap one. And a finished grid makes a key: it signs Ruth's name on the finishers' list without showing an answer to anyone.

## Shape

`creator`, not used before. Nearest:

- **The Usual** sells a baker's loaf by standing order. Here the thing sold is made, bought and used on the screen.
- **Sign Off** pays one client's job. This sells one piece to anyone.
- **Pens Down** is live, with a host. This is alone, at breakfast.

## Scenario

The sample opens on Sunday, December 20, 2026, at 8:12 am.

- **Fri:** Dev puts up "Short Days", 9 by 9, 50 cents. June Abara tested it and gets 5 cents of each sale.
- **Sun, 8:12:** Ruth fills the free top half. At 8:31 she opens the rest. At 8:55 the last letter goes in. She signs, the 24th to finish, 24 minutes after opening.
- **Sun, 9 pm:** Dev sees 41 sold: $18.45 to him, $2.05 to June.
- **Wed:** June puts up "Ice Cream Van", 7 by 7. Ruth's chat gives her the first clue.
- **Before that:** Ruth finished Dev's "Cold Case" on December 13 in 9 minutes.

## Scope

**Core action:** open the rest of a crossword you have already begun.

1. A free top half, playable at once with no account. (asked to subscribe before solving)
2. Open the rest for the maker's price, once, kept on the phone. (micropayments)
3. Put your name on it: the finished grid signs. The list says who finished and how many letters they had shown.
4. Solve and buy in the chat, a clue at a time.
5. Put up a puzzle: a file from a crossword program, where to cut it, a price, a share for a helper. (rights, residuals)
6. Your puzzles: sold, earned, finished, and putting one back when its file runs out.

**Largest thing on screen:** the grid.

**Will not:** rank solvers, set streaks, sell plans, take a share, or edit clues.

**The reviewer's points:**

- **The lock.** The rest is encrypted and the contract gives the key to an account that has paid. Contract storage is public, so a programmer could dig the key out, as anyone could photocopy a page. No screen says it can't be copied. The promise is that the maker gets every cent.
- **The list.** It is called finishers, never winners. Someone given the answers can sign too.
- **The puzzle.** "Short Days" is an original 9 by 9 with a theme, every square crossed, and clues written for it.

**What a stranger still sees:** which account opened which puzzle, when, for how much, and a finisher's chosen name. Not the letters.

**How long it lasts:** the puzzle's file stays on the network about two weeks. An opened puzzle is copied to the phone at once, and can be saved as a file. When the file runs out the puzzle leaves the shelf until its maker, or anyone holding it, puts the same file back; the fingerprint has to match. This is a test network and can be reset.

## Stack

**`contracts`: the sale and the list**
- Can do: buy from someone who is asleep, and sign the list without giving answers away.
- Core step: "Open the rest", then "Sign it". The contract checks payment before giving the key, and checks a signature made by the finished grid.
- On a server: its owner takes a share, can change a clue, and can add names.
- `Revive.call`, `ReviveApi.call`. Needs `ChainSubmit`. Without it: the free half still plays.

**`assets`: 50 cents in CASH**
- Can do: pay 50 cents and have 50 cents arrive, split with a helper.
- Core step: the approval and the purchase go out under one signature.
- On a server: card fees take 31 cents.
- `Assets.approve_transfer`. Without it: the sheet says how much is missing.

**`bulletin`: the puzzle's file**
- Can do: fetch a puzzle nobody hosts, and know it is the one the maker sealed.
- Core step: fetched by the fingerprint in the contract, checked, then opened with the key the contract gave.
- On a server: the host can swap a clue or take it down.
- `CloudStorageClient`. Needs `BulletinAllowance` to put one up. Without it: the phone's own copy.

**`app`: the chat, the notification, the name**
- Can do: solve by typing an answer, buy, and hear about a maker's next puzzle.
- Core step: the page and the chat fill the same grid, in the app's storage. Her username is offered for the list.
- On a server: another login, another email list.

**Depth.** `crypto`: AES-GCM with the key released on payment, and a signing key grown from the finished grid. `storage`: fetched by content ID, verified, expiry handled.

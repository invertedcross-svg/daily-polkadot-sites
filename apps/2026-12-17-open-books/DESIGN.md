# Open Books: design

The look is **"the budget book"**: the ledger a treasurer keeps for a grant. Warm ruled paper, dark green-black ink, and two inks that mean money: **bottle green** for money that has been paid and **amber, hatched**, for money an open request is holding. A request still being written is a **dashed outline** on the line it would come from. Headlines and the big figures are set in **Newsreader**, a book serif with old-style warmth; everything you read and every number in a table is in **IBM Plex Sans** with tabular figures. Dark mode is the same book under a desk lamp: deep green-black paper, cream ink, the same green and amber. It differs from every earlier site in fonts (no earlier site pairs Newsreader with Plex Sans), primary colour (bottle green on warm paper) and layout idea (a sheet of budget lines that drain, not one money bar or one clock).

## Research

Sources read on 17 Dec 2026, and what each one decided.

| # | Source | What it decided |
|---|---|---|
| 1 | YNAB, phone app ([App Store](https://apps.apple.com/us/app/ynab/id1010865877)) | Budget categories as rows, each with its name on the left, "available" on the right in bold, and a thin bar showing how much of the category is used. Our budget sheet is that, one row per line voters approved, with "left" as the bold number. |
| 2 | Monzo, phone app ([App Store](https://apps.apple.com/gb/app/monzo-bank-mobile-banking/id1052238659)) | Pending money looks different from settled money, and the brand colour is used sparingly on a calm background. Held money is amber and hatched; paid money is solid green; everything else is ink on paper. |
| 3 | Splitwise, phone app ([App Store](https://apps.apple.com/us/app/splitwise/id458023433)) | Each expense row says who, what for, how much and who's involved in one line, with avatars of the people in it. Our request cards copy that: the payee, the amount, the line, what for, and one mark per curator (signed, said no, or waiting). |
| 4 | Apple HIG, [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) and [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) | Every step that signs is a sheet with Cancel always visible and a main button that names the outcome ("Sign and pay Kemi $400"). One main button per screen, in a sticky bottom bar in thumb reach. 44px targets. |
| 5 | Material 3, [Bottom sheets](https://m3.material.io/components/bottom-sheets/guidelines) | On phones the sheet rises from the bottom with rounded top corners; from 700px it becomes a centred dialog of the same width. |
| 6 | Ledger, [Clear signing](https://www.ledger.com/academy/topics/ledgersupport/what-is-clear-signing) | The sign sheet reads like a receipt in plain words: who gets paid, how much, from which line, what that line has left after, who has signed already, and that a payout can't be undone. |
| 7 | WAI-ARIA APG, [Dialog (modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) and [Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) | Sheets are native `<dialog>` with focus moved in and back to the opener and Escape to close. Each bar is an image with a whole sentence as its label ("Workshops: $1,200 paid, $400 waiting for signatures, $4,400 left, of $6,000 approved."), and the figures are printed under the bar too. Waiting and Settled are tabs with arrow keys. |
| 8 | `Shawntabrizi/polkadot-chat-agents` chat rules and `lovelaced/mandate`'s worker (both in `docs/research/prototypes.md`) | The room answers every typed message, offers at most four numbered options, never posts the same thing twice, and links back to the exact request on the page. The last signature and any "no" ask for a second confirmation in the room. |
| 9 | Visual: account books and ruled ledger paper ([Ledger, Wikipedia](https://en.wikipedia.org/wiki/Ledger), [Double-entry bookkeeping](https://en.wikipedia.org/wiki/Double-entry_bookkeeping)) | Faint blue rules behind the budget sheet, a margin rule on the left of each card, figures right-aligned in a column, and "paid / waiting / left" as the only three words for money. |
| 10 | Visual: [Newsreader](https://fonts.google.com/specimen/Newsreader) (Production Type) and [IBM Plex Sans](https://fonts.google.com/specimen/IBM+Plex+Sans) | Newsreader for headlines, the fund's name and the big totals; Plex Sans for everything else, tabular figures for money and dates. |
| 11 | `docs/research/product-design.md` (rules 1.10, 2.x, the craft list) | The largest thing on screen is the budget sheet; optimistic updates only with a visible pending state; motion on `transform` and `opacity`, exits faster than entrances. |

## Phone references

| App | Link | What we take |
|---|---|---|
| YNAB | [App Store](https://apps.apple.com/us/app/ynab/id1010865877) | Category rows with a bar and the "available" amount as the bold number; a category that's overspent turns a warning colour. Our "over the line" state while you type is that. |
| Monzo | [App Store](https://apps.apple.com/gb/app/monzo-bank-mobile-banking/id1052238659) | Pending and settled money look different; a calm background with one brand colour; activity as plain rows with the amount on the right. |
| Splitwise | [App Store](https://apps.apple.com/us/app/splitwise/id458023433) | Each item says who paid, what for and who's in it in one row; a group's balance summary sits above the list. Our fund head (totals) sits above the requests the same way. |

What we will not copy: YNAB's month-by-month assigning (a fund's lines are fixed for its life), Splitwise's ads and its debts between people (nobody owes anybody here).

## Signature interaction

**The budget sheet.** One row per budget line the referendum approved, in the order voters saw them. Each row is the line's name, what's left in bold on the right, a bar that is the line's whole approved amount, and the figures under it ("$1,200 paid · $400 waiting · of $6,000").

States of a row:
- **Untouched:** the bar is the plain track colour; "$6,000 left".
- **Paid from:** a solid green segment from the left, the width of what's been paid.
- **Held by an open request:** a hatched amber segment after the green, the width of what open requests are holding, so nobody can ask for money that's already promised.
- **Being asked from (while someone writes a request):** in the ask sheet the lines are buttons. The chosen line shows a dashed outline slice after the amber, the width of the amount being typed, and "left" becomes "$4,400 left after this". It updates on every keystroke.
- **Over the line:** if the typed amount is more than the line has left, the dashed slice stops at the end of the bar, the figure turns the error colour and reads "over the line", and the main button is disabled with the reason under it. The contract would refuse it anyway (`OverLine`).
- **Curator pay line:** carries a small "curator pay" tag; it's the only line a curator's own request can come from.
- **After a payout:** the green segment grows by the request's amount and the amber one shrinks by the same (a 260ms width change), and "left" doesn't change, because the money was already held.
- **Refused, withdrawn or expired:** the amber segment for that request goes back to track colour and "left" grows by that amount.
- **Reduced motion:** colours swap with no transition.
- **Loading / stale:** "Opening the fund's books…" while the first read runs; if a later refresh fails, the sheet keeps the last figures and says what time they were read, with Try again.

It reads the same for everyone: a curator sees what a payout will leave before signing, a payee sees it before asking, and a voter sees where the money went.

## Layouts

**Phone (360 to 500px), one column, designed at 390 by 844 first.** Top to bottom on a fund:
1. The fund's head: name in Newsreader, purpose, the curators by name, and the rule in one sentence ("2 of 3 curators sign each payout. Nobody signs their own.").
2. The vote box: the referendum that funded it, its state and tally, and whether its treasury spend names this fund's account.
3. The budget sheet (the signature interaction), with the totals under it: approved, paid, waiting, left, and top-ups labelled apart from OpenGov money.
4. Requests, as Waiting and Settled tabs; each card shows the payee, amount, line, what for, curator marks, and its buttons (Sign, Say no, or Withdraw for the payee).
5. How a fund works, in five short steps.
6. A sticky bottom bar: "Ask to be paid", and for curators "Add CASH" and "Note the referendum".

On the landing screen: one sentence, three lines of why, the hero picture of a real fund, and "Open the test fund" with "See the sample fund" beside it.

**Desktop (960px and up), adapted from the phone:** a centred page up to 1120px with room at the top for paseo.li's floating bar. Two columns: the head, vote box and budget sheet on the left, the requests on the right, so a curator reads the line and the request side by side. The landing page puts the hero beside the words. Text lines stay between 45 and 75 characters.

Why: on a phone the questions are "what's left?" and "what's waiting for me?", so the budget sheet comes first and the action bar is in thumb reach. On a desktop a voter or curator is reading a whole fund, so the lines and the requests sit next to each other.

## Components and states

| Component | States |
|---|---|
| Button (primary, default, ghost, danger) | rest, hover (fine pointers only), pressed, focus-visible (3px blue ring), disabled (with the reason in words beside it), loading (says what is happening: "Signing…") |
| Budget row | untouched, paid from, held, being asked from, over the line, curator pay; loading; stale |
| Vote box | checking, no referendum names the fund yet, a referendum's proposal names this fund (ongoing with which side leads, approved, or another end) and whether it came after the lines were fixed, a noted referendum that doesn't name the fund or has ended (a warning), treasury spends to the fund, Paseo unreachable |
| Request card | waiting (with "needs N more", and why: "Rafael isn't verified, so all three sign"), paid, refused, withdrawn, expired; your own request (Withdraw); already signed by you |
| Ask sheet | choose a line, amount (with the live slice), what it's for (160 characters), an optional link; how many signatures it will need and why; review, approve in the app, sending, done, rejected, failed with the reason in words |
| Sign sheet | receipt of who, how much, from where, what's left after, who has signed; "this is the last signature: it pays Kemi now"; the same sending states |
| Say no sheet | what saying no does, and whether it closes the request |
| Add CASH sheet | amount, the two steps (let the fund take it, then add it), each with its own state |
| Note the referendum sheet | referendum number, what the page will check |
| Demo bar | Viewing as (Kemi, Ana, Tomasz, Joy, Rafael, a voter), the four stages as links |
| Pages | loading, broken link ("That fund link is missing part of its address"), fund not found, Paseo unreachable (Try again), outside the app (read only, with a copy-the-app-link sheet) |

Toasts enter from below in 260ms and leave faster; sheets rise from the bottom on phones.

## Contract

`OpenBooks.sol` on Paseo Asset Hub (pallet-revive). One contract per fund. No owner, no admin, no pause, no upgrade, and no function changes the name, purpose, lines, curators or threshold after it is deployed.

| Function | Who can call | What it changes |
|---|---|---|
| constructor | whoever deploys the fund, before its referendum | name, purpose, lines with approved amounts, which line is curator pay, curators, threshold, whether signers must be verified people |
| `topUp` | anyone | takes CASH from the caller (after an approve) and counts it as a top-up, apart from the money OpenGov sends |
| `ask` | anyone | holds the amount on the line for the caller; refuses more than the line has left (`OverLine`); a curator can only ask from the curator pay line (`CuratorPayWrongLine`); records the payee's personhood status and alias, and sets how many signatures it needs: the threshold, every other curator for a curator's own pay, or every curator when the payee isn't a verified person |
| `sign` | a curator, while the request is open | one signature per seat (`AlreadyVoted`); not the payee's account or the payee's personhood alias (`SelfSign`); not two seats held by one person (`SameHuman`); only verified people when the fund says so (`NotAPerson`); the signature that reaches the number pays the payee, if the fund holds the money (`NotFunded`) |
| `refuse` | a curator, while the request is open | records a no; closes the request and frees the hold once too few curators are left to reach the number |
| `withdraw` | the payee, while open | closes the request and frees the hold |
| `expire` | anyone, after 30 days | closes an unsigned request and frees the hold |
| `noteReferendum` | a curator, once | records which referendum funds the fund; the page checks the claim on Asset Hub |

Views: `info()`, `lines()`, `curators()`, `getRequest(id)`, `requestsFrom(from, count)`, `signerPersons(id)`. Events for every change.

How the attacks are stopped:
- **Paying yourself:** the payee can't sign their own request by account or by personhood alias, and a curator's own pay needs every other curator's signature.
- **One person, two seats:** two signatures with the same personhood alias on one request fail (`SameHuman`).
- **Spending past what voters approved:** asks are checked against what the line has left after open holds; paid and held never pass approved (a fuzz test checks this).
- **Acting twice or out of order:** every write checks the request is open and in time (`NotOpen`, `TooLate`), and a second vote from a seat fails.
- **Griefing by asking and never closing:** a request holds a line for at most 30 days; anyone can expire it after that, and the payee can withdraw it.
- **Paying with money the fund doesn't have:** the last signature fails cleanly with `NotFunded` instead of leaving a half-paid request.
- **Reentrancy:** state changes before the CASH transfer; a failed transfer reverts (`TransferFailed`).

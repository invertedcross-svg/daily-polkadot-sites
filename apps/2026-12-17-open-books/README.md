# Open Books

**Spend a fund that OpenGov voted for the way voters were promised.** The budget lines are fixed before the vote, two different real people sign every payout from the Polkadot app's Chats, and anyone can watch every line drain.

Live on Paseo: [open-books-dec17.paseo.li](https://open-books-dec17.paseo.li) · in the Polkadot app: `open-books-dec17.paseo` · try the [sample fund](https://open-books-dec17.paseo.li/#demo)

| The sample fund on a phone | Kemi asking to be paid, with the line it would leave |
|---|---|
| ![The sample fund as Ana, a curator: Kemi's $400 request for two workshops waits above the budget sheet, with a Sign Kemi's $400 button pinned at the bottom](public/hero/fund-phone.png) | ![The ask sheet as Kemi: $400 typed, Workshops chosen with a dashed slice showing $4,400 left after this, and the Ask button pinned at the bottom](public/hero/ask-phone.png) |

| On a desktop, Ana about to sign Kemi's request |
|---|
| ![The sample fund on a desktop: the budget sheet beside Kemi's waiting $400 request, with Sign Kemi's $400 in the action bar](public/hero/fund-desktop.png) |

All three are the [sample fund](https://open-books-dec17.paseo.li/#demo) on the live site. Inside the Polkadot app, the fund has its own room in Chats, where a request arrives with what's left on its line ([screenshot](proof/app-chat.png)).

## Why it's useful

OpenGov votes millions of dollars to bounties and programs every year, and after the vote the money goes quiet. Curators sign payouts in a multisig tool, talk about them in a Telegram group, and report in a spreadsheet months later, if at all. The forum is full of the result: curators paying themselves just before a bounty closes, "65% of bounties lack monthly reports", voters who "voted Aye on a promise that was never delivered" (sources in [PRODUCT.md](PRODUCT.md#complaint-mining)).

Ana in Lisbon, Tomasz in Kraków and Joy in Manila curate the Polkadot education fund 2027: $60,000 in five lines that voters approved. With Open Books:

- **The lines voters saw are the lines that are spent against.** Guides $18,000, Workshops $6,000, Translations $9,000, Events $21,000, Curators $6,000. No one can move money between them or ask for more than a line has left.
- **Kemi in Lagos asks to be paid in a minute.** She picks Workshops, types $400 and what it's for, and sees "$4,400 left after this" before she sends it.
- **Curators sign from the chat they already read.** The fund's room in Chats posts Kemi's request with what the line has left; Ana replies 1 to sign, Tomasz too, and Kemi is paid $400 in CASH there and then.
- **Nobody signs their own pay, from any account.** The Polkadot app's proof of personhood lets the contract refuse a payee's second account and one person holding two seats. A curator's own pay comes only from the Curators line and needs every other curator.
- **Voters see it the moment it happens.** The page shows each line draining, every request with who signed or said no and why, and the referendum that funded it, read from Asset Hub.

## How it works

1. **A fund is deployed before its referendum** with its name, purpose, lines, curators and how many sign (2 of 3 in the sample). Nothing about it can change later.
2. **The referendum pays the fund.** Its Treasury spend names the fund's account; the page reads the referendum and the spend on Asset Hub and says whether they match. Money a curator adds is labelled as a top-up, apart from OpenGov's.
3. **Someone asks to be paid** from a line, with what it's for and an optional link. The amount is held on that line straight away.
4. **Curators sign or say no**, on the page or in the fund's room in Chats. The signature that reaches the number pays the person. If the Polkadot app hasn't verified the person asking, all three sign.
5. **Anything unsigned after 30 days** can be closed by anyone, and its hold goes back to the line.

Each fund has a **room in Chats**. It posts each new request and each payout once, answers a typed question ("status"), offers numbered options (1 Sign, 2 Read it on the page, 3 Say no), asks for a second confirmation before the last signature or a no, and reminds a curator three days before a request runs out unsigned.

## Why Polkadot

- **A contract on Paseo Asset Hub holds the fund, in CASH** (`contracts/OpenBooks.sol`, the test fund is at `0x4ceac36f136faa35f1b346dfc8c15efdd2121651`). CASH is the dollar coin the Polkadot app shows; on Asset Hub it's the pUSD asset (id 50000413, 6 decimals), and the fund takes it through the asset's ERC20 address. Every rule above is code: the lines, the signatures, the holds, the 30 days and the payouts.
- **OpenGov and the treasury are on the same chain.** The page reads `Referenda.ReferendumInfoFor`, the proposal's preimage and `Treasury.Spends`, and checks that the proposal pays this fund's account.
- **Proof of personhood.** The contract asks the personhood precompile about everyone who asks and signs, and uses the alias it gives per product to stop self-payment and double seats. No other chain gives an ordinary app user this.
- **The Polkadot app is the product's home.** Signing through the app's signer, a worker that runs a room per fund in Chats, reminders through the app's notifications, the person's username, Open Books' storage in the app, and links that open a request inside the app.

## For developers

- `src/domain`: the fund rules mirrored from the contract (`fund.ts`, property-tested with fast-check so that no line is ever overspent), money and names.
- `src/chain`: Paseo (`paseo.ts`), OpenGov (`governance.ts`), the Polkadot app (`host.ts`) and an in-memory chain for the demo and tests (`fake.ts`).
- `src/worker`: the product chat. `bot.ts` is the room; `logic.ts` decides what it says and which numbered options it offers.
- `contracts`: `OpenBooks.sol` with Foundry tests, a fuzz test and a smoke test that runs after deploy.
- Tests run in CI (`.github/workflows/quality.yml`): `npm test`, `tsc`, the build, Foundry, Playwright screenshots on phone and desktop in light and dark, and axe.

Design notes are in [DESIGN.md](DESIGN.md), the product pitch in [PRODUCT.md](PRODUCT.md) and the reviews in [REVIEW.md](REVIEW.md).

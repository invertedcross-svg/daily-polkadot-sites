# Fifty Across

![A phone. A pixel-art sunrise behind two gray 1990s windows. The upper one holds the first four rows of a crossword, partly filled in, with the clue "A detective follows them". The lower one holds the locked rows, dithered gray, with the same answer running on into them in yellow. A green button between them reads "50¢ Open the rest".](public/hero/hero-start.png)
![The same phone after paying. The two windows have become one, all nine rows are open, and the letters already typed are still there.](public/hero/hero-opened.png)

For people who like a good crossword and don't want a subscription: solve the top half free, then open the rest for 50¢, straight to the person who made it.

1. Ruth opens "Short Days" and fills in the free half. One answer runs on into squares that are still locked.
2. She taps **Open the rest**. 45¢ goes to Dev, who made it, and 5¢ to June, who tested it.
3. The halves join, her letters where she left them.
4. She finishes in 24 minutes and signs. She's the 24th on the list.
5. That evening Dev sees 41 people opened it, and $18.45.

## What the chain does for her

- **The money** moves from her to the maker in one step. Nobody holds it or takes a cut.
- **The puzzle's file** is found by its fingerprint, so nobody can swap a clue. The locked half is encrypted, and paying gives the key.
- **The list** takes a name only from someone holding the finished grid, without showing a letter of it.

The contract is `contracts/FiftyAcross.sol`, on Paseo, a test network. The money is test CASH.

## Open it

In the Polkadot app, open `fifty-across-dec23.paseo`. In a browser: [fifty-across-dec23.paseo.li](https://fifty-across-dec23.paseo.li/), or [the sample](https://fifty-across-dec23.paseo.li/#demo=start), which needs no account.

The same grid can be solved, paid for and signed in the app's Chats.

## Not tested inside the app

Paying, signing, the chat, notifications and storing a new puzzle's file have run on the sample and in tests, not on a phone. The contract's part, a sale and a signature included, has run on Paseo.

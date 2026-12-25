# Last Bunch

![A phone with a lilac table on it. "5 left", over two rows of clay flowers where five stand and nine have left only their dents. Under them a price, $8.00, as big as the screen is wide, rolled from orange clay with thumbprints in it, and a slab that reads "Take a bunch, $8.00". Beside the price: "Falls to $7.50 in 0:23".](public/hero/hero-start.png)
![The same phone a few minutes later. The flowers are gone and the price has stopped at 6.50. Under it a yellow thumbprint, and beside it a smaller $1.50 in green clay, "comes back". Below, a green button, "I have them", and "The price stopped. Pick up at Alder Street market by 2:30 pm, and the rest comes back.".](public/hero/hero-last-bunch.png)

For a flower grower with a few bunches left at closing time, and whoever is walking past: one price that keeps falling, and everyone who says yes pays the final one.

1. It's 1 pm on Saturday. Wren has 14 bunches left and opens them at $12.00, falling 50¢ every 3 minutes, never under $4.00.
2. Nora scans the sign on the stall at $8.00 with 5 left. She says yes and starts walking.
3. Four more people follow. The last bunch goes at $6.50, and the price stops there for everybody.
4. At the stall Nora taps **I have them**. Wren gets $6.50 and Nora gets $1.50 back.
5. Next Saturday her chat says Wren has opened again.

## What the chain does for them

- **Nobody holds the money but the rules.** A contract keeps each yes until the flowers change hands, works out the price from the clock, and pays both sides.
- **Your yes is a ceiling.** You pay the final price, which can only be the same or lower.
- **Nobody at the stall?** Take all of it back, once a quarter of an hour has passed since anyone was served.

The contract is `contracts/LastBunch.sol`, on Paseo, a test network. The money is test CASH. The clay was modeled and lit by `clay/clay.c`, a small renderer written for this.

## Open it

In the Polkadot app, open `last-bunch-dec24.paseo`. In a browser: [last-bunch-dec24.paseo.li](https://last-bunch-dec24.paseo.li/), or [the sample](https://last-bunch-dec24.paseo.li/#demo=start), which needs no account.

The same sale can be followed, paid and collected in the app's Chats. Type a price there, and the chat speaks up when it comes.

## Not tested inside the app

Paying, collecting, the chat, notifications and the live "watching" count have run on the sample and in tests, not on a phone. A whole small sale has run on Paseo outside the app.

# One Each

<img src="public/hero/hero-start.png" alt="The first screen on a phone, a small form made of words: give away 12 loaves, with a minus and a plus, Saturdays, 10 am, at the side door, one each. Below, a crowd of 16 paper people, 12 of them holding a loaf and four in violet: 16 want one? A draw picks 12. Then a line with the violet people in front: whoever misses out goes first next week. A yellow button says Get the link, and under it is what they see: a button, One for me, from Corner Bakery." width="260"> <img src="public/hero/hero-counter.png" alt="The giver’s screen at the counter: 5 of 12 loaves handed over, a tray with seven left, and the line Number 10 just took one, above the numbers 1 to 12 with the used ones filled in." width="260"> <img src="public/hero/hero-got.png" alt="The screen of someone who got one: your number, 8, the side door, until 12 pm. A dark paper person holds a loaf. The yellow button says I’m here, to be pressed at the side door." width="260">

For anyone with fewer of something than there are people who want it: say what you're giving, how many and when, and send one link. Everybody real gets one chance, and whoever misses out goes first next time.

You set all of it: the thing in your own words, its shape and color, how many, where or by code, which day, how often, and who may take one. The loaves, tickets and keys are examples.

1. On Tuesday a bakery types "loaves", 12, side door, Saturday at 10, every week.
2. 16 people open the link and tap once. Being first changes nothing.
3. On Saturday the contract draws 12 of them. Each gets a number.
4. At the side door they press **I'm here**, and the baker's screen fills in.
5. At noon, loaves nobody came for go to the next in line. Whoever still missed out goes first next Saturday.

## What the chain does for them

- **One to a person, with no names.** The Polkadot app shows that someone is real without saying who.
- **Nobody picks the winners.** A block that doesn't exist yet decides, so the giver can't favor a friend.
- **A missed turn is kept,** by a contract and not by whoever runs the list.
- **Codes reach one phone each,** sealed, for things with no counter.

The contract is `contracts/OneEach.sol`, on Paseo, a test network. It holds no money.

## Open it

In the Polkadot app, open `one-each-dec28.paseo`. In a browser: [one-each-dec28.paseo.li](https://one-each-dec28.paseo.li/), or [the sample](https://one-each-dec28.paseo.li/#demo=start), which needs no account.

The chat does all of it: "12 loaves, side door, Saturday 10 am, every week".

## Not tested inside the app

Proving you're a person, getting in line, the counter, codes, the chat and notifications ran on the sample and in tests, not on a phone. One real draw between two test accounts ran on Paseo outside the app.

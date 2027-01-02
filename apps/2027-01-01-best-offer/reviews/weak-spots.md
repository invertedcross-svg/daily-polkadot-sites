# Weak spots

## Not proven
- Nobody has used it inside the Polkadot app on a phone. Signing, the photo upload, chat, reminders and the clock's web address ran only on the sample, in tests, and in one script-run sale on Paseo.
- The public clock (drand) is asked for over the web. If the app refuses that address, a phone opens only its own offer and the others wait for a phone that can.
- The contract's tests ran on a small EVM we wrote for them and in CI. Nobody outside has audited it.

## What it cannot promise
- It can't tell whether the guitar is as described. The money waits until the buyer taps "I have it", so look first.
- One person can make several offers from several accounts. Each one needs the whole sum put in.
- The seller may ask a friend to offer. A friend who wins has to pay, and there is no number to push up, but the friend can give the thing straight back.
- Someone who makes an offer that won't open loses a tenth of the sum, not more.
- Any phone that opens the page or the chat after the closing second opens every offer in one call. If some are still shut twelve hours later, anyone can close the sale without them, and each costs its maker a tenth. So someone could open only their own and hope no other phone looks for twelve hours. If none was opened, everyone gets everything back.
- The clock is run by a group of organizations. If enough of them worked together they could open offers early.

- Only silence costs a winner money. One who never came but says it was never handed over gets everything back, because nobody can prove who was there. The seller then sees who was next and can put it up again with one tap.
- The two sides don't agree a time in the product. The sale has a last day to collect, and a place.

## What it reveals
- How many offers there are and when each came, before closing. Every amount and account after closing, for good.
- Where to collect the thing. A seller who doesn't want their address on a public poster can write a street corner.

## Limits
- At most 40 offers on one thing. Photos last about two weeks. Paseo is a test network and can be reset.
- A photo with a busy room behind it keeps its background. Only a plain wall is cut away.

## Finish, left as is
- The winner's sum stands in the last bar and again large: the large one is the answer, the bar shows where it sat.
- A poster with no offers keeps eight pale bars. They are the places for them.
- Names are set as large as the poster allows, so their sizes aren't the five in `direction.json`.
- A photo that keeps its background stays a rectangle, and its edges are trimmed on a phone.
- 'I have it' and 'Get it back' look the same on purpose: neither is the answer we want.

## A hostile person
- *Fills a sale with empty offers:* each needs the whole sum, and taking one back frees its place.
- *Copies someone's shut offer:* the copy is tied to the first person's account, so it never opens.
- *Sends an old action again:* an offer, a payout and a pickup each count once.
- *Blocks payouts with an account that refuses money:* the others are paid, and that one's money waits to be fetched.

## A confused person
- *Two tabs, or a refresh while signing:* the page reads the chain again, and an offer made twice replaces the first.
- *Changes their phone before closing:* their own number isn't shown, but the offer still opens with the others.
- *Comes late:* the money waits two days for an answer before a tenth can be kept.

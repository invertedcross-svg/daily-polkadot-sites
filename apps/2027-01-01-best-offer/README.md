# Best Offer

![A poster on a phone: the words Red guitar in tall black letters, a red guitar standing in front of eight lime bars, each with a black block where its price is, then $255 with minus and plus, and a black button that says Seal my offer.](public/hero/start.png)
![The same poster on Sunday at 6: the black blocks have turned into prices, the best bar is black, and $310 stands in lime under it. Tomas has the best offer.](public/hero/open.png)

For anyone with one of something and several people who want it: a second-hand shop, someone moving house, a school auction. Put up one photo and share the link. Everyone makes one shut offer with the money already in, and they all open together.

## A week with it

1. Noor puts up a red guitar: from $150, opens Sunday at 6 pm, and everyone puts in $400.
2. Eight people seal an offer. Noor sees eight black blocks and no numbers.
3. Sunday, 6 pm: they open. Tomas's $310 is best.
4. One tap sends $90 back to Tomas and $400 to everyone else. His $310 waits.
5. Tomas says he's coming Tuesday at 11, collects the guitar and taps "I have it". Noor is paid.

If he backs out, he loses $40 to Noor, and she can ask Ines, who was next at $285.

## What is on chain, and why it matters

- **The money** sits in a contract that nobody runs. It can only go to the seller or back.
- **The offers** are locked to a number that a public clock publishes at the closing second. Until then nobody can read one: not the seller, not us.
- **The photo** is kept by its fingerprint, so a seller can't swap it once offers are in.

After closing anyone can see every amount and the accounts that made them. Everyone puts in the same sum, so the money gives no offer away.

Contract: `0x289e70df4e583f0d3220b6c13c3e4e2c854fbbb7` on Paseo Asset Hub Next. Money is test CASH.

## Open it

In the Polkadot app, open `best-offer-jan01.paseo`. In a browser, [the sample](https://best-offer-jan01.paseo.li/#demo=start) plays the week above.

The chat does it too: paste a link, say a number, and it seals the offer.

## Not tried in the app

Nobody has run it inside the Polkadot app on a phone yet: signing, the photo upload, the chat, the reminders and the public clock have only run on the sample, in tests and in one sale on Paseo by script.

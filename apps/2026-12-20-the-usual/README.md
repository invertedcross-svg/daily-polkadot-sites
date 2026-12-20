# The Usual

**A standing order for your Saturday loaf.** Regulars of a small home bakery set their usual once, with a weekly limit; every Thursday at the cutoff it buys itself, the receipt lands in the bakery's room in the Polkadot app's Chats, and the baker bakes to a final, paid list.

Live on Paseo: [the-usual-dec20.paseo.li](https://the-usual-dec20.paseo.li) · in the Polkadot app: `the-usual-dec20.paseo` · watch the [sample week](https://the-usual-dec20.paseo.li/#demo)

| Mira's card on Wednesday | Thursday 8 pm: bought | Ines's bake list |
|---|---|---|
| ![Mira's usual at Small Hours Bakery on a phone: under a photograph of the loaf, a kraft punch card with eight round slots, six cut through to the crust beneath, one stamped skip and the last dashed with Thu 8 pm, and a ticket under it: "On for Saturday."](public/hero/wednesday-phone.png) | ![After Thursday's cutoff, under the dark crumb of the night of the run: the eighth slot cut through to the bread and the ticket "Bought for Saturday."](public/hero/thursday-phone.png) | ![Ines's bake list on a phone: 57 set enormous over a dark photograph of sourdough crumb, and "to bake for Saturday 26 Dec. The list is final."](public/hero/bake-phone.png) |

All three are the [sample week](https://the-usual-dec20.paseo.li/#demo) on the live site. Inside the Polkadot app, each regular also has a room per bakery in Chats, and the baker has one for the bake list.

## Why it's useful

Home bakers run their weekly bread clubs on a standing list in a note, a Google Form and a monthly Venmo request: regulars forget the form, skips arrive as texts, and the count is done by hand on Wednesday night (sources in [PRODUCT.md](PRODUCT.md#complaint-mining)).

- **Your loaf is ordered and paid without a weekly form.** It buys itself at the cutoff, never above the limit you set.
- **Skipping a week is one tap,** on the page or by replying 1 in the bakery's room in Chats, until Thursday at 8 pm.
- **The baker gets one final, paid number,** with the dough worked out, and is paid when pickup is over.

## How it works

1. **The baker writes the bakery:** a menu with prices and spares, pickup day and window, and when orders close. They share one link.
2. **A regular starts a usual** from that link: the loaves, every week or every other week, and how many weeks to allow. One approval in the Polkadot app allows The Usual's contract to take up to that much CASH, a week at a time.
3. **Until the cutoff,** regulars skip a week or buy a spare, in the page or in their room in Chats.
4. **At the cutoff the baker taps once** ("Buy this week's usuals", or replies 1 in the bake list room). Each usual buys itself inside its limit and leaves a receipt; anyone short is told and left off the list. The page shows the final count and the dough plan.
5. **On pickup day** the baker marks the bake out of the oven and ticks bags as they go; after the window the week's money is collected.

## Why Polkadot

- **The standing order is a contract on Paseo Asset Hub** (`contracts/TheUsual.sol`). It acts for each regular every week inside the limit they set, from an allowance they approved once, and writes a receipt per week that anyone can check. No payment company holds the card or the list.
- **The money is CASH,** the dollar coin the Polkadot app shows, and it waits in the contract until pickup is over: the baker collects after a baked week, and regulars take it back from a cancelled or unbaked one.
- **The Polkadot app is where the week happens:** a room per bakery in Chats for every regular and one for the baker, notifications for receipts and "out of the oven", and "I'm at the door" sent live over the statement store.

[Open The Usual](https://the-usual-dec20.paseo.li) · [Product](PRODUCT.md) · [Design](DESIGN.md) · [Review](REVIEW.md)

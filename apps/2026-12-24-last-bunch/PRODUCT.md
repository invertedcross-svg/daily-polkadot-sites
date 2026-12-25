# Last Bunch

## Person

Wren Halloran grows cut flowers and sells them on Saturdays at the Alder Street market. It is 1 pm, the market shuts at 2, and 14 bunches are left that won't last to Monday. Nora Quist lives four streets away and likes flowers.

## Problem

Every market day ends the same way: hold the price and bin the flowers, or cut it and teach people to come late.

- "That certain sort of customer waits until the last half hour of the market and then offers a vastly reduced price to buy the wilted bouquets. Usually, I refused and took them home to turn into eggs." [Shawnee, flower farmer](https://lists.ibiblio.org/sympa/arc/market-farming/2007-08/msg00036.html)
- "They're all sort of getting away from the practice because it encourages people to wait to the end" [Nemroz, on last-hour discounts](https://www.foodtalkcentral.com/t/what-farmers-markets-have-discounts-before-they-close/3025/12)
- "You can sell it to me now for half price, or load it back on your truck" [ipsedixit, a shopper](https://www.foodtalkcentral.com/t/what-farmers-markets-have-discounts-before-they-close/3025/3)
- "And I can't go up on my price because the customers expect the price I set." [A stallholder, quoted by William Jones](https://lists.ibiblio.org/sympa/arc/market-farming/2005-12/msg00133.html)
- "Whatever we don't give out, we have to essentially throw away" [Marty Earp, LoJo's Salsa](https://www.koaa.com/colorado-culture/where-does-unsold-farmers-market-food-go-colorado-springs-vendors-explain)
- "The time when you'll find discounts is also the time when you might not find specific things you want." [robert](https://www.foodtalkcentral.com/t/what-farmers-markets-have-discounts-before-they-close/3025/5)

## Today

The task: sell 14 bunches in the last hour.

- **A chalkboard, "half price".** Only people standing there see it, and anyone who paid full price at noon feels foolish.
- **Haggling.** A new price for each person, one at a time, while packing the van.
- **A post to followers.** Forty likes, no promises.
- **A surprise-bag app.** The app sets the discount and takes a share, and buyers can't see what they get.

## Why this wins

First minute at the chalkboard: ask "would you take five?". First minute here: Nora scans the sign, sees $8.00 falling and 5 left, and says yes. She walks over. When the last bunch goes at $6.50, everybody who said yes pays $6.50, and her $1.50 comes back.

An early yes pays the same last price as a late one, so hovering gains nothing except a gamble on the very last bunch.

Polkadot is the reason. Eleven people are promised a price nobody knows yet. A contract holds their money, reads the price off the clock, stops it, and returns each difference. If Wren held the money, she would be asking strangers to believe her when she says where it stopped. By card, a $1.50 refund costs more than it is worth sending.

## Shape

`open-public`, not used before: anyone who walks past can join, and the rules keep it fair with no organiser. Nearest:

- **The Usual** is a standing order for regulars at a fixed price. This is a live price for strangers.
- **Fair Shake** draws lots for places. Here nobody is drawn: you decide what it is worth.
- **Reserved** books a table for later. This is over within the hour.

## Scenario

The sample is Saturday, December 19, 2026, at 1:24 pm.

- **1:00:** Wren opens 14 bunches of paperwhites and eucalyptus at $12.00, falling 50 cents every 3 minutes, never under $4.00, until 2:00. Collect by 2:30.
- **1:12:** A man with coins buys one at the stall for $10.00. She takes it off the count.
- **1:24:** $8.00. Eight people are in, five bunches are left. Nora says yes.
- **1:27 to 1:33:** Theo, Ana and Joss follow. Marguerite takes the last at $6.50. It stops.
- **1:41:** At the stall Nora taps "I have them". Wren gets $6.50, Nora gets $1.50 back.
- **2:35:** Thirteen at $6.50 and one at $10.00: Wren drives home with $94.50 and no flowers.
- **Next Saturday, 1:02:** Nora's chat says Wren has 9 left, from $12.00.

## Scope

**Core action:** say yes to a falling price.

1. The price now, how many are left, and one button. (haggling)
2. One last price for everybody, the difference returned. (it encourages people to wait)
3. "Tell me at $6": the fall is fixed, so the phone knows the exact minute. (you might not find what you want)
4. Collect: "I have them" pays the grower and returns the change in one tap.
5. Open a stall: how many, from, down to, until when. "Same as last week" is one tap. Bunches sold for coins come off the count.
6. All of it in the chat, and word when a stall you bought from opens again.

**Largest thing on screen:** the price now.

**Will not:** deliver, rate people, take a share, or sell more than one bunch to an account.

**The reviewer's points:**

- **Lowest price.** Wren sets it and it is on the screen. If bunches are left at closing, everybody pays the price the clock ended on, never less than that.
- **Fake buyers.** A friend of Wren's could take the last bunch early. No screen says she can't. The promise is: never more than the price you said yes to. One bunch per account; one person with two accounts could still take two.
- **Waiting.** The number left is as visible as the price.
- **Chat.** The price, the yes, the stop, the change and next Saturday's opening all arrive there.

**When it goes wrong:** rain, and Wren calls it off: everyone gets everything back. A buyer who finds nobody at the stall takes the money back, and that account can't buy from that stall again. While others are collecting it waits: someone served in the last 15 minutes is the sign that Wren is there. A buyer who never comes has still paid, because the bunch was kept for them.

**What a stranger still sees:** each account, the first name given, the minute and the price of its yes.

**How long it lasts:** a sale is over in 90 minutes, and money not collected can be taken out later. This is a test network and can be reset.

## Stack

**`contracts`: the clock and the till**
- Can do: say yes to a price that isn't final and know it can only drop.
- Core step: the yes. The contract works out the price from the time, counts the bunches, and fixes the last price.
- On a server: whoever runs it can say it stopped at $8.00.
- `Revive.call`, `ReviveApi.call`. Needs `ChainSubmit`. Without it: watch the price.

**`assets`: CASH**
- Can do: have $1.50 back without asking.
- Core step: the approval and the yes go out under one signature; collecting pays both sides.
- On a server: card fees on both the $8.00 and the $1.50.
- `Assets.approve_transfer`. Without it: the screen says how much is missing.

**`statements`: who is watching, who is walking over**
- Can do: see "7 watching, 5 left" and decide. Wren sees "Nora, 5 minutes away" and keeps the bunch out.
- Core step: beside the price, before the yes; after it, on the way.
- On a server: the same, with another login. Without it: the count from the contract.
- `StatementStoreClient`. Needs `StatementSubmit`.

**`app`: chat, notifications, name**
- Can do: be told at $6.00 with the page shut; say yes in the chat; have a first name for the list without typing.
- On a server: another app to install at a market stall.

**Depth.** `algorithm`: a descending-clock auction with one price for all (Vickrey 1961), with the promises as properties. `multiparty`: falling, stopped, collecting, closed, with a way out in each. `realtime`: watching and walking, with the contract polled when signals fail.

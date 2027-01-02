# Best Offer

## Person

Anyone with one of something and more than one person who wants it.

- **A second-hand shop** puts out five finds a week, each with its own poster.
- **Someone moving house** sells a guitar, a sofa, a bike.
- **A school or a club** runs its charity auction: twelve lots, one link.

The seller sets the thing, the lowest price, the closing time and the place to collect. The moment: three people have asked "what's your best price?" and none of them has paid.

## Problem

It comes with every thing sold. The seller names a price and is haggled down, or waits for offers and is left with a promise. The buyer names a price and can't tell whether a rival is real.

- "There seems to be an increase in the number of offers, that I as a seller have accepted, and then never get paid for." ([eBay Community](https://community.ebay.com/forum/selling-57920/topic/accepted-offers-that-never-get-paid-for-492847/?focus_post=1916599))
- "Maybe once a month someone will put in an offer that is accepted but never paid." ([same thread](https://community.ebay.com/forum/selling-57920/topic/accepted-offers-that-never-get-paid-for-492847/))
- "the person won the bid 3 wks ago, but has completely ghosted" ([eBay Community](https://community.ebay.com/forum/selling-57920/topic/ghosted-by-buyer-who-bid-won-item-135602/))
- "every seemingly interested buyer eventually flaked out." ([Apartment Therapy](https://www.apartmenttherapy.com/how-i-sold-my-couch-on-facebook-marketplace-37410429))
- "multiple bids are placed by zero-feedback users that drive the price significantly up" ([eBay Community](https://community.ebay.com/forum/selling-57920/topic/shill-bidding-file-complaint-139379/))

## Today

- **Messages on a marketplace:** every offer is free to make, so most mean nothing.
- **An online auction:** bids are public, so they can be pushed up. The winner can still not pay. eBay takes 13.6% in most categories.
- **Sealed bids on paper:** fair if you trust whoever keeps the box.

## Why this wins

**First minute there:** post a photo, answer "is this available?" nine times. **Here:** one photo becomes a poster, and everyone who answers it has already put the money in.

Every offer stays shut until the closing second, and nobody holds the key before then: not the seller, not us. It is locked to a number that a public clock publishes at that second. Then any phone can open all of them.

A server could promise this. It could also look. And it would hold everyone's money.

## Shape

`sealed-offers`: many people each make one hidden offer with money behind it, and all of them open together. New.

- **Last Bunch** finds a price in public as it falls. Here nobody sees a price until the end.
- **Any Requests** ranks piles of money in the open. Here the ranking is hidden.
- **Sign Off** holds one client's money for one job. Here many people's money waits, and all but one get it back.

## Scenario

Monday: Noor, who runs Alder Street Finds, puts up five things. The red guitar: from $150, closes Sunday 6 pm, everyone puts in $400.

Tuesday to Saturday: eight people make an offer. Tomas offers $310. Ines offers $265 and changes it to $285. Noor sees eight shut offers and no numbers.

Sunday, 6 pm: they open together. Tomas's is best. $90 comes back to him, and $400 to each of the others. His $310 waits.

Tuesday: Tomas collects the guitar, and taps "I have it" at the counter. Noor's phone says Paid. She lets go of the case.

The same week Jun, who is moving out, sells an armchair from $60. Nobody comes on the day: Jun says so, the buyer doesn't answer, and $20 is Jun's. Jun asks Ana, who was next at $130, and she takes it.

Every name, amount, time and place here is something the person setting it up types in.

## Scope

**Core action:** make a shut offer.

1. A poster from one photo. The app cuts the thing out when the wall behind it is plain. ("Is this available?")
2. Everyone puts in the same amount, so it can't give an offer away. (offers never paid)
3. All offers open at the closing second. (bids that push a price up)
4. The money waits until the buyer has the thing in hand. (the winner who vanishes)
5. A stall: one link for everything a seller has. (selling full time)

**It won't:** ship things, judge whether the guitar is as described, or take a share.

**What the reviewer asked for:**
- *Hidden price, visible money:* everyone puts in the same amount, set by the seller. Offers go up to it.
- *Who opens the offers:* each is locked to the closing second with a public clock (drand). Any phone can open all of them after it. Nobody has to come back.
- *An offer that won't open:* only its maker can have spoiled it. It costs them a tenth, and it can't win.
- *Pickup:* the buyer taps before the thing leaves. The buyer can say when they will come. Backing out costs the buyer a tenth of the sum, which is the seller's, whether they say so or never come and never answer. If the two disagree about who didn't turn up, that tenth is lost to both, so neither gains by lying. Silence from both: it all goes back. When a sale falls through, the seller can ask whoever was next, at their own price.

**What a stranger can see on the chain:** each poster, how many offers it has and when each came, every amount after closing, the accounts (not names), and where to collect.

**How long it lasts:** photos stay about two weeks, so a sale closes within seven days and is collected within five more. The result stays in the contract. This is a test network and can be reset.

**The largest thing on screen:** the thing itself.

## Stack

**contracts**: everyone puts in the same sum and gets it back unless they win. Used at offer, opening and pickup. On a server, whoever runs it holds the money and could read the offers.

**assets**: CASH moves in the core action, in and out of the contract. Without it an offer is only words.

**bulletin**: the seller's photo, fetched by its fingerprint and checked. A seller can't swap the picture after offers are in.

**app**: a chat where a seller hears "8 offers, all shut", everyone hears the result, and the winner taps "I have it".

**Depth:** `crypto` (offers locked to a future second with pairing-based encryption, then checked against a fingerprint on the chain), `multiparty` (offering, opening, pickup, with a deadline and a way out at each), `storage` (photos checked and their end date handled).

| Capability | Call | Needs | Without it |
|---|---|---|---|
| contract | `ReviveApi.call`, `Revive.call` | ChainSubmit | The sample |
| bulletin | `CloudStorageClient.store`, `fetchBytes` | BulletinAllowance | A poster of words |
| chat | `getChatManager` | none | The page |
| notifications | scheduled for the closing second | Notifications | The chat |
| public clock | `fetch` from drand | Remote | Each phone opens its own offer |

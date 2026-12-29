# Comes Back

## Person

Anyone who hands over something worth more than trust, and whoever borrows it.

- **A village hall** takes $100 against the state of the floor, most weekends.
- **Someone with a trailer, a camera or a flat** lends it to a stranger, or a friend of a friend.
- **A small hire shop** does it five times a day.

The moment: the thing is about to change hands, and one side has to hold the other's money.

## Problem

Whoever holds the deposit decides what happens to it, so the other side argues from the losing end.

- "They told us they were keeping the £125 security deposit and wanted another £229 on top" [Rick Hough, a guest](https://www.which.co.uk/news/article/your-holiday-rental-could-charge-you-for-damages-you-didnt-do-agJEp0u2xt7G)
- "there definitely wasn’t a misuse of the bed" [Max Rüther, whose £400 was kept](https://www.which.co.uk/news/article/your-holiday-rental-could-charge-you-for-damages-you-didnt-do-agJEp0u2xt7G)
- "We are keeping your deposit because one of the curtain rails apparently was loose" [the reply to a guest](https://forums.moneysavingexpert.com/discussion/6183419/apartment-provider-via-booking-com-charged-me-a-200-security-deposit-now-refusing-to-refund-it)
- "they can just refuse and hang up leaving the matter outstanding and me out of pocket" [a boat hirer](https://community.squareup.com/payments-4/security-deposits-for-hire-operators-54497)
- "a constant source of friction with guests not wanting to provide their details" [Chris L, a host](https://www.ownerrez.com/forums/general-help/security-deposit-now-voids-aircover)

## Today

The task: $150 stands behind a trailer until Sunday, then goes home.

- **A bank transfer.** The lender has the money. Getting it back is a favor.
- **A card hold.** Online holds end after [seven days](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method.md), and the lender still decides alone.
- **A rental marketplace.** The company judges, and only for what was booked there.
- **Nothing.** The borrower breaks it and stops answering.

## Why this wins

First minute with a transfer: swap bank details, send, hope. First minute here: change five words in a sentence, send the link. The borrower reads the same sentence and puts the money down.

Polkadot is the reason. Neither side holds the $150, and no company does. It pays the lender only if the borrower agrees, or if the person both of them saw named beforehand says so. If anyone goes quiet, it is the borrower's again. On a server, whoever runs it holds everybody's deposits.

## Shape

`deposit`, new: money stands behind something on loan, held by neither side, and goes home by default.

- **Sign Off** holds pay for work, and silence pays the worker. Here silence returns it to the person who put it in.
- **Nine Left** gives prepaid money away class by class. Here the good ending is that none of it moves.
- **Who Has It** remembers who has the ladder. Here something stands behind the ladder.

## Scenario

The sample opens on Friday, January 1, 2027, 10 am. Every name, sum and day is the user's to set.

- **Fri:** Dan lends the trailer to Priya, who found him through a neighbor. $150, back Sunday, 6 pm. Sam, who knows both, said yes to deciding. Priya puts it down at 10:20.
- **Sun, 4 pm:** the trailer is home and a corner of the ramp has broken off. Dan asks for $40 with a photo. $110 goes back to Priya at once.
- **Sun, 5 pm:** Priya offers $25. Dan takes it. $15 more goes back.
- **Same week:** the hall's $100 was Leo's again at the hour, one tap away; the camera's $400 from Mei went back early; Noor's $300 for the flat is still out.

## Scope

**Core action:** put down a deposit that neither side can touch, and get it back.

1. The sentence: thing, person, sum, day, decider. One link. (friction)
2. The borrower's page: same sentence, turned round, with the photo of today. (£229 on top)
3. "Fine": back early, one tap.
4. A claim: a sum, a reason, a photo, before the day. The rest goes back at once. (curtain rail)
5. An answer: pay, offer less, or nothing. Then the decider picks a sum. (refuse and hang up)
6. The chat starts a loan from one typed line, takes the deposit from a pasted link, does 3, 4 (without a photo) and 5, and says when the money is home.

**Largest thing on screen:** the sentence; once money is down, the sum.

**Will not:** move the day, hold rent, judge damage, check anyone's identity.

**The reviewer's points:**

- **Borrower's first minute.** One page, one tap, one review. Without test CASH it says how much is missing.
- **"Both picked" is weak.** The borrower sees who decides before any money moves, and the choice can't change later. A lender may name a friend: the page says to ask who it is. With no decider, only the borrower's yes can pay.
- **Unanswered claim.** The decider may go ahead after two days. Seven days after a claim, unsettled money is the borrower's.
- **Only the disputed sum waits.** The rest goes back with the claim.
- **Never returned.** Claim all of it before the day.

**It doesn't move by itself.** From the day on, one tap by anyone sends it, only to the borrower. Screens say "yours again", then "Take it back".

**What a stranger still sees:** three accounts, the sum, the day and how it ended. Not the thing, the names, the words or the photos.

**How long it lasts:** claim photos stay two weeks, longer than any claim. The photo of today is kept on the lender's phone and sent again with a claim; the link carries its fingerprint, so a swapped one shows. The test network can be reset.

## Stack

**`contracts`: the hands nobody has**
- Can do: lend to a stranger, and borrow from one.
- Core step: `lock`, `fine`, `claim`, `answer`, `accept`, `decide`, `back`. Each checks who and when.
- On a server: whoever runs it holds every deposit.
- `Revive.call`, `ReviveApi.call`. Needs `ChainSubmit`. Without it: read only.

**`assets`: CASH**
- Can do: $150 out, $150 back, no fee taken from it.
- Core step: approval and `lock` under one signature.
- On a server: a card fee, or a hold that expires.
- `Assets.approve_transfer`. Without it: the page says how much is missing.

**`bulletin`: the photos**
- Can do: see what the claim is about before answering.
- Core step: the sealed claim is stored first; its fingerprint goes into `claim`, so it can't be changed later.
- On a server: the lender's host could swap a photo.
- `CloudStorageClient.store`, `fetchBytes`. Needs `BulletinAllowance`. Without it: words only, 30 letters, sealed inside the claim itself.

**`statements`: Sam's yes**
- Can do: Sam says yes and Dan's sentence has a decider a moment later.
- Core step: before the link. Without it: Sam sends a link back.
- `StatementStoreClient`. Needs `StatementSubmit`.

**`app`: chat, notifications, name**
- Can do: lend, put the deposit down and settle from the chat; hear when it's yours again.
- On a server: another app to install for one weekend.

**Depth.** `multiparty`: held, claimed, answered, decided, each with a deadline and a way out. `crypto`: words and photos are sealed with a key only the three have. `storage`: photos fetched by fingerprint and checked.

# Going Dutch

## Person

Noor Haddad makes small games, most weekends, on her own. It is Friday evening, December 25. Her fishing game has a harbor and no boats, and it needs a dozen that look like they belong together. Mika Laine has 24. He made them two weeks ago with AI tools, and it cost him $42.

## Problem

Making things with AI is quick and it isn't free. The person who paid for the tokens won't give the result away, and the person who needs it pays for the same thing again.

- "Your project is now 50 Gigs. $100, please?" [Not_Sure, who wanted one texture](https://discussions.unity.com/t/can-we-consider-getting-a-micro-transaction-store-that-is-built-into-the-editor/1720941)
- "I burned through the 1000 credits in a couple of hours." [bblakesley](https://discussions.unity.com/t/how-quickly-are-credits-consumed-in-unity-ai/1720106)
- "leaves you with an empty credit balance and nothing usable." [Chimps](https://uk.trustpilot.com/review/meshy.ai?page=3)
- "from 4434 downloads they received 120 payments" [Not Jam, free fonts](https://itch.io/post/9128806)
- "have I missed some fine print somewhere?" [Arndog, on using a free asset](https://discussions.unity.com/t/understanding-licensing-when-utilizing-assets/1608365)
- "Would I pay $5-8 to save myself the time though" [DigitalShock](https://forums.unrealengine.com/t/package-prices-are-too-high/34151/29)

## Today

The task: twelve matching boats, tonight.

- **An asset store.** One big pack at $20 to $100, for the few things she needs.
- **Her own credits.** An evening of retries. Getting a set to match is the slow part.
- **Free art.** Good, but none of it fits the rest, and the terms take reading.
- **Asking Mika.** He paid, so he says no. A tip jar brings him almost nothing.

## Why this wins

First minute in a store: $30, and 200 things she won't use. First minute here: 24 boats, what they cost, and 14 people already in. She pays $2.80 and has the files. Her money goes to those 14, 20 cents each, so all fifteen have now paid $2.80.

Polkadot is the reason. A contract does the split and holds what comes back, so nobody has to trust Mika to pass on 20 cents fourteen times. A card fee would be more than the refund.

Why this way of sharing and not another: tips bring almost nothing, pools paid by use get gamed, and "free once it's paid off" rewards whoever waits. Here waiting saves nothing worth having: join early and the difference comes back.

## Shape

`split`, new: people who use a finished thing split what it cost, and each new person lowers everyone's share.

- **Fifty Across** sells a file at one price for as long as it sells. Here the price falls, also for those who paid.
- **Settle Tab** splits a bill among friends once. Here strangers join for months and nobody adds it up.
- **Any Requests** holds money for something that may not happen. Here the thing is finished.

## Scenario

The sample opens on Friday, December 25, 2026, at 7:40 pm in London, on Noor's phone.

- **Sunday, December 13:** Mika posts "Harbor boats": 24 models that match, $42 (3D credits $28, coding agent $14), $3 each until 14 people cover it.
- **By December 22:** 14 people are in, and Mika has his $42.
- **Friday, 7:40 pm:** Noor joins as the fifteenth for $2.80. The other 14 get 20 cents each.
- **Saturday:** Three more join. The share is $2.34, and 46 cents have come back to Noor.
- **Tuesday, December 29:** Noor posts her own "Pines", 30 trees that cost $30.
- **Also on the shelf:** Ivo's "Night market" ($60, 9 in), Sanna's "Road signs" ($8), and Teo's "Stone walls", which 24 people have made free.

## Scope

**Core action:** join the split, and have the files.

1. The set, what it cost, how many are in, what you'd pay. ("$100, please?")
2. The first people pay the asking share, straight to the maker, until the cost is covered.
3. After that, each payment goes back to the people before, and collects until they take it.
4. At 50 cents a share it is free for everybody.
5. One set of terms for everything: use it in anything, sold or free. Don't sell the files by themselves. ("fine print")
6. Posting: files, a picture, what it cost. ("credits")

**Largest thing on screen:** what one share is now.

**Will not:** rank makers, take a cut, pay anyone more than their cost, or say who made the best boats.

**The reviewers' points:**

- **A padded bill.** Nobody can check it, and the page says it is the maker's own figure. The share and the pictures decide. Fake buyers don't help a maker: all of it together never pays more than the cost.
- **Files that aren't what was shown.** People who joined can say so, and the count shows to everyone.
- **The key.** The page fetches the files and checks them before anyone pays. The contract gives the key to people who are in. Somebody who digs can read it, and a buyer can pass files on. No screen says otherwise.
- **Files on the network last two weeks after they were last stored.** Whoever joins stores them again, with one more yes in the app before the payment. The page reads the day from the chain and shows it. Three days before it, the chat tells the people who are in, and one press keeps them up.
- **The cents** add up in one place and are taken when they're worth taking.

**What a stranger still sees:** which account joined what, when, and for how much. The files are locked, the pictures are not.

## Stack

**`contracts`: the split**
- Can do: join something fourteen strangers paid for, on the same terms.
- Core step: works out the share, moves the money, hands over the key.
- On a server: whoever runs it holds everybody's refunds.
- `Revive.call`, `ReviveApi.call`. Needs `ChainSubmit`. Without it: look only.

**`assets`: CASH**
- Can do: get 20 cents back, whole.
- Core step: $2.80 under one signature.
- On a server: a 30 cent fee on a 20 cent refund.
- `Assets.approve_transfer`. Without it: the screen says how much is missing.

**`bulletin`: the files**
- Can do: get a set nobody hosts, and know it's the one that was posted.
- Core step: fetched by its fingerprint and checked before the payment, opened after it.
- On a server: the shop closes and the files go.
- `CloudStorageClient`. Needs `BulletinAllowance`. Without it: nothing is sold, and the page says so.

**`app`: chat, notifications, name**
- Can do: ask for boats in the chat, hear when money came back, and take it there. Joining stays on the page, which checks the files first.
- On a server: one more account to make.

**Depth.** `algorithm`: equal cost sharing, after Moulin and Shenker, with tests that everyone ends even and the maker never gets more than the cost. `crypto`: the files are sealed with AES-GCM and the key is given on joining. `storage`: fetched by fingerprint, checked, and put back when they run out.

# Nine Left

## Person

Ines Okafor teaches yoga. Her studio, Ember, shut in October with students' money inside. She now rents Trinity Hall on Mondays and Thursdays, and the same people come up to her mat and say they'd love to, but they aren't paying for ten classes in advance again. One of them is Maren Doyle, who lost 31. It is Monday, 6:24 pm, and class is at 6:30.

## Problem

A pack of ten is how a class gets cheaper and how a teacher knows people will come back. The buyer carries the whole risk, and finds out by email.

- "Had I known the location was closing I never would have purchased a package" [a Pop Physique client](https://www.buzzfeednews.com/article/skbaer/pop-physique-barre-fitness-studios-close-classes-refunds)
- "they would send out a promotion, people would buy them, and then they would close the studio" [Susan Merwin](https://www.buzzfeednews.com/article/skbaer/pop-physique-barre-fitness-studios-close-classes-refunds)
- "I would like to be refunded $144 for those 8 classes I did not redeem." [a student of The Hyve](https://prod.bbb.org/us/co/louisville/profile/yoga-studio/the-hyve-1296-1000136815/complaints)
- "I have 103 passes and, usually if I go twice a week, this represents basically, for me, a year's worth of yoga" [Tracey Lynch](https://calgary.ctvnews.ca/namaste-no-more-yoga-studio-s-abrupt-closure-leaves-client-holding-prepaid-passes-1.3247046)
- "it can be challenging to know how much you will make week in and week out" [Gemma Clarke, yoga teacher](https://www.momoyoga.com/en/blog/teaching-drop-in-yoga-classes-is-it-worth-it)

## Today

The task: ten classes at the ten price, with someone who might stop.

- **A pack from the studio's app.** Cheap per class. The studio has the $150 that day, and "nine left" is a number on its server.
- **Paying at the door.** Safe, dearer, and Ines never knows whether three people or twelve are coming.
- **A card dispute afterwards.** Weeks of forms, and nothing for packs older than the bank's limit.
- **A notebook by the mats.** Ines did this in November. Two people remembered different numbers.

## Why this wins

First minute with a studio pack: pay $150, hope. First minute here: Maren pays $150 and sees that Ines can't touch it. She says "I'm here", and $15 goes to Ines, there and then. Nine left.

Polkadot is the reason. A contract holds the money, so it is not with Ines, a studio or an app company. Only Maren can spend a class. If Ines stops, the rest goes back to Maren at the price she paid.

Why Ines says yes: people who will not prepay anyone will prepay this, she is paid during class and not by a card company days later, and she can see that $1,065 is set aside before she signs for the hall until March.

## Shape

`prepaid`, new: you pay for ten up front, and the seller earns each one only by giving it.

- **The Usual** is a standing order that buys by itself each week. Here nothing happens until the person is in the room.
- **Sign Off** holds one payment for one job. Here one payment comes apart into ten, over months, and either side can stop.
- **Any Requests** pays for one song tonight. Here the money outlives the evening.

## Scenario

The sample opens on Monday, December 21, 2026, at 6:24 pm, on Maren's phone.

- **Monday noon:** Maren buys ten from Ines for $150. One class costs $20.
- **6:24:** Seven people are in: Priya, Tom, Adaeze, Lou, Sofia, Ken and Bea. Jonah is on his way. The hall fits 12.
- **6:25:** Maren says "I'm here". $15 goes to Ines. Nine left.
- **6:30:** Ines sees nine people and $135 for tonight, with $1,065 waiting for classes she hasn't taught.
- **December 24 to January 3:** Ines is away and said so in advance. Every pack lasts 11 days longer.
- **Another story, "Ember":** a teacher holds no class for three weeks. Maren has four left and takes $60 back.

## Scope

**Core action:** say "I'm here", and one class is paid for.

1. Ten classes at one price, one class at another. ("never would have purchased a package")
2. "I'm here", from the page or the chat, from 30 minutes before a class until it ends.
3. The money in two parts, always: what Ines has, what is still Maren's. ("refunded $144")
4. If Ines teaches nothing for three weeks and didn't say she'd be away, or stops, the rest comes back at the ten price.
5. Leave whenever you like. The classes you took then count at the one-class price, and the rest comes back.
6. Ines's side: who's in, tonight's money, what's set aside, her dates, her time away. ("how much you will make")

**Largest thing on screen:** how many are left.

**Will not:** take bookings, rank teachers, charge for a missed class, or take a share.

**The reviewers' points:**

- **Why the seller agrees.** The person is Ines, and her screen shows what she gains.
- **Holidays.** Time away is set before it starts, at most five weeks, and adds days to every pack.
- **Missed classes** cost nothing.
- **People who stop coming.** A pack lasts 20 weeks, then closes on the same terms as leaving.
- **Day one** works with one teacher and one student.
- **Health, not selling.** The product is used at the door of a class twice a week.

**What a stranger still sees:** an account, a first name, and which classes it went to and when. The review step says so before anyone buys.

**How long it lasts:** the contract keeps every pack. This is a test network and can be reset.

## Stack

**`contracts`: the ten classes**
- Can do: prepay somebody without trusting them to still be there in March.
- Core step: "I'm here" checks the class, the time, the mats and the pack, and pays.
- On a server: whoever runs it holds everybody's classes, which is what failed.
- `Revive.call`, `ReviveApi.call`. Needs `ChainSubmit`. Without it: read only.

**`assets`: CASH**
- Can do: pay $15 at the door with no card fee, and get $60 back the same minute.
- Core step: buying takes $150 under one signature. Each class pays Ines straight from the contract.
- On a server: a card company in the middle of every $15.
- `Assets.approve_transfer`. Without it: the screen says how much is missing.

**`statements`: the hall, live**
- Can do: see who is on their way, and tell Ines you're five minutes late.
- Core step: the mats beside "I'm here". An outline becomes solid when the contract says so.
- Without it: the mats are read from the contract.
- `StatementStoreClient`. Needs `StatementSubmit`.

**`app`: chat, notifications, name**
- Can do: say "here" in the chat with the page shut, hear an hour before class, and be told if the money can come back.
- On a server: one more studio app.

**Depth.** `algorithm`: the closing rule, after the short-rate table insurers use when a buyer cancels early: what the teacher keeps and what goes back always add up to what was paid, and leaving never pays better than the teacher stopping. `multiparty`: on sale, running, away, closed, with a way out for both sides in each. `realtime`: who is on the way, with the contract polled when signals fail.

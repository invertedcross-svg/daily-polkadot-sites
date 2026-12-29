# One Each

## Person

Anyone with fewer of something than there are people who want it.

- **A bakery, a library or a garden club** with 12 loaves, 6 seats or 30 seedlings, most weeks.
- **A venue** with 20 tickets held back for people who live nearby.
- **A game maker** with 50 test keys, once.

The moment: they are about to post "free, first come, first served", and know who will win that.

## Problem

Whoever is quickest, or has the most email addresses, takes the lot. Checking by hand costs days and asks everyone for their name.

- "hundreds of thousands of fake registrations" [Raye, on one show](https://www.ticketnews.com/2026/10/raye-royal-albert-hall-presale-bots-ticketing-failures/)
- "It is absurd that artists and their teams have to manually sift through hundreds of thousands of registrations" [Viagogo, a resale firm](https://www.itv.com/news/2026-10-18/viagogo-calls-for-ticket-market-overhaul-after-rayes-absurd-anti-bot-measures)
- "When you then see these people advertising tickets on Facebook and stuff, it's pretty messed up." [Jess Hobson, who missed out](https://www.odt.co.nz/star-news/star-christchurch/fans-angry-scalpers-reselling-electric-avenue-tickets)
- "you can still get around it if the margin is good enough" [kbenson, on names and ID](https://news.ycombinator.com/item?id=44094176)
- "I could probably count on my hand the number of companies that I would trust with my iris scan." [Stolovaya, on a rival's scan](https://tech.slashdot.org/story/26/04/17/2115258/)

These are about big ticket sales. No quote was found from a small giver.

## Today

The task: 12 loaves, 16 people, Saturday.

- **A post in a group.** The quickest 12, and the same ones next week.
- **A sign-up form.** Takes names and emails, and one person can fill it in ten times.
- **A giveaway tool** such as Gleam checks by household, so flatmates lose out and two connections win twice.
- **Names and ID at the door.** Works, and needs staff and everyone's name.

## Why this wins

First minute with a form: questions, an email check, a spreadsheet. First minute here: change the number and the words, send one link. Whoever opens it taps once.

Polkadot is the reason. The app shows that a person is real without saying who, so nobody gets two and nobody gives a name, the giver included. The draw is made by a block that doesn't exist yet, so the giver can't pick friends. And whoever missed out is remembered as the same person next time, still without a name. On a server, somebody holds the list and can change it.

## Shape

`ration`, new: a few of something go one to a person, and turns even out over time.

- **Last Bunch** sold what was left to whoever paid first. Here nobody pays and nobody has to be quick.
- **Fair Shake** drew places in one weekly game for its regulars, with a fee. Here anyone gives anything, to strangers.
- **Nine Left** is about what one person has paid for. Here nobody is owed a thing until they miss out.

## Scenario

The sample opens on Wednesday, January 6, 2027. Every word, number, day and place is the giver's to set.

- **Tue, Dec 29:** Corner Bakery gives 12 loaves, side door, Saturday 10 am, every week. 16 people get in line.
- **Sat, Jan 2:** the draw gives 12 a number. They press "I'm here" at the side door, and the baker's screen fills in. 4 go home without.
- **Wed, Jan 6:** 9 are in line for Saturday, 3 of them owed a turn.
- **Sat, Jan 9:** 19 in line. The ones owed go first, the rest are drawn.
- **The same week:** Small Hours Games, a game maker, gives 5 beta keys to 7 people and sends each code to one phone.

## Scope

**Core action:** get in line once, and get one or go first next time.

1. The giver's words: who from, what, its look, how many, where, when, how often, who may take one. (manual sifting)
2. One per real person. Two strengths, or anyone. (fake registrations)
3. A draw, not a race. Owed turns go first. (messed up)
4. The counter: a number, a button that works once, a screen that fills in.
5. Codes sealed to one phone each, for things with no counter.
6. The chat sets one up in a line, and does the draw, the counter and the next one.

**Largest thing on screen:** the number to give; then who wants one; then your number.

**Will not:** take money, ship things, choose by need, or stop someone selling what they got.

**The reviewer's points:**

- **Collecting.** The winner presses the button at the counter; it works once and the giver sees the number within seconds. A screenshot of it doesn't move.
- **Passing it on.** A code can be sold once it is read. Nothing here says otherwise.
- **Speed.** Being first in line changes nothing.
- **Thinness.** The giver sets every part, it repeats by itself, and the chat does all of it.
- **Return.** Whoever missed out has a turn waiting.
- **A food bank** gives by need. It is not an example here.

**What a stranger still sees:** what is given, where, how many, how many came, and for each person an account made for this site, the time and the outcome.

**How long it lasts:** sealed codes stay two weeks, so the page tells people to copy theirs. The test network can be reset.

## Stack

**`identity`: one real person**
- Can do: take one, once, with no name.
- Core step: `join` carries a proof made in the app; the contract checks it and keeps only this site's own alias for the person.
- On a server: an email address, or ten.
- `createRingVRFProof`, `personhoodInfoByProof`. Without it: the giver may choose "anyone", and the page says someone may hold several accounts.

**`contracts`: the line, the draw, the counter**
- Can do: trust a stranger's giveaway.
- Core step: `join`, `seal`, `draw`, `collect`, `pass`. Each checks who and when.
- On a server: the owner picks, or loses the list.
- `Revive.call`, `ReviveApi.call`. Needs `ChainSubmit`. Without it: read only.

**`bulletin`: the codes**
- Can do: get a key or a ticket that only your phone opens.
- Core step: one sealed file, its fingerprint in the contract.
- On a server: whoever runs it reads every code.
- `CloudStorageClient.store`, `fetchBytes`. Needs `BulletinAllowance`. Without it: give at a counter.

**`app`: chat and reminders**
- Can do: run Saturday from the chat; hear "number 7, the side door".
- The giver's name starts as their name in the app (`getUserId`) and is theirs to change, so nothing vouches for it.
- Needs notifications. Without them: the page.

**Depth.** `identity`: the alias decides who may join and who goes first. `crypto`: each code is sealed to one phone (X25519, AES-GCM). `algorithm`: a Feistel permutation with cycle walking gives exactly as many winners as there are things, without sorting anyone (Black and Rogaway, 2002).

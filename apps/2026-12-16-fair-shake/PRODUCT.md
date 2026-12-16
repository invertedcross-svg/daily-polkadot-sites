# Fair Shake: product research

**One sentence:** Fair Shake runs the sign-up for a weekly drop-in game (volleyball, five-a-side, pickup basketball) so nobody has to race for the last spot: entries stay open for a set window, a sealed draw on Paseo decides who plays, whoever missed out goes first next week, fees are held and refunded by the rules, and the teams come out balanced.

Category: local life and sport (yesterday's daily site, Room Draw, was home and housing).

## Job stories

1. **Sam, a newcomer to Maria's Tuesday volleyball.** When the "spots open" message lands at 9am while I'm in a meeting, I want to enter whenever I'm free before the deadline, so I can get a fair chance at a place without watching my phone.
2. **Nadia, a regular who works shifts.** When I've missed out two weeks running, I want to know I'll be first in line next week, so I can keep playing with the group and not drift away.
3. **Maria, who organises the game and pays for the court.** When someone drops out on game day, I want their place to go to the next person in line and the money to follow on its own, so I'm not chasing refunds and transfers in a group chat at 6pm.
4. **Luca, who plays most weeks.** When the list is drawn, I want to see exactly why I'm in or out, and check it myself, so I can trust the organiser isn't picking friends.
5. **Everyone, at 6:45pm on Tuesday.** When we're about to start, I want to know who's actually on the way and how late they are, so we can pick teams and start on time.

## Alternatives

| Alternative | What it is | Why people use it |
|---|---|---|
| A group-chat list ("reply 1 to 12") | WhatsApp or Messenger thread, the organiser keeps the list by hand | Free, everyone is already there |
| OpenSports | Drop-in sign-ups with a waitlist and card payments | Built for exactly this, automatic waitlist |
| Spond | Team and group app with events, max participants and payments | Popular with amateur clubs, collects fees at sign-up |
| Meetup | Event RSVPs with a waitlist | Discovery, used by many casual sports groups |
| CourtReserve's reservation lottery (unusual, nearby field) | A court-booking system that randomises requests made in a short window | The one tool we found that tries to stop the race |

## Teardown

The same three tasks on each alternative: (a) getting a place when there are more people than places, (b) dropping out and how the waiting list moves, (c) paying and getting refunded. Sources are the products' own help pages, read on 15 Dec 2026.

**Group-chat list.** (a) First reply wins; the fastest thumbs get in, people who were asleep, at work or on a slow connection don't. (b) Someone writes "can't make it", the organiser scrolls up, tags the next name and waits. (c) Bank transfers or cash on the night, chased by hand. Effortless: no app to install. Fails: every step is the organiser's unpaid work ("Chasing confirmations. Counting heads." and "Chasing people who owe money." in [Pivio's write-up](https://pivio.pages.dev/blog/whatsapp-football-group/), a vendor, so read with care).

**OpenSports.** (a) First come, first served; when full, a "Join Waitlist" button. (b) The next person gets a push and an email and has "from 10 minutes to 2 hours depending on how close the game is" to claim it: "You will NOT be automatically enrolled… You must still click Join". The waitlist stops when the game starts and pauses overnight. (c) You pay when you claim; automatic refunds up to the organiser's deadline, none after. Effortless: the waitlist moves and money follows. Fails: getting in is still a race; "Group admins are not able to override the order of the waitlist"; late drop-outs leave a short window and someone out of pocket. ([waitlist](https://opensports.ca/waitlist), [player guide](https://opensports.ca/blog/what-to-expect-from-the-waitlist-guide-for-players-app--web), [popular events](https://opensports.ca/blog/waitlists-for-sports-and-fitness-groups-with-popular-events))

**Spond.** (a) "First come, first served", then a waiting list. (b) A drop-out before the deadline pushes the first person waiting; after the deadline nobody can reply. (c) Members pay when they join, but "Refunds cannot unfortunately be handled directly through the app… the refund must be organised between the member and the recipient outside of Spond"; the fee is £0.20 + 2.5%. Effortless: collecting the fee. Fails: every refund is by hand, and getting in is a race. ([waiting list](https://help.spond.com/en/articles/26057-what-is-the-maximum-participants-feature-and-how-does-the-waiting-list-work), [payments](https://help.spond.com/app/en/articles/129968-payment-for-events), [costs](https://help.spond.com/app/en/articles/118091-payments-costs-in-the-spond-app))

**Meetup.** (a) RSVP limit plus a waitlist, with priority to paying Meetup+ members. (b) Members "are moved from the waitlist automatically". (c) "Events that require payment through Meetup cannot use a waitlist"; refunds are requested from the organiser. Fails: paid drop-ins can't have a waitlist at all, and paying moves you up the queue. ([waitlist](https://help.meetup.com/hc/en-us/articles/41229648295181-How-to-Join-an-Event-Waitlist-on-Meetup), [refunds](https://help.meetup.com/hc/en-us/articles/44014195643661-Request-a-refund-for-an-event-fee))

**CourtReserve lottery.** (a) A 15 to 60 second window, one request per member, "randomized after the window closes", so "there is no advantage to clicking faster". (b) No waitlist mentioned. (c) Fees only for winners. Fails: losers just see the standard error and aren't told ("Not at this time"), nobody can check the randomisation, and nothing helps the people who lost last time. ([article](https://intercom.help/courtreserve/en/articles/11908541-reservation-lottery-timed-reservation-randomization), [feedback thread](https://feedback.courtreserve.com/communities/1/topics/118-lottery-system-for-courts))

What we take: OpenSports' automatic waitlist and refunds, CourtReserve's "no advantage to clicking faster", and none of the races. What nobody does: remembering who lost last time, letting players check the draw, or balancing the teams.

## Complaint mining

Fifteen complaints in people's own words (no names), read on 15 Dec 2026. Tags: bug, missing, confusing, trust, cost.

| # | Complaint | Tag | Source |
|---|---|---|---|
| 1 | "…its extremely difficult to get a spot as they fill up instantaneously." | trust | [r/askvan, drop-in volleyball](https://reddit.birdcat.cafe/r/askvan/comments/1l6rceq/beginner_friendly_drop_in_volleyball_in_metro) |
| 2 | "…it's super difficult to get into regardless because of how quickly the spots fill up?" | trust | same thread |
| 3 | "Our high-usage time slots are monopolized by a small percentage of our membership who are willing to get up early and race to…" | trust | [CourtReserve feedback](https://feedback.courtreserve.com/communities/1/topics/118-lottery-system-for-courts) |
| 4 | "Some members complain about disadvantages due to having to book for 4 players, or having a slower internet connection." | trust | same thread |
| 5 | "We need a fair way to allocate all the requests for limited courts." | missing | same thread |
| 6 | "When someone cancels a session the refunds are never issued and the chatbot crashes when you ask for it." | bug | [Playtomic on Trustpilot](https://ca.trustpilot.com/review/www.playtomic.io) |
| 7 | "Basically if you are ill on the day you will be fined £42 for it!" | cost | same page |
| 8 | "Booked my first game people didn't show and lost money.." | cost | same page |
| 9 | "Playtomic told me that I should ask the club to refund them, and then they would refund me." | confusing | same page |
| 10 | "…at least half the players are less than prompt at paying…" (a five-a-side organiser) | cost | [Singletrack forum](https://singletrackworld.com/forum/off-topic/paypal-pools-alternatives/) |
| 11 | "The waitlist won't generate when the event is full" / "The members are asking for a waitlist. There is no prompt for me to set that I can see." | confusing | [Meetup organiser question](https://forums.justuseapp.com/en/post/WZFWFJ41PI/the-waitlist-won-t-generate-when-the-event-is-full) |
| 12 | "As a meetup organizer, the app is very disappointing considering that I pay almost $400 a year to host a group." | cost | [Meetup on Trustpilot](https://ca.trustpilot.com/review/meetup.com?page=10) |
| 13 | "Not only does it charge an unreasonable admin fee it also charges a convenience fee for electronic payments." | cost | [TeamSnap on Trustpilot](https://se.trustpilot.com/review/teamsnap.com) |
| 14 | "This leads to courts sitting empty despite being reserved, particularly during high-demand periods." | missing | [Arlington courts petition](https://www.change.org/p/arlington-rec-please-fix-unusable-court-reservations) |
| 15 | "Literally had 50+ people from all across tri-state come to this place just to turn them all away at the door" | trust | [GoodRec on the App Store](https://apps.apple.com/us/app/goodrec/id1510554246) |
| 16 | "I raised a query about payment not received and no answer yet." | trust | [Spond on Trustpilot](https://www.trustpilot.com/review/spond.com?page=2) |

Patterns: the race and who wins it (1 to 5, 15), money that doesn't follow a drop-out (6 to 10, 16), fees for basic sign-ups (12, 13), and places held by people who don't come (14). Numbers we found are thin and mostly from vendors: OpenSports' rule of thumb is "about a 20% no-show rate" ([source](https://opensports.ca/blog/top-5-concerns-everyone-has-when-organizing-a-pickup-game)), and a public script books CourtReserve courts "at T-minus 2s" ([gist](https://gist.github.com/hhe/c97916f0f346a3ed45a5ca06f97f527a)), which shows the race is already being automated.

## Positioning

For **organisers and regulars of a weekly drop-in game with more players than places**, Fair Shake is **a sign-up sheet with rules nobody can bend** that gives everyone the same chance, puts whoever missed out first next week, and moves the money and the waiting list by itself. Unlike OpenSports and the group chat, **it has no race**: entries close at a set time, the draw is sealed to a block nobody knows yet, and every player can check it.

## Why this needs Polkadot

The whole product is a promise about fairness and money between people who don't fully trust whoever runs the list. A normal web app would ask them to trust the organiser and its server: it could pick friends, quietly reorder the list, keep a fee or lose the "missed last week" record. On Paseo the rules live in a contract nobody owns: the entry window, the draw seeded by a future block hash, the misses ledger that puts losers first, the fees held and refunded or passed on, and a pull-payment balance anyone can withdraw. Personhood from the People chain lets a busy game say "one place per person" without collecting IDs, because the contract checks a ring-VRF alias. The statement store carries game-day "on my way" signals signed by each player, with no server. The Polkadot app gives the game a room in Chats where people enter, pay and drop out with a button, and a reminder before kick-off.

## Scenario

Maria runs Tuesday volleyball at Marsa Sports Complex, court 2, 19:00: 12 places, two teams, €6 each (6 PAS on Paseo). Sixteen people want to play. The demo plays a week like it with fourteen in the draw. The block hash decides who lands where, so in the demo Sam may get a place or land on the waiting list.

- **Thursday, 20:00.** Maria opens next Tuesday's entries in Fair Shake: closes Sunday 21:00, drop-outs refunded until Monday 18:00. The game's room in Chats posts "Entries are open for Tuesday" with an Enter button.
- **Friday, 08:40.** Sam, new to the group, taps Enter in the chat on the bus, picks "Solid" and pays the €6 in one confirm card. Without Fair Shake the list would have filled in the first minute on Thursday night and Sam would never have seen it.
- **Saturday.** Sixteen people have entered for 12 places. The ones who missed out last week are marked "first in line" on the page.
- **Sunday, 21:00.** Entries close and the draw is sealed to a Paseo block two ahead. Luca presses "Shake": the balls leave the drum in order, last week's unlucky ones first, then by ticket. Sam lands on the waiting list this time. Everyone gets their own line in the chat. Luca opens "Check the draw yourself" and sees the block hash, every ticket and why each person sits where they do.
- **Tuesday, 13:00.** Kurt's knee is sore and he drops out, then two more people can't make it. Each place goes straight to the next person waiting, and one of them is Sam. The person who takes each place paid when they entered, so Kurt's €6 goes back to his balance even though it's past the refund cutoff. Without Fair Shake, Maria would be texting the next name and refunding by bank transfer.
- **Tuesday, 18:30.** The teams are drawn from self-rated levels to within one point. People tap "On my way" or "Running late, 10 min" in the roll call; Pierre doesn't, and Maria can see it before warm-up.
- **Tuesday, 19:00.** Maria settles: the fees go to her balance to pay the court, and next week's misses are recorded (the four who waited go first next Thursday).

## Scope

The core action: **enter a week's draw, and trust where you landed.**

| Feature | Job story | Research it answers |
|---|---|---|
| Entry window, then a sealed draw on a future block hash | 1, 4 | Complaints 1 to 4, 15; CourtReserve's "no advantage to clicking faster" |
| Whoever missed more weeks goes first (the misses ledger, with a promised longest wait) | 2 | Complaints 3, 5; nobody in the teardown remembers who lost |
| Fees held by the contract: drop-out refunds before the cutoff, the place and fee passed to the next person, late forfeits to the organiser, everything withdrawable | 3 | Complaints 6 to 10, 16; Spond and Meetup refunds by hand |
| "Check the draw yourself": block hash, seed, every ticket, every reason | 4 | Complaints 3, 4 (trust); CourtReserve's opaque randomiser |
| Balanced teams from self-rated levels, and a game-day roll call | 5 | Complaint 14 (people who don't show); organisers counting heads |
| One place per person (optional, personhood) | 1, 4 | Complaint 4 (booking for four players) and the CourtReserve booking script |
| A product chat per game: enter, pay, drop out and see your result from Chats | 1, 3 | Complaint 11 (waitlists that don't work), the group already lives in chat |

**Non-goals:** court booking, discovering new games, ratings of players, payouts in euros, leagues and fixtures, messaging beyond the roll call (the group chat stays).

**The largest thing on screen:** your place, "You're in" with your position in the order, or before the draw, the time left to enter and how many people want how many places.

## Stack

Four areas used deeply, two of them on the core flow (`identity` proof → `contracts` gate; `contracts` state → `app` chat and notifications; `contracts` roster → `statements` roll call):

| Area | What it does for the person | Package and call | Permission or allowance | When it's missing |
|---|---|---|---|---|
| `contracts` | Holds the rules and the money: entry window, draw, misses ledger, fees, refunds, withdrawals | `contracts/FairShake.sol` on Paseo Next Asset Hub; `ReviveApi.call` dry runs and `Revive.call` from `src/chain/paseo.ts` via `polkadot-api` and `@parity/product-sdk-signer` 0.18.0 | `SmartContractAllowance` (gas in PGAS) requested at the first write | Outside the app the page reads the contract and opens the demo; writes say "Open in the Polkadot app" |
| `identity` | "One place per person" without IDs: a ring-VRF alias the contract checks through the personhood precompile; usernames for names | `signer.createRingVRFProof` (product context `fair-shake-dec16.paseo`, index 0) → `enterAsPerson`; precompile `0x…0a010000` | Personhood ring from the People chain; asked only in people-only games | The entry sheet explains and offers to wait; ordinary games don't need it |
| `statements` | Game-day roll call: "On my way", "Running late, 10 min", "Can't make it", signed by each player, live | `@parity/product-sdk-statement-store` 0.7.15 `StatementStoreClient` submit and subscribe on `fair-shake/v1/rollcall/<week>` | `StatementStoreAllowance` | Falls back to the chat's buttons; the page says the roll call needs the app |
| `app` | A room per game in Chats with Enter, Pay, Drop out and Roll call buttons; a reminder before kick-off; names from usernames; follows the app's theme | `getChatManager` (`registerRoom`, `sendMessage`, `subscribeAction`) in a worker, `getNotificationManager().push`, `getThemeProvider`, host storage | Chat and notifications as the app grants them | The page does everything the chat does |

Depth items: `algorithm` (the misses-first draw with a proved longest wait, and exact balanced teams), `crypto` (keccak tickets seeded by a future block hash, ring-VRF personhood), `multiparty` (open, sealed, drawn, settled, with deadlines both ways and pull payments), `identity`, `realtime` (roll call over the statement store, polling the chain as a fallback).

**Patterns from the prototypes** (`docs/research/prototypes.md`): Mandate's product worker is the model for the chat (one room per game, buttons that send contract calls with the app's approval prompt, state kept in host storage, a codec swap for Android build 1100), written fresh because Mandate is AGPL. From `polkadot-chat-agents` (MIT) we take the UX rules: one-shot button sets, a confirm card before any payment, a reference line after each send, and an answer to every typed message. We considered `getPaymentManager().requestPayment` for "pay in the chat" and chose a contract call with value instead, because the payment sheet pays a person from the app's purse and the contract couldn't see or hold it, which would break refunds and the waiting list.

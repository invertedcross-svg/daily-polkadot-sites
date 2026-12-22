# Clocked On

## Person

Marisol Reyes is a nursing aide on Ward 4B at Larch Street Hospital, 7:00 to 3:30, Monday to Friday. It is 12:46, two aides are out, and she is eating crackers between call bells. The timesheet will take 30 minutes off for lunch anyway.

## Problem

It happens several shifts a week, and nobody notices until payday, when it is her word against payroll's.

- "Going back 8 months, they've stolen roughly 60 hours of my time, almost $900." [Scoop Upworthy, quoting a worker](https://scoop.upworthy.com/worker-calls-out-boss-for-docking-pay-without-lunch-breaks)
- "However, the owner and the remaining employees lied and claimed we weren’t required to work late on Fridays. So it never went anywhere." [Same article](https://scoop.upworthy.com/worker-calls-out-boss-for-docking-pay-without-lunch-breaks)
- "So, we worked a half hour every day without pay." [Straight Dope forum, a hospital worker, 2001](https://boards.straightdope.com/t/hourly-workers-clock-in-and-answer-this-one/54321)
- "I have spent a cumulative two hours of MY PERSONAL TIME (!) editing, revising, and writing physical copies" [UKG Pro review](https://itunes.apple.com/us/rss/customerreviews/page=7/id=6445849909/sortBy=mostRecent/json)
- "Got a new phone and when I did lost all time cards" [Punch Time Clock review](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1400078107/sortBy=mostRecent/json)

## Today

The task: show payroll which lunches she worked last month.

- **Phone notes.** Quick to write, but they can be written or changed the night before the meeting.
- **Emailing herself.** Dated, but nothing adds up the hours or compares them with a stub.
- **The employer's time clock.** The employer sets it, and can edit it.
- **Asking coworkers later.** By then they have forgotten, or are afraid to say.

## Why this wins

First minute with a note: she types "no lunch". It has no total, and a date anyone can doubt. First minute here: she sends "no lunch" in chat, the total goes up by 30 minutes, and the time on it is not hers to choose.

Polkadot is the reason: the network stamps the time, and a contract with no edit, no delete and no owner keeps the order. On a normal server, whoever runs it could backdate a line.

## Shape

`solo-daily`. Nearest:

- **Witness Mark** proves one file existed on a date. This is a daily habit with a total and a payday check.
- **Habit Pact** needs friends. This works alone, and a missed day can be added, marked late.
- **Sign Off** holds money between two sides. This holds a record, and no money.

## Scenario

The sample opens on Friday, December 18, 2026, payday, on Marisol's 20th weekday shift since November 23. Of the 19 before it, she worked through 13 lunches: 3, 4 and 3 in the first three weeks, then 3 by Thursday. That is 6 h 30.

- **Mon:** in at 6:55. "No lunch" at 12:40. Devon Clarke, an aide on the ward, backs her up at 12:52.
- **Tue:** got lunch.
- **Wed:** a fall on the ward, and she forgets. At 4:10 pm she adds "no lunch, about 12:30". It is marked late.
- **Thu:** no lunch at 12:58. Devon backs her up. He also backed December 3 and 9.
- **Fri:** in at 6:52. "No lunch" at 12:46 makes 7 h. Her stub for November 30 to December 11 says 80 h. Her log says 83 h 30, because 7 of those 10 lunches were worked. At 3:40 pm she sends the record to Anita Whitlow in payroll, who opens all ten shifts, the 3 lunches she got included.

## Scope

**Core action:** send "no lunch", in the chat or on the page.

1. In, no lunch, got lunch, out. One tap or one word each. (unpaid half hours)
2. Late entries and corrections, marked with both times. (time spent fixing timesheets)
3. Back me up: one coworker says yes the same day. (coworkers who denied it later)
4. Payday check: type the stub's hours, see the days that don't match. (60 hours over 8 months)
5. Send or save the record. (labor board, payroll)
6. A new phone opens the same log. (lost time cards)

**Largest thing on screen:** the hours owed, 6 h 30.

**Will not:** give legal advice, track location, contact an employer, hold money, or name a coworker without their yes.

**The reviewer's points:**

- **Claims:** it says "shows when you wrote it", never "proves you worked".
- **Permanence:** Paseo is a test network and can be reset. The page says so beside "Save a copy", which works offline.
- **Privacy:** every entry is sealed on her phone and is the same size, so "in" looks like "no lunch". No name, workplace or readable hours go on the chain. What still shows: an unnamed account wrote something, and when. Anyone who learns which account is hers can guess shifts from those times. The send step says this, because sending a record reveals the account.
- **Late entries:** allowed, always marked.
- **Forgetting:** a chat message and a notification at her usual lunch time.
- **Depth:** four areas below, all on the path from "no lunch" to payday.

## Stack

**`contracts`: the log**
- Can do: show that a line was written at that minute and never changed.
- Core step: every entry. The contract takes only the next entry in order, at one fixed size, and stamps the block time. Each entry's fingerprint includes the one before.
- On a server: its owner could backdate, edit or drop a line.

**`app`: the chat**
- Can do: log a lunch in two words, one-handed.
- Core step: the room takes in, no lunch, got lunch, out and payday. A scheduled notification asks about lunch. Her username tells Devon who is asking.
- On a server: another login and another app to open mid-shift.

**`statements`: back me up**
- Can do: get a coworker's yes while both remember.
- Core step: after "no lunch", a sealed request reaches Devon's phone live. His yes, signed by his own account when he is signed in, comes back and goes into her next contract entry, so it carries that day's time.
- On a server: its owner would know who backs whom, and could invent a yes.

**`bulletin`: the record**
- Can do: hand payroll a link that opens that pay period and nothing else.
- Core step: payday. The sealed record is stored by its content ID, with the key only in the link. The reader's page fetches it, checks the ID, then checks every entry against the contract.
- On a server: its owner could read it or swap it. Files last about two weeks, so the link shows its last day and she can send a fresh one.

**Depth**
- `crypto`: AES-GCM with a separate key per entry, made from a secret on her phone. The record carries only the keys for its own shifts. Each entry also commits to its words, so it can't open two ways.
- `algorithm`: linked timestamping (Haber and Stornetta, 1991). Property tested: change, drop or reorder any entry and the check fails. She can't leave out the days she did get lunch.

| Capability | Package and call | Permission | Without it |
|---|---|---|---|
| Log | `Revive.call`, `ReviveApi.call` | `ChainSubmit` | A lunch waits on the phone, then goes out with both times |
| Account | `product-sdk-signer` | `ChainSubmit` | The sample |
| Chat | `getChatManager` | none | The page has every action |
| Reminder | `getNotificationManager` | asked when set | The chat asks |
| Back me up | `product-sdk-statement-store` | `StatementSubmit`, `StatementStoreAllowance` | Devon sends his yes as a link |
| Record link | `product-sdk-cloud-storage` | `BulletinAllowance` | A saved file, same check |
| Entry secret | `deriveEntropy`, `product-sdk-crypto` | none | A secret in app storage and a recovery code |
| Name | `getUserId` | none | She types one |

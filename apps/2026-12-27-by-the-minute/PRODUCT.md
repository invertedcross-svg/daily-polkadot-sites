# By the Minute

## Person

Anyone who charges for time, and whoever wants some of it. A language tutor, an accountant, a mechanic on the phone, a studio with a room by the hour. Each sets it up with their own name, price and rules in a minute. The moment: someone writes "can I just ask you something?" and the answer is worth ten minutes, not an hour and not nothing.

## Problem

Short bits of time are hard to sell and risky to buy.

- "I get a bill $600 charge. what?" "She goes oh I guess we went over our 15 minutes" [Jane Westfall, a caller, Trustpilot, 14 Oct 2025](https://nz.trustpilot.com/review/intro.co)
- "In a recent session they took a 50% fee without disclosing any changes!" [Lauren Ciminera, an expert, the same page, 6 Nov 2025](https://nz.trustpilot.com/review/intro.co)
- "all I saw and all I agreed on was the 5 dollars" [a customer, in the FTC's complaint against JustAnswer](https://www.ftc.gov/system/files/ftc_gov/pdf/JustAnswer-Complaint_0.pdf)
- "I'm tired of giving away advice when there's no real opportunity" [Cherie Buziak, consultant, Freelancers Union](https://blog.freelancersunion.org/2016/12/21/pick-your-brain/)
- "If my session is shorter do I have to pay for the full thing" [a student, Wyzant, 5 Oct 2022](https://www.wyzant.com/resources/answers/907562/if-my-session-is-shorter-do-i-have-to-pay-for-the-full-thing)

## Today

The task: ten minutes of someone's time, paid fairly.

- **A free call.** Most people say yes twice and then stop answering.
- **A booking page.** It sells half an hour or an hour, paid before.
- **Clarity.fm.** By the minute, but it charges the card up front, [takes 15%](https://clarity.fm/help/topics/6/payments-fees) and pays within 14 days.
- **"Send me $20 and I'll call."** Somebody has to trust somebody.

## Why this wins

First minute on a booking page: pick a slot next week, pay for an hour. First minute here: open the link, see "$2 a minute, first 2 free", choose the most you'll spend, and ask.

Polkadot is the reason. The limit sits in a contract, so the seller knows it's there and the caller knows nothing past it can be taken. Either one stops it. The seller is paid at that moment and the rest goes back, with no company to hold it, take a part or decide.

## Shape

`meter`, new: money runs from one person to another for exactly as long as something lasts, and either can stop it.

- **Nine Left** sells whole classes ahead. Here nothing is bought ahead: time is counted as it passes.
- **Clocked On** keeps a private log of hours. Here both sides see one clock, and it pays.
- **Sign Off** pays for a finished job. Here there is nothing to approve.

## Scenario

The sample opens on a call that is running, and three sellers can be tried: a tutor at $1 a minute, an accountant at $3, a rehearsal room at 40 cents.

- **Tuesday:** Lina Duarte, who teaches Portuguese, sets $1 a minute, first 2 free, and puts her link in her profile.
- **Wednesday, 6:10 pm:** Theo asks for at most $15 and leaves a number only Lina can read. Her chat says so. She taps "I'm ready" and calls. Theo taps Start.
- **6:22:** the meter shows $10. "Still talking?" Theo keeps going.
- **6:26:** he taps Stop at 16 minutes. Lina has $14, Theo has $1 back.
- **Friday:** Harbor Books, three accountants, share one page at $3. A caller asks and nobody answers in 15 minutes: the caller takes the $30 back.
- **Saturday:** Room Two puts the link on its door. A band starts the meter as they walk in.

## Scope

**Core action:** start the clock, watch the money, stop it.

1. A page of your own: name, what for, price, free minutes, how you'll meet. (free advice)
2. The most you'll spend, chosen before. (a $600 bill)
3. One clock for both, which either can stop. (pay for the full thing)
4. "Still talking?" every ten minutes. No answer, and the money stands still. (went over)
5. The seller can end it for less, down to nothing.
6. "Free now": callers see who can answer this minute.
7. More than one person can answer a page, so a business can use it.

**Largest thing on screen:** the money so far.

**Will not:** find callers, carry the call itself, rank sellers, or judge the advice.

**The reviewer's points:**

- **Forgotten Stop:** the money runs ten minutes at a time. Hanging up and forgetting costs at most what's left of the ten.
- **Starting:** the seller says ready, then the caller starts it. Unanswered for 15 minutes, all of it can be taken back, and before that too.
- **Any seller:** setup is name, what for and price. The sample holds three trades and changes between them.
- **Chat:** ask, ready, start, still talking, stop and the receipt all work there.
- **Honest wording:** the clock counts to the block Stop lands in, a few seconds after the tap. The sheet says a seller is paid seconds after it stops.

**What a stranger still sees:** each page and its price, which accounts paid it, when, how long and how much. The number and the question are sealed.

**How long it lasts:** pages and receipts stay in the contract. This is a test network and can be reset. The key that opens callers' notes comes from the seller's wallet, or from the phone where the app won't give one: then a new phone can't read open requests.

## Stack

**`contracts`: the clock and the limit**
- Can do: talk to a stranger with neither paying first.
- Core step: ask, start, keep going, stop.
- On a server: a company holds the money and decides.
- `Revive.call`, `ReviveApi.call`. Needs `ChainSubmit`. Without it: read the page.

**`assets`: CASH**
- Can do: pay $1 and get $14 back.
- Core step: the limit goes in with the ask. Stop pays both in one call.
- On a server: card fees on every short call.
- `Assets.approve_transfer`. Without it: the sheet says what's missing.

**`statements`: who's free, who's there**
- Can do: see "free now" before asking, and see the other side go.
- Core step: before the ask, and beside the clock.
- On a server: one more account. Without it: the contract is read every few seconds.
- `StatementStoreClient`. Needs `StatementSubmit`.

**`app`: chat, notifications, name**
- Can do: run a whole call from Chats, and be told when someone asks.
- On a server: one more app for both.

**Depth.** `multiparty`: asked, ready, running, standing still, over, with a way out for both in each. `realtime`: free now and still there. `crypto`: the number and question are sealed to the seller's key.

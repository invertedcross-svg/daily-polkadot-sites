# By the Minute

<img src="public/hero/hero-start.png" alt="The first screen on a phone, on mauve. What's your price per minute? Four square answers: $0.40 room, $1 tutor, which is chosen, $3 adviser, and Other. Under them two flights of stairs cross, drawn as solid blocks with their shadows, one step for each minute: the white one comes down from They put in $15, the dark one climbs to You earn, and a dollar coin stands on each. A pane of blue glass cuts through both at 11 minutes, and two blocks under it read $9 yours on black and $6 goes back on white. The blue button says Get my link." width="250"> <img src="public/hero/hero-talking.png" alt="The caller's phone during a call. Talking to Lina. The two flights are solid as far as 8 minutes, where the pane of glass and the two coins stand, and go on pale to the moment the phone asks Still talking? The blocks read $6 theirs, $9 yours, over a blue button, Stop and pay." width="250"> <img src="public/hero/hero-stopped.png" alt="The same phone after the stop. Stopped at 12 minutes. The stairs end at the glass, and the two blocks have come apart, $10 paid on black and $5 back to you on white, and the button says Ask Lina again." width="250">

For anyone who charges for time, and whoever wants ten minutes of it: set a price per minute, send the link, and one clock pays you until either of you stops it.

1. Lina teaches Portuguese. She sets $1 a minute, the first 2 free, and puts her link in her profile.
2. Theo opens it, puts in $15 at most, and leaves a number that only Lina can read.
3. Her chat tells her. She taps **I'm ready** and calls, and Theo starts the clock.
4. At 10 minutes it asks him "Still talking?" With no answer, the clock pauses.
5. He stops at 16 minutes. Lina has $14 and Theo has $1 back, in that same moment.

The same page works for an accountant at $3, three people who share one page, or a rehearsal room at 40 cents that starts as you walk in. Setting it up takes a price, a name and what it's for.

## What the chain does for them

- **The limit is really there.** A contract holds it, so the seller knows it can be paid and the caller knows nothing past it can be taken.
- **Nobody decides.** Either one stops, and both are paid by the same call. No company holds the money or takes a part.
- **An unanswered call costs nothing.** Until the clock starts, all of it can be taken back.

The contract is `contracts/ByTheMinute.sol`, on Paseo, a test network. The money is test CASH.

## Open it

In the Polkadot app, open `by-the-minute-dec27.paseo`. In a browser: [by-the-minute-dec27.paseo.li](https://by-the-minute-dec27.paseo.li/), or [the sample](https://by-the-minute-dec27.paseo.li/#demo=start), which needs no account.

The chat runs a whole call too, from the ask to the receipt.

## Not tested inside the app

Signing in, putting money in, starting, stopping, the chat, notifications and the live signals ran on the sample and in tests, not on a phone. Two tiny calls ran on Paseo outside the app.

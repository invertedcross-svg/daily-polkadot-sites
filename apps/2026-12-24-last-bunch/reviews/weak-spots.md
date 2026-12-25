# Weak spots

What a hostile or a confused person can do, and what holds.

## Can still happen

- **The grower can stop the price.** Marking the remaining bunches as sold in person ends the sale at the price of that moment. A friend taking the last bunch does the same. The buyers' promise still holds: nobody pays more than the price they said yes to. No screen claims the grower can't.
- **A buyer can take the flowers and then tap "Get a refund".** The money comes back and the grower is one bunch short. That account can never say yes at that stall again, and the grower sees how often it happened. The contract can't see who holds the flowers.
- **One person with two accounts can take two bunches.** One each is per account.
- **A first name is whatever someone types.** The account beside it on chain is the real one.
- **"4 watching" and "5 min away" are claims.** They travel phone to phone, unsigned by the contract, and anyone could send false ones. Nothing about money depends on them.
- **A reminder can come after the last bunch has gone.** It is set for the exact minute the price gets there, and it says "if any are left".
- **The minute is the chain's.** Blocks carry a time a few seconds off a wall clock, so a yes at the edge of a fall can land on either side. If it lands after the fall it pays less. If the price were higher than agreed the contract refuses it.
- **Every stall's flowers are drawn as paperwhites.** The pictures count bunches. The words say what is in one.
- **This is a test network.** It can be reset, and every sale with it.

## Can't happen, and what stops it

- **Paying more than your yes.** The yes carries the most it may take, and the last price is never above it (contract fuzz test and domain property).
- **Paying twice or being paid twice.** One yes per account per sale, and each claim is closed before any CASH leaves, also when the payout calls back into the contract (test with a hostile receiver).
- **One stuck account holding up the rest.** A payout that fails waits for its owner in the contract, and everyone else is paid.
- **Replaying an old yes.** The sale's number and its end are checked on every call.
- **Losing the money when nobody taps.** After collecting ends anyone can settle the sale, for everybody.

## Checked only on the sample

- Two tabs, a refresh in the middle of a send, and a second person's link need a signed-in account, which a plain browser doesn't have. The check before a yes, a price that falls while the sheet is open, and a send that may still land are covered by tests on the fake chain.

# Review

## Promises and their tests

| The product promises | The test that checks it |
|---|---|
| Nobody reads an offer before the closing second | `another round's number opens nothing that fits`, `the number comes out after the close, never before`, `nobody's amount is said before it opens` |
| The seller can't change the photo once offers are in | the contract keeps its fingerprint; `a poster comes back as it went in` |
| The best offer wins, and the earliest of two equal ones | `test_theBestOfferWins`, `test_aTieGoesToWhoeverCameFirst` |
| Everyone else gets everything back | `test_fortyOffersPaidInPages`, `test_aBlockedAccountStopsNobody`, `testFuzz_itHoldsWhatItOwes` |
| The seller is paid when the buyer says "I have it" | `test_gotItPaysTheSeller` |
| A buyer who goes quiet loses at most a tenth, after two days to answer | `test_noShowAndNoWordCostsATenth`, `test_noShowHasItsTwoDays` |
| Silence sends the money back | `test_silenceSendsItBack` |
| A spoiled offer costs only its maker | `test_aBadOfferHoldsNobodyUp`, `test_hidingAnOfferCostsATenth` |

One full sale also ran on Paseo by script: two shut offers, opened by the real public clock, paid out.

## Not tested inside the Polkadot app

Everything in it: signing, CASH approval, the photo upload, the public clock's address, chat, reminders, the username. They ran on the sample, in tests, or from a script.

## Weak spots

- It can't tell whether the thing is as described, or who didn't turn up. A winner who says it was never handed over gets everything back.
- After closing, every amount and account is public for good.
- Someone could open only their own offer and hope no other phone looks for twelve hours.
- A photo with a busy room behind it keeps its background.
- Nobody outside has audited the contract.

More in [reviews/weak-spots.md](reviews/weak-spots.md).

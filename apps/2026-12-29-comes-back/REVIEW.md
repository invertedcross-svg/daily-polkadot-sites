# Comes Back: review

| Review | Rounds | Last scores |
|---|---|---|
| First screen | 2, passed in the second | 24, 25 of 30 |
| Design critic | 3, passed in the third | 4 or 5 in every score |
| Product reviewer | 2, passed in the second | 4 in every score. Needs in-app proof |

## Promises and their tests

| Promise | Test |
|---|---|
| A quiet day sends all of it to the borrower | `test_quietDayGoesBack`, `test_notBeforeTheDay` |
| Only the lender can send it back early | `test_onlyTheLenderCanSayFine` |
| With a claim, the rest goes back at once | `test_theRestGoesBackAtOnce` |
| Damage is paid only if the borrower or the decider agrees | `test_borrowerAgrees`, `test_everyoneKeepsToTheirPart`, `test_nobodyDecides` |
| The lender takes the offer they saw, never another | `test_aChangedOfferIsNotAccepted` |
| The decider waits for an answer, two days at most | `test_deciderWaitsTwoDaysForAnAnswer` |
| Seven silent days after a claim send it back | `test_silenceSendsItBack` |
| One link, one deposit | `test_aLinkWorksOnce` |
| An account that can't be paid holds nobody up | `test_aBlockedAccountCannotStopAClaim` |
| Every cent put in is paid out | `testFuzz_everyCentIsPaid` |
| The sample keeps the contract's rules | `src/demo/scenario.test.ts` |

## Not tested inside the Polkadot app

Every screen ran on the sample, in a browser. Not run in the app: signing in, putting money down, "Fine", a claim with its photo, an answer, a decision, taking it back, the chat, notifications, and Sam's yes between phones. On Paseo, outside the app, two tiny loans went through.

## Weak spots

- **The lender picks the decider.** It could be a friend, or their own second account. The borrower sees who before any money moves.
- **The photo is the lender's.** It can't be swapped later, but nothing says it is honest.
- **Late is late.** A claim after the day is refused, even for a thing that never came back.
- **Money waits for a tap.** From the day on anyone can send it home, but someone has to.
- **A stranger sees** three accounts, the sum, the day and how it ended.

The rest is in [reviews/weak-spots.md](reviews/weak-spots.md).

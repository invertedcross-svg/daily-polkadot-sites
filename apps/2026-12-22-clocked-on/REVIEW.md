# Clocked On: review

The reviewers' replies are in `reviews/`, unedited. The last round: design pass (idea 5, layout 4, typography 4, color 5, imagery 4, motion 4, consistency 4, economy 4, distinct 5, finish 4) and product pass (every score 4, "needs in-app proof"). That took five design rounds and four product rounds, where the recipe allows three: rounds four and five came after the recipe gained a finish pass and four checks.

## Promises and their tests

| Promise | Test |
|---|---|
| A written line never changes | `testFuzz_writtenLinesNeverChange` |
| Only the next line is taken, at one size | `test_onlyTheNextLine`, `test_oneSizeOnly` |
| The time is the network's | `test_writeStampsTheBlocksTimeAndLinksTheLine` |
| Nobody else writes to your log | `test_logsStayApart`, `test_nothingElseWrites` |
| Change, drop or swap a line and the check says so | `src/domain/seal.test.ts`, `src/domain/record.test.ts` |
| A record holds every line in its dates | `src/domain/record.test.ts` |
| A correction keeps both answers | `src/domain/record.test.ts` |
| A lunch tapped with no signal goes out once, with both times | `src/state/book.test.ts` |

## Not tested inside the Polkadot app

Every screen ran on the sample in a browser, and every flow on fakes in tests. Not run in the app: the chat and its replies, the lunchtime reminder, signing with an account, a coworker's request and yes between two phones, the payroll link's stored file, lines held with no signal, saving a file, a second device. The contract is live on Paseo and its smoke test passed.

## Weak spots

No score is under 4. What the last reviewers would fix first: payroll's page does not show the stub's hours beside the log's; the squares have no week or month labels; the empty screen does not say what the product is for; "More" is plainer than the rest; the chat repeats its menu.

- Paseo can be wiped. After a wipe a saved copy can't be checked.
- A payroll link lasts about two weeks and reveals the account: its holder can see when she logs from then on.
- The network shows when a line was written, not whether it is true.
- A coworker's name is typed. A signed yes shows only that the account isn't hers.
- Hours can't be marked as paid, so the total only goes up.
- A lunch can be corrected once. A wrong "Clock in" can't be taken back.

Every line: [reviews/weak-spots.md](reviews/weak-spots.md).

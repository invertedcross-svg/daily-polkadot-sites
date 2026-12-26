# Going Dutch: review

## Promises and their tests

| Promise | Test |
|---|---|
| The fifteenth pays $2.80 and the other 14 get 20 cents | `test_the_fifteenth_pays_280_and_the_rest_get_20_cents` |
| Everyone ends up having paid the same | `testFuzz_everyone_ends_even`, `src/domain/split.test.ts` (property) |
| The maker gets the cost and never more | `test_paying_your_own_bill_earns_nothing`, `src/domain/split.test.ts` (property) |
| At 50 cents it's free for everyone | `test_at_50_cents_it_is_free_and_the_key_is_for_everyone` |
| You never pay more than the sheet said | `test_a_join_never_costs_more_than_was_shown` |
| The files open only for people who joined | `test_the_key_is_for_people_who_may_have_it`, `src/domain/parcel.test.ts` |
| Damaged files are refused | `src/domain/parcel.test.ts` (property) |
| Whoever joins keeps the files up two more weeks | `src/demo/scenario.test.ts`, `src/worker/bot.test.ts` |
| The chat says so once before a set goes, and one press keeps it | `src/worker/bot.test.ts` |
| Closing takes nothing from anyone | `test_closing_keeps_what_people_have` |
| Only people who joined can say it isn't what was shown | `test_only_people_who_joined_can_doubt_and_once_each` |

**Reviews:** the product passed in its fourth round, 4 on every line, after the files stopped running out. The reviewer wants proof from inside the app. The first screen didn't pass in four rounds (22 of 30 in the last): its open card is laid out like Last Bunch's, and four names and five rows are more than it needs. Design passed in its third round, 4 or 5 on every line, on the version before this. All are in `reviews/`.

## Not tested inside the Polkadot app

Every screen ran on the sample, in a browser. Not run in the app: signing in, joining, downloading a real set, posting files to the network, taking money back, the chat and notifications. On Paseo, outside the app, one small split went through.

## Weak spots

- **The bill is the maker's word.** Nobody can check it. The share is what people judge.
- **No refund.** People who joined can say the files aren't what was shown, and that's all.
- **The seal is light.** The contract gives the key to people who joined, and someone who digs can read it.
- **Files last two weeks** after someone last joined or kept them up. After that the set can't come back.
- **Everything about a join is public:** the account, the name, the time and the amount.

The rest is in [reviews/weak-spots.md](reviews/weak-spots.md).

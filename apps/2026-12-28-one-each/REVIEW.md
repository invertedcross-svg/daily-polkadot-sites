# One Each: review

**The design review did not pass.** Its third and last round gave motion 3 of 5, and 4 or 5 for the rest: the draw's result came up all at once. That was changed afterwards, and no reviewer has seen the change.

| Review | Rounds | Last scores |
|---|---|---|
| First screen | 3, passed in the third | 23, 23, 24 of 30 |
| Design critic | 3, not passed | motion 3, the rest 4 or 5 |
| Product reviewer | 3, passed in the third | 4 in every score. Needs in-app proof |

## Promises and their tests

| Promise | Test |
|---|---|
| The giver sets every part | `test_the_giver_sets_all_of_it` |
| One to a person, also with two accounts | `test_one_person_with_two_accounts_gets_one`, `test_nobody_joins_twice` |
| A proof counts for its own account only | `test_a_proof_counts_for_its_own_account_and_kind_only` |
| Exactly as many winners as there are things | `test_too_many_is_a_draw_with_exactly_as_many_winners`, `testFuzz_every_place_is_taken_once` |
| Coming first changes nothing | `test_the_draw_is_even` |
| Nobody can know the draw while the line is open | `test_the_draw_waits_for_a_block_nobody_knows` |
| Whoever missed out goes first next time | `test_whoever_missed_goes_first_next_time`, `test_a_turn_owed_waits_until_it_is_used` |
| A number works once | `test_collecting_works_once_and_only_for_who_got_one` |
| Passing it on helps the next in line | `test_passing_gives_it_to_the_next_in_line` |
| What nobody came for goes to the next in line | `src/worker/script.test.ts` |
| Each code opens on one phone | `src/domain/codes.test.ts` |

## Not tested inside the Polkadot app

Every screen ran on the sample, in a browser. Not run in the app: the personhood proof, getting in line, the draw, the counter, codes, the chat and notifications. On Paseo, outside the app, one draw between two test accounts went through, open to any account.

## Weak spots

- **The proof is unproven on a phone.** Until a verified person tries it, "one to a person" rests on tests with a stand-in.
- **Few people are checked yet.** The giver can choose "anyone", and then one person can hold several accounts.
- **A block maker could redo a draw.** Not worth it for a loaf. Think twice for something worth thousands. A draw nobody presses for eight minutes starts over with a new block, so press it soon.
- **Nothing says the loaves exist,** or that the giver is who they say.
- **A code can be sold once it's read.**

The rest is in [reviews/weak-spots.md](reviews/weak-spots.md).

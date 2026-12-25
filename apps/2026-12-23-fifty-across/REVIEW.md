# Fifty Across: review

The reviewers' replies are in `reviews/`, unedited. Design passed in round 2 (idea 5, layout 4, typography 4, color 4, imagery 4, motion 4, consistency 5, economy 4, distinct 5, finish 4) after failing round 1 on motion and finish, 3 each. Product passed in round 1, 4 on every line, and "needs in-app proof". Small fixes after round 2 were not judged again.

## Promises and their tests

| Promise | Test |
|---|---|
| The whole price goes to the maker and the helper, and nothing stays | `test_the_whole_price_lands_and_nothing_stays`, `testFuzz_every_unit_is_shared_out` |
| The contract gives the key to buyers, the maker and the helper | `test_the_key_is_for_people_who_may_have_it` |
| Nobody pays twice, and a refused payment opens nothing | `test_nobody_pays_twice_or_for_their_own`, `src/state/shop.test.ts` |
| The free half gives away no letter and no clue of the rest | `src/domain/puzzle.test.ts`, `src/domain/lock.test.ts` |
| No clue can be swapped after the sale opens | `src/domain/lock.test.ts` |
| Only the finished grid signs a name, and a copied signature signs nobody else | `testFuzz_only_the_right_grid_signs`, `test_a_copied_signature_signs_nobody_else` |
| Letters stay where they were when the halves join | `src/state/shop.test.ts` |
| An expired file can be put back by anyone who opened it | `src/state/shop.test.ts` |

## Not tested inside the Polkadot app

Every screen ran on the sample in a browser. Not run in the app: signing in, paying, signing the list, the chat and its replies, notifications, storing a new puzzle's file, following a maker. On Paseo, outside the app, a sale, its split, the key, a signature and taking a puzzle off sale all went through.

## Weak spots

What the reviewers would fix first: money can't be added from here when an account is short, "Solve by chat" only gives directions, and the live shelf has one puzzle.

- The lock is a shop door, not a safe: someone who digs in the contract's storage can read a key without paying, and a buyer can pass answers on.
- The finishers' list shows who holds the finished grid, not who solved it.
- Anyone can put anything up, and nobody can take down someone else's.
- A file lasts about two weeks. Buyers keep their copy, and one of them or the maker has to put it back.
- Which account opened which puzzle, when and for how much, is public.

Every line: [reviews/weak-spots.md](reviews/weak-spots.md).

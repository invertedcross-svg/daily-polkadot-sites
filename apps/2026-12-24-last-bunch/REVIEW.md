# Last Bunch: review

| Review | Rounds | Last scores |
|---|---|---|
| Design critic | 3, passed in the third | idea 5, layout 4, typography 4, color 4, imagery 4, motion 4, consistency 5, economy 4, distinct 5, finish 4 |
| Product reviewer | 2, passed in the second | useful 4, better 4, chain 4, app 4, phone 4, return 4. Needs in-app proof |
| First-screen critic | 3, none passed | 22, 24, 24 of 30. The third gave composition 3 |

## Promises and their tests

| Promise | Test |
|---|---|
| Nobody pays more than the price they said yes to | `testFuzz_one_price_for_all_and_nothing_left_behind`, `test_yes_never_pays_more_than_agreed` |
| Everybody pays the same last price | the same fuzz test, `src/domain/sale.test.ts` (property) |
| The last bunch stops the price, by a yes or in person | `test_the_last_bunch_sets_the_price_for_everybody`, `test_sold_by_hand_comes_off_the_count_and_can_stop_the_price` |
| Bunches left at closing: everybody pays what the clock ended on | `test_bunches_left_at_closing_go_at_the_price_the_clock_ended_on` |
| Nobody at the stall: all of it back | `test_nobody_there_refunds_and_parts` |
| Not while the stall is serving: 15 minutes after the last hand-over | `test_a_refund_waits_while_others_are_collecting`, `src/domain/sale.test.ts` |
| Called off: everybody gets everything back | `test_call_off_returns_everything` |
| One bunch per account | `test_one_each_and_never_your_own` |
| One account that can't be paid holds nobody up | `test_an_account_that_cannot_receive_holds_nobody_up` |
| "Tell me at $6.00" names the exact minute | `src/domain/sale.test.ts` (property) |
| The page and the contract refuse for the same reasons | `src/chain/market.test.ts` |
| No CASH appears or goes missing, whatever the order | `src/chain/market.test.ts` (property) |

## Not tested inside the Polkadot app

Every screen ran on the sample in a browser. Not run in the app: signing in, paying, collecting, calling off, the chat, notifications, reminders, the live count and walking times. On Paseo, outside the app, one small sale went through, change included.

## Weak spots

- The grower can end a sale early by marking bunches as sold in person. Nobody pays more than their yes, but the price stops where the grower likes.
- A buyer can take the flowers and ask for the money back once a quarter of an hour passes with nobody else served. It works once per stall and account.
- One person with two accounts can take two.
- "Watching" and "5 min away" are what phones say about themselves.
- Each yes is public: account, first name, price and minute.

Every line: [reviews/weak-spots.md](reviews/weak-spots.md).

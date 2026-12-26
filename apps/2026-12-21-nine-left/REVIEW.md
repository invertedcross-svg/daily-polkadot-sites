# Nine Left: review

## Promises and their tests

| Promise | Test |
|---|---|
| "I'm here" pays the teacher one class, and nobody else can say it | `test_one_class_is_paid_and_nine_are_left` |
| Only from 30 minutes before class until it ends | `test_the_door`, `src/domain/pack.test.ts` |
| Leaving: the classes you took count at the one-class price | `test_leaving_counts_classes_at_the_one_class_price` |
| If the teacher stops, all of it comes back | `test_stopping_lets_anyone_send_the_money_home` |
| Three weeks without a class: all of it comes back | `test_three_quiet_weeks_give_it_all_back` |
| Time away adds the same days to every pack | `test_time_away_moves_both_dates`, `test_a_pack_bought_before_time_away_begins_gets_all_of_it` |
| New prices never touch a pack already bought | `test_new_terms_never_touch_a_pack_already_bought` |
| A full or called-off class costs nothing | `test_a_full_class`, `test_calling_off` |
| No money appears or goes missing | `testFuzz_the_closing_rule`, `src/chain/nineleft.test.ts` (property) |
| Two answers at once send one call | `src/worker/bot.test.ts` |

**Reviews:** first screen 24 of 30 in its third round, product 4 on every line in its first, design 4 on every line in its third. All are in `reviews/`.

## Not tested inside the Polkadot app

Every screen ran on the sample, in a browser. Not run in the app: signing in, buying a pack, saying "I'm here", taking money back, a teacher's setup, the chat, notifications and the live "on the way". On Paseo, outside the app, one tiny pack went through.

## Weak spots

- **Neither pitch review said "build".** The reviewer's doubt was why a teacher would agree to wait for the money. The answer here is that students buy ahead again when it comes back by itself. No teacher has been asked.
- **"I'm here" from the sofa.** The contract knows the time, not the place.
- **A friend can keep the three-week clock alive.** Leaving is still possible, at the one-class price.
- **Everything is public:** the account, the name typed, and which classes at what hour.
- **A pack is not a booking.** A full class costs nothing, and you've still made the trip.

The rest is in [reviews/weak-spots.md](reviews/weak-spots.md).

# Any Requests: review

| Review | Rounds | Last scores |
|---|---|---|
| First screen | 3, passed in the third | 24, 24, 25 of 30 |
| Design critic | 2, passed in the second | 4 in every score, 5 for distinct |
| Product reviewer | 1, passed | 4 in every score. Needs in-app proof |

## Promises and their tests

| Promise | Test |
|---|---|
| Played: all the money on the song goes to the player, 10 minutes later | `test_paidWhenPlayed` |
| Not played by closing: every dollar goes back whole | `test_backWholeWhenNotPlayed`, `test_oneCallEndsTheNight` |
| Take it off until your song starts, and not after | `test_takeOffUntilStarted` |
| It wasn't that song: more than half the money sends it all back | `test_overHalfTheMoneyUndoes`, `test_tooLateToSayAfterTenMinutes` |
| Only the player can start songs and close the night | `test_onlyThePlayer` |
| More money is always ahead | `src/domain/night.test.ts` (property) |
| An account that can't be paid holds nobody up | `test_undeliverableCashWaits` |
| No CASH appears or goes missing | `testFuzz_moneyInIsMoneyOut`, `src/domain/night.test.ts` (property) |
| A tap on something that just changed is refused before signing | `src/chain/requests.test.ts` (two tabs) |
| An unknown outcome is never called a failure | `src/domain/words.test.ts` |

## Not tested inside the Polkadot app

Every screen ran on the sample, in a browser. Not run in the app: signing in, putting money down, taking it off, starting, disputing, collecting, the chat, notifications and the live signals between phones. On Paseo, outside the app, one tiny night went through: a paid song, and the rest sent back.

## Weak spots

- **A lie for a few dollars.** Whoever holds more than half the money on a song can say it wasn't played. That account is then out for the night.
- **A tap without a song.** The player is paid unless the people behind the song object within 10 minutes.
- **A friend's money.** A player can push their own songs up the line from a second account, and with more than half the money on a song nobody's objection can win.
- **Everything is public:** the account, the name, the song and the amount.
- **Money waits.** Nothing moves by itself: someone has to collect.

The rest is in [reviews/weak-spots.md](reviews/weak-spots.md).

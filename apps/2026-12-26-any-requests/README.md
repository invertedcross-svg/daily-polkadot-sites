# Any Requests

![The first screen on a phone, painted like an old fairground sign on deep green. A ribbon says Nina is playing La Vie en Rose. A red line runs down from it past the songs waiting, each with its money: Moon River $14, Dancing Queen $8, Piano Man $7. Below, At Last has a big painted $3 between a minus and a plus, an arrow shows it would go in second with $9, and the yellow button says Make it 2nd.](public/hero/hero-start.png)
![The same phone after the money is down. At Last now stands second in the line on a solid yellow bar with $9, and a painted 2nd fills the lower half, over Take it off and Add more.](public/hero/hero-in-line.png)

For a bar pianist who can't hear what table six is shouting, and for table six: put a dollar on a song, and it goes to the pianist when it's played or back to you when it isn't.

1. It's 9:41 on Thursday. Nina is playing at the Alder Room until 11, and four songs have money on them.
2. Grace scans the sign on the piano and puts $3 on "At Last". It has $9 now, and moves up to second.
3. Between songs Nina sees the next one in large letters and taps **Start it**. Ten minutes later the $9 is hers.
4. At 11 she collects $31, and the same tap sends Ted his $7 back. Nobody got to "Piano Man".
5. Next Thursday, Grace's chat says Nina is on. She types "At Last 2".

## What the chain does for them

- **The money sits on the song.** A contract holds it, so neither the pianist nor a company has it until the song is played.
- **It comes back whole.** Take it off before your song starts, or after closing if it never did.
- **If it wasn't that song, say so.** When more than half the money agrees within ten minutes, everyone gets theirs back.
- **A dollar is worth sending.** No card fee eats a third of it.

The contract is `contracts/AnyRequests.sol`, on Paseo, a test network. The money is test CASH. The scrollwork is drawn by the small script in `ornament/`.

## Open it

In the Polkadot app, open `any-requests-dec26.paseo`. In a browser: [any-requests-dec26.paseo.li](https://any-requests-dec26.paseo.li/), or [the sample](https://any-requests-dec26.paseo.li/#demo=start), which needs no account.

The chat does the whole thing too: type a song and a price.

## Not tested inside the app

Putting money on a song, taking it off, starting, collecting, the chat, notifications and the live signals ran on the sample and in tests, not on a phone. One tiny night ran on Paseo outside the app.

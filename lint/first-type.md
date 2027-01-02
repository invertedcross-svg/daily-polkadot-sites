# type: over the limit

7 blocking, 6 counted (limit 6), 0 notes. Phone: 5 sizes over all states (14 15 16 21 32), 2 families (Newsreader, IBM Plex Sans), weights 400 600. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | straight-quotes | home desktop li (+1 states): "Voters see where it went the day it's paid, not in a report…" | it's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop li (+1 states): "Nobody signs their own payout, not even from a second accou…" | it's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop span (+1 states): "The lines are fixed first. A curator starts a fund with its…" | fund's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop span (+1 states): "The app checks who's who. If the person asking isn't verifi…" | who's | curly | Use ’ for apostrophes and “ ” for quotes. |
| count | crowded-scale | home | 14/15, 15/16 | steps of 1.1 or more | Two sizes this close look like a mistake. Keep one; use weight or color for the difference. |
| count | timid-scale | home | 32 over 16.4 px, 2.0 times | 3 times | Take the largest size to 3 times body or more, and drop the middle sizes. |
| count | measure | home desktop span: "The app checks who's who. If the person asking isn't verifi…" | about 24 characters a line | 28 at least | Cap the column at about 34em (45 to 75 characters a line), or widen a column under 28. |
| count | body-size | home p.small: "On Paseo, Polkadot's test network, with test CASH. Contract…" | 14.1 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | heading-wrap | home desktop h1 (+1 states): "Public money, on an open budget sheet" | no text-wrap | balance | text-wrap: balance on headings. |
| count | kicker | home desktop p.eyebrow (+1 states): "For programs paid by Polkadot OpenGov" | 14.4 px caps above "Public money, on an open" | none | Delete the small caps line above the heading, or work it into the heading. |

3 more in lint/type.json: straight-quotes 7.

Skipped: stray-family and stray-size: no direction.json.

# type: over the limit

5 blocking, 3 counted (limit 6), 1 notes. Phone: 6 sizes over all states (14 17 21 28 47 120), 2 families (Young Serif, Instrument Sans), weights 400 600. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | straight-quotes | home desktop li.in (+1 states): "Away this week? Skip it in one tap, on the page or by reply…" | bakery's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop p.step-what (+1 states): "Pick your usual from the bakery's menu, how often, and how …" | bakery's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop a.text-link.on-char-link (+1 states): "See Ines's bake list" | Ines's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop p.in (+1 states): "In the Polkadot app each bakery you buy from gets a room in…" | "out | curly | Use ’ for apostrophes and “ ” for quotes. |
| count | too-many-sizes | home | 6: 14 17 21 28 47 120 | 5 | Merge neighbors until 3 to 5 sizes are left. |
| count | body-size | home p: "The Usual runs on Paseo, Polkadot's test network, and pays …" | 14 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | measure | home desktop p.in: "In the Polkadot app each bakery you buy from gets a room in…" | about 89 characters a line | 80 at most | Cap the column at about 34em (45 to 75 characters a line), or widen a column under 28. |
| note | loud-face | home | Young Serif on 4 blocks in the first screen | 3 | Give the display face one job per screen. |

1 more in lint/type.json: straight-quotes 5.

Skipped: stray-family and stray-size: no direction.json.

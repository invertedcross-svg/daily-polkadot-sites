# type: over the limit

16 blocking, 7 counted (limit 6), 1 notes. Phone: 8 sizes over all states (14 17 21 22 28 36 47 120), 3 families (Young Serif, Instrument Sans, Courier Prime), weights 400 600 700. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | straight-quotes | broken-link desktop p (+1 states): "The number after #b= is cut short or has extra characters, …" | can't | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-bake desktop p.run-words (+1 states): "31 usuals bought, 1 couldn't pay. When the bread is out, te…" | couldn't | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-bake desktop p.run-missed (+3 states): "Not bought: Leo (couldn't pay)." | (couldn't | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-bake desktop button.btn.quiet (+1 states): "Cancel this week's bake" | week's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | fake-bold | demo-saturday desktop span.bag-stamp (+1 states): "given" | Courier Prime 700 | a loaded file | Import the bold file, or set the weight to one that is loaded. |
| count | too-many-families | demo-bake desktop (+15 states) | young, instrument, courier | 2 | Keep two families. A superfamily counts as one. |
| count | heading-leading | new-bakery desktop p.sentence-line: "Pickup on from for ." | 2.1 at 24 px | 1.45 | 1.2 at 24 px, 1.1 at 32 px. |
| count | too-many-sizes | demo-sam-join (+2 states) | 6: 14 17 21 22 28 36 | 5 | Merge neighbors until 3 to 5 sizes are left. |
| count | body-size | demo-bake p.rows-note.on-char (+1 states): "Your own room in Chats, "Small Hours Bakery, bake list", sa…" | 14 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | demo-bake p.rows-note (+1 states): "A new price applies to usuals from the next cutoff. A usual…" | 14 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | home p: "The Usual runs on Paseo, Polkadot's test network, and pays …" | 14 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | measure | home desktop p.in: "In the Polkadot app each bakery you buy from gets a room in…" | about 89 characters a line | 80 at most | Cap the column at about 34em (45 to 75 characters a line), or widen a column under 28. |
| note | loud-face | new-bakery (+3 states) | Young Serif on 6 blocks in the first screen | 3 | Give the display face one job per screen. |

11 more in lint/type.json: straight-quotes 15.

Skipped: stray-family and stray-size: no direction.json.

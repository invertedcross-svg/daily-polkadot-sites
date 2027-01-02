# type: over the limit

26 blocking, 12 counted (limit 6), 1 notes. Phone: 22 sizes over all states (13 15 16 17 18 19 20 21 22 24 26 28 30 34 37 42 46 71 72 75 103 118), 2 families (Archivo Black, Archivo), weights 400 500 600 700. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | straight-quotes | broken-link desktop p (+1 states): "The number after quiz= is missing or has extra characters, …" | can't | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-final desktop p.demo-who (+1 states): "Sample night on Tom's phone. Nothing is saved." | Tom's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-final desktop p (+15 states): "Pens Down runs on Paseo, Polkadot's test network: the pot i…" | Polkadot's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-handin desktop p.demo-who (+5 states): "Sample night on Priya's phone. Nothing is saved." | Priya's | curly | Use ’ for apostrophes and “ ” for quotes. |
| count | crowded-scale | demo-marking (+8 states) | 15/16, 16/17, 17/18, 18/19, 19/20, 22/24 | steps of 1.1 or more | Two sizes this close look like a mistake. Keep one; use weight or color for the difference. |
| count | too-many-sizes | home (+10 states) | 14: 13 15 16 17 18 19 22 24 30 34 42 46 103 118 | 5 | Merge neighbors until 3 to 5 sizes are left. |
| count | centered-long | home p: "Teams hand in as often as they like until you call it. Each…" | 3 lines | 2 | text-align: start. Center only text of one or two lines. |
| count | too-many-weights | demo-final (+1 states) | 400 500 600 700 | 3 | Keep two or three weights. Use size or color for the other levels. |
| count | body-size | home p: "Pens Down is a daily site built for the Polkadot app. It ru…" | 13 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | host-form small: "If the night isn't finished by then, anyone can cancel it a…" | 13 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | tap-size | demo-final a.demo-step (+7 states): "Before" | 13 px | 14 | Set button and link text at 14 px or more. |
| count | measure | home desktop p: "It can't stop someone Googling on a second phone, any more …" | about 86 characters a line | 80 at most | Cap the column at about 34em (45 to 75 characters a line), or widen a column under 28. |
| count | body-size | demo-handin p.aside (+1 states): "Answers stay on this phone until you hand in. Handing in se…" | 15 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | host-form p.form-note: "You make the night in the Polkadot app, where you approve i…" | 15 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | missing-weight | demo-final desktop span.won (+3 states): "Wins $30.80" | Archivo 700 | a loaded file | This weight shows as the nearest loaded one. Import it, or use a loaded weight. |
| count | tabular | home desktop span.amt (+1 states): "$30.80" | 3 rows, proportional | tabular-nums | font-variant-numeric: tabular-nums on numbers that stack. |
| note | loud-face | demo-marking (+9 states) | Archivo Black on 16 blocks in the first screen | 3 | Give the display face one job per screen. |

22 more in lint/type.json: straight-quotes 26.

Skipped: stray-family and stray-size: no direction.json.

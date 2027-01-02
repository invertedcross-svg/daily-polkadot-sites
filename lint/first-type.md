# type: over the limit

11 blocking, 8 counted (limit 6), 1 notes. Phone: 14 sizes over all states (13 15 16 17 18 19 22 24 30 34 42 46 103 118), 2 families (Archivo Black, Archivo), weights 400 500 600 700. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | straight-quotes | home desktop figcaption (+1 states): "Dev's phone meanwhile: who's in, who's still writing." | Dev's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop h2 (+1 states): "Every table has its score before you've read the next quest…" | you've | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop p (+1 states): "Send a round's marks and every phone shows its own ticks an…" | round's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop h2 (+1 states): "Answer from your team's room in Chats." | team's | curly | Use ’ for apostrophes and “ ” for quotes. |
| count | crowded-scale | home | 15/16, 16/17, 17/18, 18/19, 22/24, 42/46 | steps of 1.1 or more | Two sizes this close look like a mistake. Keep one; use weight or color for the difference. |
| count | too-many-sizes | home | 14: 13 15 16 17 18 19 22 24 30 34 42 46 103 118 | 5 | Merge neighbors until 3 to 5 sizes are left. |
| count | centered-long | home p: "Teams hand in as often as they like until you call it. Each…" | 3 lines | 2 | text-align: start. Center only text of one or two lines. |
| count | too-many-weights | home | 400 500 600 700 | 3 | Keep two or three weights. Use size or color for the other levels. |
| count | body-size | home p: "Pens Down is a daily site built for the Polkadot app. It ru…" | 13 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | measure | home desktop p: "It can't stop someone Googling on a second phone, any more …" | about 86 characters a line | 80 at most | Cap the column at about 34em (45 to 75 characters a line), or widen a column under 28. |
| count | missing-weight | home desktop span.room-name (+1 states): "The Wheatsheaf, Tuesday" | Archivo 700 | a loaded file | This weight shows as the nearest loaded one. Import it, or use a loaded weight. |
| count | tabular | home desktop span.amt (+1 states): "$30.80" | 3 rows, proportional | tabular-nums | font-variant-numeric: tabular-nums on numbers that stack. |
| note | loud-face | home | Archivo Black on 6 blocks in the first screen | 3 | Give the display face one job per screen. |

7 more in lint/type.json: straight-quotes 11.

Skipped: stray-family and stray-size: no direction.json.

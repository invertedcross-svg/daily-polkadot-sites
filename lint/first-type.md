# type: over the limit

1 blocking, 7 counted (limit 6), 1 notes. Phone: 14 sizes over all states (10 12 13 15 16 17 18 20 22 27 42 54 64 66), 2 families (League Gothic, Inter Tight), weights 400 500 600 700. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | min-size | home small: "PM" | 10 px | 12 | Raise it to 12 px or more, or delete the text. |
| count | crowded-scale | home | 12/13, 15/16, 16/17, 17/18, 64/66 | steps of 1.1 or more | Two sizes this close look like a mistake. Keep one; use weight or color for the difference. |
| count | too-many-sizes | home | 14: 10 12 13 15 16 17 18 20 22 27 42 54 64 66 | 5 | Merge neighbors until 3 to 5 sizes are left. |
| count | too-many-weights | home | 400 500 600 700 | 3 | Keep two or three weights. Use size or color for the other levels. |
| count | body-size | home p.small: "Guests book, and restaurants sign up, in the Polkadot app o…" | 13 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | home p: "Reserved runs on Paseo, Polkadot’s test network, and deposi…" | 13 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | missing-weight | home desktop span (+1 states): "8:10 PM" | Inter Tight 700 | a loaded file | This weight shows as the nearest loaded one. Import it, or use a loaded weight. |
| count | tabular | home desktop span.nb-n: "10" | 3 rows, proportional | tabular-nums | font-variant-numeric: tabular-nums on numbers that stack. |
| note | loud-face | home | League Gothic on 28 blocks in the first screen | 3 | Give the display face one job per screen. |

Skipped: stray-family and stray-size: no direction.json.

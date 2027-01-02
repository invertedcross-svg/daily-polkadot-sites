# type: over the limit

8 blocking, 15 counted (limit 6), 1 notes. Phone: 24 sizes over all states (10 11 12 13 15 16 17 18 20 21 22 24 26 27 28 30 34 40 42 45 54 61 64 66), 3 families (League Gothic, Inter Tight, Arial), weights 400 500 600 700. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | min-size | home small (+2 states): "PM" | 10 px | 12 | Raise it to 12 px or more, or delete the text. |
| block | min-size | demo-plan-detail span (+2 states): "8:10 PM" | 11.2 px | 12 | Raise it to 12 px or more, or delete the text. |
| block | straight-quotes | demo-booked desktop p (+1 states): "You're booked at Cevichería Marisol: Sat 19 Dec at 8:00 PM,…" | You're | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-booked desktop p (+1 states): "Write here anytime to change the time or the number of peop…" | you're | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-phone desktop span.bar-name (+5 states): "Camila's group" | Camila's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-plan desktop p.demo-words (+3 states): "Saturday, 8:10 PM, on Marisol's phone. Hannah is 15 minutes…" | Marisol's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | fake-italic | demo-plan desktop span.pi-note (+3 states): "“Mum's birthday”" | Inter Tight 400 italic | a loaded file | Import the italic file, or drop the italic. |
| count | crowded-scale | demo-book-sheet (+7 states) | 11/12, 12/13, 15/16, 16/17, 24/26, 26/27, 27/28, 28/30 | steps of 1.1 or more | Two sizes this close look like a mistake. Keep one; use weight or color for the difference. |
| count | too-many-sizes | demo-book-sheet (+7 states) | 14: 11 12 13 15 16 17 24 26 27 28 30 34 40 61 | 5 | Merge neighbors until 3 to 5 sizes are left. |
| count | too-many-weights | demo-book-sheet (+4 states) | 400 500 600 700 | 3 | Keep two or three weights. Use size or color for the other levels. |
| count | body-size | demo-book-sheet p.demo-words (+3 states): "Thursday, 11:04 PM. Daniel wants a table for four on Saturd…" | 13 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | demo-book-sheet p.hint (+3 states): "Only you and the restaurant can read your name, phone and n…" | 13 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | home p.small: "Guests book, and restaurants sign up, in the Polkadot app o…" | 13 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | home p: "Reserved runs on Paseo, Polkadot’s test network, and deposi…" | 13 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | tap-size | demo-plan-detail span.tag.olive (+1 states): "Seated" | 13 px | 14 | Set button and link text at 14 px or more. |
| count | tap-size | demo-plan-detail span.tag (+1 states): "2 messages" | 13 px | 14 | Set button and link text at 14 px or more. |
| count | tap-size | demo-plan-detail span.tag.amber (+1 states): "Late 15 · held 8:15 PM" | 13 px | 14 | Set button and link text at 14 px or more. |
| count | missing-weight | demo-book-sheet desktop strong (+9 states): "House rules." | Inter Tight 700 | a loaded file | This weight shows as the nearest loaded one. Import it, or use a loaded weight. |
| count | tabular | home desktop span.nb-n: "10" | 3 rows, proportional | tabular-nums | font-variant-numeric: tabular-nums on numbers that stack. |
| note | loud-face | demo-book-sheet (+6 states) | League Gothic on 29 blocks in the first screen | 3 | Give the display face one job per screen. |

4 more in lint/type.json: straight-quotes 5, body-size 7.

Skipped: stray-family and stray-size: no direction.json.

# type: over the limit

8 blocking, 7 counted (limit 6), 0 notes. Phone: 6 sizes over all states (13 15 16 21 31 44), 2 families (Gloock, Hanken Grotesk), weights 400 700. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | straight-quotes | home desktop p.lede (+1 states): "Your client locks the money before you start. You deliver. …" | it's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop p.hint (+1 states): "On Paseo, Polkadot's test network, paid in test CASH, the d…" | Polkadot's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop h2 (+1 states): "Silence isn't a no" | isn't | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | home desktop p (+1 states): "After you deliver, your client has a set number of days to …" | it's | curly | Use ’ for apostrophes and “ ” for quotes. |
| count | caps-body | home desktop figcaption: "Its room, replayed from the bot code" | 2 lines | under one line | Set it in sentence case. Caps are for less than one line. |
| count | caps-body | home p.eyebrow: "For freelancers and the people who hire them" | 2 lines | under one line | Set it in sentence case. Caps are for less than one line. |
| count | too-many-sizes | home | 6: 13 15 16 21 31 44 | 5 | Merge neighbors until 3 to 5 sizes are left. |
| count | timid-scale | home | 44 over 16.4 px, 2.7 times | 3 times | Take the largest size to 3 times body or more, and drop the middle sizes. |
| count | body-size | home p.hint: "On Paseo, Polkadot's test network, paid in test CASH, the d…" | 14.5 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | home p: "Sign Off runs on a contract on Paseo Asset Hub, with files …" | 14.5 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | kicker | home desktop p.eyebrow (+1 states): "For freelancers and the people who hire them" | 13.4 px caps above "Get paid for the work yo" | none | Delete the small caps line above the heading, or work it into the heading. |

4 more in lint/type.json: straight-quotes 8.

Skipped: stray-family and stray-size: no direction.json.

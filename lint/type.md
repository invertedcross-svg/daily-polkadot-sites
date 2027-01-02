# type: over the limit

35 blocking, 16 counted (limit 6), 1 notes. Phone: 11 sizes over all states (12 13 15 16 20 21 22 24 31 43 44), 2 families (Gloock, Hanken Grotesk), weights 400 500 700. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | straight-quotes | broken-link desktop p (+1 states): "Part of it is missing, so the job can't be opened. This oft…" | can't | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-changes desktop button.btn.small (+1 states): "Skip ahead: Ines's review time runs out" | Ines's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-changes desktop h2 (+13 states): "The job's room" | job's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-changes desktop p.muted (+5 states): "In the Polkadot app this room is in Ana's Chats. Here it's …" | Ana's | curly | Use ’ for apostrophes and “ ” for quotes. |
| count | crowded-scale | demo-changes (+7 states) | 12/13, 15/16, 20/21 | steps of 1.1 or more | Two sizes this close look like a mistake. Keep one; use weight or color for the difference. |
| count | too-many-sizes | demo-lock-sheet (+8 states) | 11: 10 12 13 15 16 20 21 24 27 31 43 | 5 | Merge neighbors until 3 to 5 sizes are left. |
| count | caps-body | home desktop figcaption: "Its room, replayed from the bot code" | 2 lines | under one line | Set it in sentence case. Caps are for less than one line. |
| count | caps-body | home p.eyebrow: "For freelancers and the people who hire them" | 2 lines | under one line | Set it in sentence case. Caps are for less than one line. |
| count | timid-scale | home | 44 over 16.4 px, 2.7 times | 3 times | Take the largest size to 3 times body or more, and drop the middle sizes. |
| count | tap-size | demo-changes a.btn.small (+6 states): "Start over" | 12.6 px | 14 | Set button and link text at 14 px or more. |
| count | tap-size | demo-changes button (+6 states): "Ana" | 12.6 px | 14 | Set button and link text at 14 px or more. |
| count | tap-size | demo-changes button.chip (+2 states): "Roastery logo" | 12.6 px | 14 | Set button and link text at 14 px or more. |
| count | tap-size | demo-changes button.btn.small (+5 states): "Skip ahead: Ines's review time runs out" | 12.6 px | 14 | Set button and link text at 14 px or more. |
| count | body-size | demo-changes p.unlock.locked (+2 states): "Full files are sealed with your key. They unlock when you c…" | 14.5 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | demo-changes p.msg-text (+6 states): "This room follows "Roastery logo" between you and Marco: $6…" | 14.5 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | demo-changes p.muted.small (+6 states): "Held by the Sign Off contract on Paseo Asset Hub. Nobody, i…" | 14.5 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | demo-lock-sheet li (+1 states): "The rest goes to Ana when you sign off, or after 5 days wit…" | 14.5 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | kicker | broken-link desktop p.eyebrow (+19 states): "Job link" | 13.4 px caps above "This job link is incompl" | none | Delete the small caps line above the heading, or work it into the heading. |
| note | loud-face | demo-changes (+3 states) | Gloock on 4 blocks in the first screen | 3 | Give the display face one job per screen. |

33 more in lint/type.json: straight-quotes 35, body-size 6.

Skipped: stray-family and stray-size: no direction.json.

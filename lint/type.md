# type: over the limit

18 blocking, 13 counted (limit 6), 1 notes. Phone: 9 sizes over all states (14 15 16 21 22 24 26 28 32), 3 families (Newsreader, IBM Plex Sans, Arial), weights 400 500 600. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | straight-quotes | broken-link desktop p (+1 states): "Part of the fund's address is missing, so it can't be opene…" | fund's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-ask-sheet desktop label (+1 states): "What it's for" | it's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-ask-sheet desktop p (+11 states): "Its proposal pays $60,000 for this fund's account (Treasury…" | fund's | curly | Use ’ for apostrophes and “ ” for quotes. |
| block | straight-quotes | demo-ask-sheet desktop li (+11 states): "Anyone doing the work asks for money from one line, with wh…" | it's | curly | Use ’ for apostrophes and “ ” for quotes. |
| count | crowded-scale | demo-sign-sheet (+7 states) | 14/15, 15/16, 21/22, 22/24, 24/26, 26/28 | steps of 1.1 or more | Two sizes this close look like a mistake. Keep one; use weight or color for the difference. |
| count | too-many-sizes | demo-sign-sheet (+5 states) | 11: 12 14 15 16 19 21 22 24 26 28 32 | 5 | Merge neighbors until 3 to 5 sizes are left. |
| count | timid-scale | home | 32 over 16.4 px, 2.0 times | 3 times | Take the largest size to 3 times body or more, and drop the middle sizes. |
| count | too-many-families | demo-ask-sheet desktop (+11 states) | newsreader, ibm, system | 2 | Keep two families. A superfamily counts as one. |
| count | measure | home desktop span: "The app checks who's who. If the person asking isn't verifi…" | about 24 characters a line | 28 at least | Cap the column at about 34em (45 to 75 characters a line), or widen a column under 28. |
| count | body-size | demo-asked p.need (+1 states): "2 of 3 curators sign. Closes in 30 days if unsigned. Curato…" | 14.1 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | home p.small: "On Paseo, Polkadot's test network, with test CASH. Contract…" | 14.1 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | demo-ask-sheet p.sheet-lede (+1 states): "Curators see your request in the Polkadot app and sign it t…" | 14.5 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | body-size | demo-ask-sheet p.rule (+5 states): "2 of 3 curators sign each payout. Nobody signs their own pa…" | 14.5 px | 16 | Set running text at 16 px or more, 17 to 19 for reading. |
| count | kicker | broken-link desktop p.eyebrow (+14 states): "Fund link" | 14.4 px caps above "This fund link is incomp" | none | Delete the small caps line above the heading, or work it into the heading. |
| count | heading-wrap | broken-link h1 (+8 states): "This fund link is incomplete" | no text-wrap | balance | text-wrap: balance on headings. |
| count | missing-weight | demo-ask-sheet desktop p.demo-words (+11 states): "Sample." | IBM Plex Sans 700 | a loaded file | This weight shows as the nearest loaded one. Import it, or use a loaded weight. |
| note | loud-face | demo-ask-sheet (+2 states) | Newsreader on 5 blocks in the first screen | 3 | Give the display face one job per screen. |

15 more in lint/type.json: straight-quotes 18, body-size 5.

Skipped: stray-family and stray-size: no direction.json.

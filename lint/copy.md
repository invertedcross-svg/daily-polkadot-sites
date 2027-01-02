# copy: over the limit

32 blocking, 0 counted (limit 0), 8 notes. First screen 67 words. Longest state 382 words (demo-bake). Interface 1749 words from source, chat 727, chain 395. Reading grade 3.9. Left out as data: 0 of 1938 words over 10 screens.

Most words per screen: demo-bake 382, 5.3 screens tall; demo-saturday 377, 5.2 screens tall; home 312, 3.7 screens tall; demo-sam-join 181, 2.9 screens tall; demo-wednesday 169, 2.6 screens tall; demo-punch 164, 2.7 screens tall.
Chat lines: lint/chat.md (98). Page lines no state shows: lint/unseen.md (138).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | long-blocks | demo-bake | 27 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | long-blocks | demo-saturday | 27 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | product-words | PRODUCT.md | 7823 words | 1200 | Keep decisions and rules. Delete reasoning, history and options not taken. |
| block | design-words | DESIGN.md | 2661 words | 500 | Point to direction.json and the token file. Keep only what they cannot say. |
| block | long-blocks | home | 11 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | state-words | demo-bake | 382 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | state-words | demo-saturday | 377 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | chat-words | src/worker/ | 727 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | first-screen-words | home | 67 words | 30 | Cut to the product's name, one line and one action. Let the working object do the explaining. |
| block | state-words | home | 312 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | page-height | demo-bake | 5.3 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | page-height | demo-saturday | 5.2 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | interface-words | index.html and src/ | 1749 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| block | sentence-words | demo-sam-join p.join-lede: "A blank card. Pick what you'd like each week; at each cutof…" | 28 words | 18 | Split it at the comma, or delete the half that explains. |
| block | block-sentences | demo-saturday p.run-words: "Out of the oven. Pickup 9 to 11 am. Tick each bag as it goe…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | readme-words | README.md | 517 words | 350 | Keep: what it is, one screenshot, how to run it, the license. |
| block | page-height | home | 3.7 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | sentence-words | home p.in: "In the Polkadot app each bakery you buy from gets a room in…" | 24 words | 18 | Split it at the comma, or delete the half that explains. |
| block | state-words | demo-sam-join | 181 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | heading-words | broken-link h1: "This bakery link is missing part of its number." | 9 words | 7 | Name the thing in the heading. Drop the clause after the name. |
| block | state-words | demo-wednesday | 169 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | label-words | home a.btn.primary: "Watch a week at Small Hours" | 6 words | under 5 | Verb and object: "Add a team". |
| block | state-words | demo-punch | 164 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | page-height | demo-sam-join | 2.9 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | sentence-words | broken-link p: "The number after #b= is cut short or has extra characters, …" | 20 words | 18 | Split it at the comma, or delete the half that explains. |
| block | sentence-words | demo-bake p.rows-note.on-char (+1 states): "Your own room in Chats, "Small Hours Bakery, bake list", sa…" | 20 words | 18 | Split it at the comma, or delete the half that explains. |
| block | page-height | demo-punch | 2.7 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | page-height | demo-thursday | 2.7 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | label-words | demo-bake a.btn.ghost (+2 states): "Skip ahead to Saturday morning" | 5 words | under 5 | Verb and object: "Add a team". |
| block | label-words | demo-sam-join a.btn.ghost (+1 states): "Skip ahead to Thursday 8 pm" | 5 words | under 5 | Verb and object: "Add a team". |
| note | chain-words | src/chain/ | 395 words | 300 | Fold errors that lead to the same next step into one string. |
| note | label-long | broken-link a.btn.primary: "Watch the sample week" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | broken-link a.text-link: "Go to the start" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-bake button.btn.primary: "Out of the oven" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-bake button.btn.quiet: "Cancel this week's bake" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-saturday a.btn.ghost: "Skip ahead to 11 am" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | home a.btn.on-char: "Set up my bakery" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

3 more in lint/copy.json: state-words 7, page-height 7, label-long 7.

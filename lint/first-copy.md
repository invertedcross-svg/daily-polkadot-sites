# copy: over the limit

11 blocking, 0 counted (limit 0), 3 notes. First screen 67 words. Longest state 312 words (home). Interface 1749 words from source, chat 727, chain 395. Reading grade 4.9. Left out as data: 0 of 312 words over 1 screens.

Most words per screen: home 312, 3.7 screens tall.
Chat lines: lint/chat.md (98). Page lines no state shows: lint/unseen.md (214).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | product-words | PRODUCT.md | 7823 words | 1200 | Keep decisions and rules. Delete reasoning, history and options not taken. |
| block | design-words | DESIGN.md | 2661 words | 500 | Point to direction.json and the token file. Keep only what they cannot say. |
| block | long-blocks | home | 11 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | chat-words | src/worker/ | 727 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | first-screen-words | home | 67 words | 30 | Cut to the product's name, one line and one action. Let the working object do the explaining. |
| block | state-words | home | 312 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | interface-words | index.html and src/ | 1749 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| block | readme-words | README.md | 517 words | 350 | Keep: what it is, one screenshot, how to run it, the license. |
| block | page-height | home | 3.7 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | sentence-words | home p.in: "In the Polkadot app each bakery you buy from gets a room in…" | 24 words | 18 | Split it at the comma, or delete the half that explains. |
| block | label-words | home a.btn.primary: "Watch a week at Small Hours" | 6 words | under 5 | Verb and object: "Add a team". |
| note | chain-words | src/chain/ | 395 words | 300 | Fold errors that lead to the same next step into one string. |
| note | label-long | home a.btn.on-char: "Set up my bakery" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | home a.text-link.on-char-link: "See Ines's bake list" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

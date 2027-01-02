# copy: over the limit

13 blocking, 0 counted (limit 0), 2 notes. First screen 48 words. Longest state 331 words (home). Interface 2123 words from source, chat 1496, chain 423. Reading grade 4.6. Left out as data: 0 of 331 words over 1 screens.

Most words per screen: home 331, 5.6 screens tall.
Chat lines: lint/chat.md (195). Page lines no state shows: lint/unseen.md (259).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | design-words | DESIGN.md | 5093 words | 500 | Point to direction.json and the token file. Keep only what they cannot say. |
| block | product-words | PRODUCT.md | 7448 words | 1200 | Keep decisions and rules. Delete reasoning, history and options not taken. |
| block | chat-words | src/worker/ | 1496 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | long-blocks | home | 12 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | state-words | home | 331 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | interface-words | index.html and src/ | 2123 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| block | readme-words | README.md | 818 words | 350 | Keep: what it is, one screenshot, how to run it, the license. |
| block | page-height | home | 5.6 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | first-screen-words | home | 48 words | 30 | Cut to the product's name, one line and one action. Let the working object do the explaining. |
| block | block-sentences | home p.promise-lines: "Online and phone bookings go in the same book, and each par…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | sentence-words | home p.lede: "A guest opens the restaurant’s link in the Polkadot app, ch…" | 22 words | 18 | Split it at the comma, or delete the half that explains. |
| block | heading-words | home h2.display-2: "Guests book a table without making an account." | 8 words | 7 | Name the thing in the heading. Drop the clause after the name. |
| block | label-words | home a.text-link.on-night: "See Saturday night at Marisol" | 5 words | under 5 | Verb and object: "Add a team". |
| note | chain-words | src/chain/ | 423 words | 300 | Fold errors that lead to the same next step into one string. |
| note | label-long | home a.btn.light: "See a sample restaurant" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

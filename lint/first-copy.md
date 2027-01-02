# copy: over the limit

13 blocking, 0 counted (limit 0), 2 notes. First screen 70 words. Longest state 445 words (home). Interface 2914 words from source, chat 463, chain 432. Reading grade 5. Left out as data: 0 of 445 words over 1 screens.

Most words per screen: home 445, 3.9 screens tall.
Chat lines: lint/chat.md (51). Page lines no state shows: lint/unseen.md (319).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | product-words | PRODUCT.md | 13459 words | 1200 | Keep decisions and rules. Delete reasoning, history and options not taken. |
| block | design-words | DESIGN.md | 2585 words | 500 | Point to direction.json and the token file. Keep only what they cannot say. |
| block | long-blocks | home | 17 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | interface-words | index.html and src/ | 2914 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| block | state-words | home | 445 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | readme-words | README.md | 986 words | 350 | Keep: what it is, one screenshot, how to run it, the license. |
| block | first-screen-words | home | 70 words | 30 | Cut to the product's name, one line and one action. Let the working object do the explaining. |
| block | page-height | home | 3.9 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | chat-words | src/worker/ | 463 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | block-sentences | home p.lede: "Your client locks the money before you start. You deliver. …" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | sentence-words | home li: "A room for every job in Chats. Each step arrives as a messa…" | 22 words | 18 | Split it at the comma, or delete the half that explains. |
| block | heading-words | home h3: "They sign off, or the clock runs out" | 8 words | 7 | Name the thing in the heading. Drop the clause after the name. |
| block | sentence-words | home p: "Collecting the rest publishes the file key, so the files op…" | 19 words | 18 | Split it at the comma, or delete the half that explains. |
| note | chain-words | src/chain/ | 432 words | 300 | Fold errors that lead to the same next step into one string. |
| note | label-long | home a.btn.quiet: "See a sample job" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

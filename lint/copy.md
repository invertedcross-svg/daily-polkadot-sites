# copy: over the limit

18 blocking, 0 counted (limit 0), 7 notes. First screen 25 words. Longest state 479 words (home). Interface 1954 words from source, chat 845, chain 415. Reading grade 3.4. Left out as data: 0 of 1463 words over 12 screens.

Most words per screen: home 479, 7.4 screens tall; demo-start 113, 1.6 screens tall; demo-marking 111, 1.5 screens tall; demo-marked 105, 2 screens tall; host-form 103, 1.3 screens tall; demo-live 102, 1.5 screens tall.
Chat lines: lint/chat.md (105). Page lines no state shows: lint/unseen.md (110).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | product-words | PRODUCT.md | 6592 words | 1200 | Keep decisions and rules. Delete reasoning, history and options not taken. |
| block | design-words | DESIGN.md | 2677 words | 500 | Point to direction.json and the token file. Keep only what they cannot say. |
| block | long-blocks | home | 14 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | state-words | home | 479 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | page-height | home | 7.4 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | chat-words | src/worker/ | 845 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | readme-words | README.md | 976 words | 350 | Keep: what it is, one screenshot, how to run it, the license. |
| block | interface-words | index.html and src/ | 1954 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| block | block-sentences | home p: "It can't stop someone Googling on a second phone, any more …" | 4 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | heading-words | home h2: "Every table has its score before you've read the next quest…" | 11 words | 7 | Name the thing in the heading. Drop the clause after the name. |
| block | block-sentences | home p: "Each team gets its own room for the night in the Polkadot a…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | sentence-words | home p: "It can't stop someone Googling on a second phone, any more …" | 25 words | 18 | Split it at the comma, or delete the half that explains. |
| block | heading-words | broken-link h1: "This quiz link is missing part of its number." | 9 words | 7 | Name the thing in the heading. Drop the clause after the name. |
| block | sentence-words | home p: "Send a round's marks and every phone shows its own ticks an…" | 23 words | 18 | Split it at the comma, or delete the half that explains. |
| block | long-blocks | host-form | 5 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | label-words | demo-start button.text-btn: "Add a team playing on paper" | 6 words | under 5 | Verb and object: "Add a team". |
| block | sentence-words | demo-sheet p.aside: "Answers stay on this phone until you hand in. Handing in se…" | 20 words | 18 | Split it at the comma, or delete the half that explains. |
| block | sentence-words | home p: "Captains pay the entry from the Polkadot app at the door. T…" | 20 words | 18 | Split it at the comma, or delete the half that explains. |
| note | chain-words | src/chain/ | 415 words | 300 | Fold errors that lead to the same next step into one string. |
| note | label-long | broken-link a.text-link: "Go to the start" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | broken-link a.btn.primary: "See the sample night" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | home a.btn.primary: "Host a quiz night" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | home a.btn.ghost: "Try the sample night" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | home a.btn.ghost: "See a team's phone" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | boilerplate | demo-final, demo-join, home: "Photographs by cottonbro studio, on Pexels." | 3 screens | under 3 | Say it once, on the screen where it matters. |

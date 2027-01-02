# copy: over the limit

18 blocking, 0 counted (limit 0), 3 notes. First screen 123 words. Longest state 287 words (home). Interface 1559 words from source, chat 372, chain 420. Reading grade 5.2. Left out as data: 0 of 287 words over 1 screens.

Most words per screen: home 287, 2.6 screens tall.
Chat lines: lint/chat.md (47). Page lines no state shows: lint/unseen.md (159).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | product-words | PRODUCT.md | 5541 words | 1200 | Keep decisions and rules. Delete reasoning, history and options not taken. |
| block | design-words | DESIGN.md | 2148 words | 500 | Point to direction.json and the token file. Keep only what they cannot say. |
| block | first-screen-words | home | 123 words | 30 | Cut to the product's name, one line and one action. Let the working object do the explaining. |
| block | long-blocks | home | 11 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | readme-words | README.md | 882 words | 350 | Keep: what it is, one screenshot, how to run it, the license. |
| block | state-words | home | 287 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | interface-words | index.html and src/ | 1559 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| block | block-sentences | home span: "The lines are fixed first. A curator starts a fund with its…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | home span: "Someone asks. Anyone doing the work asks for money from one…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | home span: "Curators sign. Each curator gets the request in the Polkado…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | home span: "The app checks who's who. If the person asking isn't verifi…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | sentence-words | home p.lede: "Voters approve the budget lines. People doing the work ask …" | 26 words | 18 | Split it at the comma, or delete the half that explains. |
| block | sentence-words | home span: "The lines are fixed first. A curator starts a fund with its…" | 24 words | 18 | Split it at the comma, or delete the half that explains. |
| block | chat-words | src/worker/ | 372 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | sentence-words | home span: "Everyone can read it. The page reads the fund and the refer…" | 22 words | 18 | Split it at the comma, or delete the half that explains. |
| block | sentence-words | home li: "Nobody signs their own payout, not even from a second accou…" | 19 words | 18 | Split it at the comma, or delete the half that explains. |
| block | sentence-words | home span: "The app checks who's who. If the person asking isn't verifi…" | 19 words | 18 | Split it at the comma, or delete the half that explains. |
| block | page-height | home | 2.6 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| note | chain-words | src/chain/ | 420 words | 300 | Fold errors that lead to the same next step into one string. |
| note | label-long | home a.btn.primary: "Open the Paseo fund" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | home a.btn.ghost: "See a sample fund" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

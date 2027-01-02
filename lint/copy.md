# copy: over the limit

35 blocking, 0 counted (limit 0), 6 notes. First screen 123 words. Longest state 398 words (demo-settled). Interface 1559 words from source, chat 372, chain 420. Reading grade 4.9. Left out as data: 0 of 1788 words over 8 screens.

Most words per screen: demo-settled 398, 4.2 screens tall; demo-asked 342, 3.3 screens tall; demo-start 289, 3 screens tall; demo-paid 287, 3 screens tall; home 287, 2.6 screens tall; demo-ask-sheet (dialog) 75.
Chat lines: lint/chat.md (47). Page lines no state shows: lint/unseen.md (99).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | product-words | PRODUCT.md | 5541 words | 1200 | Keep decisions and rules. Delete reasoning, history and options not taken. |
| block | design-words | DESIGN.md | 2148 words | 500 | Point to direction.json and the token file. Keep only what they cannot say. |
| block | first-screen-words | home | 123 words | 30 | Cut to the product's name, one line and one action. Let the working object do the explaining. |
| block | long-blocks | demo-settled | 15 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | long-blocks | demo-asked | 13 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | state-words | demo-settled | 398 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | long-blocks | demo-paid | 11 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | long-blocks | demo-start | 11 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | long-blocks | home | 11 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | readme-words | README.md | 882 words | 350 | Keep: what it is, one screenshot, how to run it, the license. |
| block | state-words | demo-asked | 342 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | state-words | demo-start | 289 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | state-words | demo-paid | 287 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | state-words | home | 287 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | block-sentences | demo-asked p.demo-words: "Sample. Kemi asked. Ana, a curator, is about to sign. Nothi…" | 4 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | demo-asked p.rule (+3 states): "2 of 3 curators sign each payout. Nobody signs their own pa…" | 4 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | demo-paid p.demo-words (+1 states): "Sample. Paid. This is what any voter sees. Nothing here tou…" | 4 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | interface-words | index.html and src/ | 1559 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| block | page-height | demo-settled | 4.2 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | block-sentences | demo-asked p.need: "2 of 3 curators sign. Closes in 30 days if unsigned. Curato…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | demo-start p.demo-words: "Sample. Kemi is about to ask for $400 for two workshops. No…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | home span: "The lines are fixed first. A curator starts a fund with its…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | sentence-words | home p.lede: "Voters approve the budget lines. People doing the work ask …" | 26 words | 18 | Split it at the comma, or delete the half that explains. |
| block | sentence-words | home span: "The lines are fixed first. A curator starts a fund with its…" | 24 words | 18 | Split it at the comma, or delete the half that explains. |
| block | page-height | demo-asked | 3.3 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | chat-words | src/worker/ | 372 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | sentence-words | home span: "Everyone can read it. The page reads the fund and the refer…" | 22 words | 18 | Split it at the comma, or delete the half that explains. |
| block | page-height | demo-paid | 3.0 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | page-height | demo-start | 3.0 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | sentence-words | home li: "Nobody signs their own payout, not even from a second accou…" | 19 words | 18 | Split it at the comma, or delete the half that explains. |
| block | sentence-words | home span: "The app checks who's who. If the person asking isn't verifi…" | 19 words | 18 | Split it at the comma, or delete the half that explains. |
| block | page-height | home | 2.6 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| note | chain-words | src/chain/ | 420 words | 300 | Fold errors that lead to the same next step into one string. |
| note | label-long | broken-link a.btn.primary (+1 states): "Open the Paseo fund" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | broken-link a.btn.quiet: "See the sample fund" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-asked button.btn.ghost: "Ask to be paid" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-paid button.btn.primary (+2 states): "Ask to be paid" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | home a.btn.ghost: "See a sample fund" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

3 more in lint/copy.json: block-sentences 9.

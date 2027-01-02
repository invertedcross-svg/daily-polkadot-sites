# copy: over the limit

58 blocking, 0 counted (limit 0), 11 notes. First screen 70 words. Longest state 445 words (home). Interface 2914 words from source, chat 463, chain 432. Reading grade 4. Left out as data: 0 of 2850 words over 10 screens.

Most words per screen: home 445, 3.9 screens tall; demo-changes 366, 4.2 screens tall; demo-delivered 356, 4.1 screens tall; demo-silence 353, 3.8 screens tall; demo-locked 324, 3.4 screens tall; demo-start 321, 3.1 screens tall.
Chat lines: lint/chat.md (51). Page lines no state shows: lint/unseen.md (192).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | product-words | PRODUCT.md | 13459 words | 1200 | Keep decisions and rules. Delete reasoning, history and options not taken. |
| block | design-words | DESIGN.md | 2585 words | 500 | Point to direction.json and the token file. Keep only what they cannot say. |
| block | long-blocks | home | 17 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | long-blocks | demo-silence | 13 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | interface-words | index.html and src/ | 2914 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| block | state-words | home | 445 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | long-blocks | demo-delivered | 12 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | long-blocks | demo-locked | 12 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | long-blocks | demo-start | 12 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | readme-words | README.md | 986 words | 350 | Keep: what it is, one screenshot, how to run it, the license. |
| block | long-blocks | demo-changes | 11 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | state-words | demo-changes | 366 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | state-words | demo-delivered | 356 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | state-words | demo-silence | 353 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | first-screen-words | home | 70 words | 30 | Cut to the product's name, one line and one action. Let the working object do the explaining. |
| block | state-words | demo-locked | 324 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | state-words | demo-start | 321 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | block-sentences | demo-delivered p.msg-text: "Ana delivered. Your move. Review until Wed 16 Dec, 09:00 (1…" | 4 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | demo-lock-sheet (dialog) p.sheet-lede: "Sends $600 into the Sign Off contract on Paseo, held by its…" | 4 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | demo-locked p.msg-text: "Marco locked $600. Over to you. Deliver by Fri 11 Dec, 18:0…" | 4 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | label-words | demo-locked button.btn.small: "Skip ahead: Ana delivers the menu board to Ines" | 9 words | under 5 | Verb and object: "Add a team". |
| block | page-height | demo-changes | 4.2 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | page-height | demo-delivered | 4.1 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | page-height | home | 3.9 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | chat-words | src/worker/ | 463 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | page-height | demo-silence | 3.8 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | page-height | demo-paid | 3.8 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | block-sentences | demo-changes p.unlock.locked: "Full files are sealed with your key. They unlock when you c…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | demo-changes p.msg-text (+1 states): "This room follows "Roastery logo" between you and Marco: $6…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | demo-changes p.msg-text: "Marco asked for changes (1 of 2). Deliver round 1 of change…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | label-words | demo-changes button.btn.small: "Skip ahead: Ines's review time runs out" | 7 words | under 5 | Verb and object: "Add a team". |
| block | label-words | demo-silence button.btn.small: "Skip ahead: Ana collects $125 from Ines's job" | 7 words | under 5 | Verb and object: "Add a team". |
| block | sentence-words | demo-start p.msg-text: "Ana wrote this job for you. Lock $600 to start. $300 of it …" | 25 words | 18 | Split it at the comma, or delete the half that explains. |
| block | page-height | demo-locked | 3.4 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | sentence-words | home li: "A room for every job in Chats. Each step arrives as a messa…" | 22 words | 18 | Split it at the comma, or delete the half that explains. |
| block | label-words | demo-changes button.msg-btn: "Deliver the changes on the page" | 6 words | under 5 | Verb and object: "Add a team". |
| block | label-words | demo-delivered button.btn.small: "Skip ahead: Marco asks for changes" | 6 words | under 5 | Verb and object: "Add a team". |
| block | heading-words | home h3: "They sign off, or the clock runs out" | 8 words | 7 | Name the thing in the heading. Drop the clause after the name. |
| block | sentence-words | demo-delivered p.unlock.locked: "Full files are sealed with Ana's key. They unlock when Ana …" | 20 words | 18 | Split it at the comma, or delete the half that explains. |
| block | sentence-words | home p: "Collecting the rest publishes the file key, so the files op…" | 19 words | 18 | Split it at the comma, or delete the half that explains. |
| block | label-words | demo-changes button.btn.quiet (+1 states): "Remind me the day before" | 5 words | under 5 | Verb and object: "Add a team". |
| note | chain-words | src/chain/ | 432 words | 300 | Fold errors that lead to the same next step into one string. |
| note | label-long | broken-link a.btn.primary: "Go to the start" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | broken-link a.btn.quiet (+1 states): "See a sample job" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-changes button.btn.quiet (+2 states): "Give the job back" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-changes button.msg-btn (+2 states): "Give the job back" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-delivered button.btn.primary: "Sign off and pay $300" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-delivered button.btn.quiet: "Ask for changes (1 of 2)" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

21 more in lint/copy.json: long-blocks 8, state-words 8, block-sentences 16, label-words 7, page-height 8, label-long 10.

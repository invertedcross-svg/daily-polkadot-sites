# copy: over the limit

34 blocking, 0 counted (limit 0), 5 notes. First screen 48 words. Longest state 331 words (home). Interface 2123 words from source, chat 1496, chain 423. Reading grade 5. Left out as data: 0 of 1122 words over 9 screens.

Most words per screen: home 331, 5.6 screens tall; demo-plan 181, 2.9 screens tall; demo-guest 161, 2.3 screens tall; join-form 146, 3.2 screens tall; demo-phone 124, 2.6 screens tall; demo-booked 85, 1.3 screens tall.
Chat lines: lint/chat.md (195). Page lines no state shows: lint/unseen.md (191).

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
| block | block-sentences | demo-guest p.demo-words: "Thursday, 11:04 PM. Daniel wants a table for four on Saturd…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | demo-phone p.demo-words: "Saturday, 4:00 PM. Two people phoned. Marisol adds them, an…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | home p.promise-lines: "Online and phone bookings go in the same book, and each par…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | block-sentences | join-form p.lede: "Four short parts. You get a booking link to share, one book…" | 3 sentences | 2 | Keep the sentence that changes what the person does. Delete the others. |
| block | sentence-words | demo-guest p.house: "Tables are kept 2 hours, free to cancel until 3 hours befor…" | 24 words | 18 | Split it at the comma, or delete the half that explains. |
| block | state-words | demo-plan | 181 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | page-height | join-form | 3.2 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | long-blocks | demo-booked | 5 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | long-blocks | demo-guest | 5 blocks | 4 | Cut blocks to one line, or delete them. Start with the ones under a heading or a button. |
| block | sentence-words | home p.lede: "A guest opens the restaurant’s link in the Polkadot app, ch…" | 22 words | 18 | Split it at the comma, or delete the half that explains. |
| block | sentence-words | join-form p.lede: "Four short parts. You get a booking link to share, one book…" | 22 words | 18 | Split it at the comma, or delete the half that explains. |
| block | page-height | demo-plan | 2.9 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | sentence-words | demo-booked p: "Write here anytime to change the time or the number of peop…" | 21 words | 18 | Split it at the comma, or delete the half that explains. |
| block | state-words | demo-guest | 161 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | heading-words | broken-link h1: "This link is missing part of its number." | 8 words | 7 | Name the thing in the heading. Drop the clause after the name. |
| block | heading-words | home h2.display-2: "Guests book a table without making an account." | 8 words | 7 | Name the thing in the heading. Drop the clause after the name. |
| block | state-words | join-form | 146 words | 140 | Delete helper lines, captions and notes first. Then move the rest behind the control it explains. |
| block | page-height | demo-phone | 2.6 screens | 2.5 | Remove sections until the screen holds one job. Put a separate job on its own screen. |
| block | label-words | demo-guest span.btn-label: "Book Sat 19 Dec, 8:00 PM for 4" | 5 words | under 5 | Verb and object: "Add a team". |
| block | label-words | demo-plan span.pi-sub: "2 people · table 1 · added by you" | 5 words | under 5 | Verb and object: "Add a team". |
| block | label-words | demo-plan span.pi-sub: "4 people · table 7 · added by you" | 5 words | under 5 | Verb and object: "Add a team". |
| block | label-words | demo-plan span.pi-sub: "6 people · table 11 · added by you" | 5 words | under 5 | Verb and object: "Add a team". |
| block | label-words | demo-plan span.pi-sub: "4 people · table 8 · added by you" | 5 words | under 5 | Verb and object: "Add a team". |
| block | label-words | demo-plan span.pi-sub: "2 people · table 3 · added by you" | 5 words | under 5 | Verb and object: "Add a team". |
| note | chain-words | src/chain/ | 423 words | 300 | Fold errors that lead to the same next step into one string. |
| note | label-long | broken-link a.btn.primary: "Open the test restaurant" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | broken-link a.text-link.on-night: "See the sample restaurant" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | demo-plan span.pi-note: "“Work dinner, one vegetarian”" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | home a.btn.light: "See a sample restaurant" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

1 more in lint/copy.json: label-words 7.

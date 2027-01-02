# copy: over the limit

2 blocking, 0 counted (limit 0), 1 notes. First screen 30 words. Longest state 42 words (start-decider). Interface 926 words from source, chat 313, chain 17. Reading grade 1.6. Left out as data: 305 of 809 words over 22 screens.

Most words per screen: start-decider 42 (+14 data), 1.1 screens tall; invite 34 (+9 data), 1 screens tall; start-word 28 (+25 data), 1.2 screens tall; join 27 (+13 data), 1 screens tall; link-short (dialog) 27 (+23 data); start-empty 26 (+14 data), 1 screens tall.
Chat lines: lint/chat.md (85). Page lines no state shows: lint/unseen.md (110).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | chat-words | src/worker/ | 313 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | interface-words | index.html and src/ | 926 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| note | label-long | home span: "Lend the trailer again" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

Skipped: design-words: no DESIGN.md.

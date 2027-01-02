# copy: over the limit

2 blocking, 0 counted (limit 0), 0 notes. First screen 30 words. Longest state 24 words (start). Interface 926 words from source, chat 313, chain 17. Left out as data: 16 of 40 words over 1 screens.

Most words per screen: start 24 (+16 data), 1 screens tall.
Chat lines: lint/chat.md (85). Page lines no state shows: lint/unseen.md (209).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | chat-words | src/worker/ | 313 words | 300 | One line per message. Drop greetings, recaps and offers of help. |
| block | interface-words | index.html and src/ | 926 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |

Skipped: design-words: no DESIGN.md.

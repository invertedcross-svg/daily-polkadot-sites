# copy: over the limit

1 blocking, 0 counted (limit 0), 0 notes. First screen 28 words. Longest state 26 words (start). Interface 906 words from source, chat 299, chain 23. Left out as data: 14 of 40 words over 1 screens.

Most words per screen: start 26 (+14 data), 1 screens tall.
Chat lines: lint/chat.md (67). Page lines no state shows: lint/unseen.md (215).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | interface-words | index.html and src/ | 906 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |

Skipped: design-words: no DESIGN.md.

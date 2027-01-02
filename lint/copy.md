# copy: over the limit

1 blocking, 0 counted (limit 0), 6 notes. First screen 28 words. Longest state 51 words (start-who). Interface 906 words from source, chat 299, chain 23. Reading grade 1.1. Left out as data: 339 of 1079 words over 32 screens.

Most words per screen: start-who 51 (+12 data), 1.2 screens tall; start-where 34 (+15 data), 1.1 screens tall; start-empty 32 (+7 data), 1 screens tall; stranger (dialog) 32 (+26 data); start-keys 30 (+12 data), 1 screens tall; in 29 (+6 data), 1 screens tall.
Chat lines: lint/chat.md (67). Page lines no state shows: lint/unseen.md (117).

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | interface-words | index.html and src/ | 906 words | 900 | Delete whole strings, not words: start with the longest list in copy.json. |
| note | label-long | codes button.quiet: "Add more beta keys" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | in span: "Remind me on Saturday" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | start-empty span: "Say what it is" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | start-keys button.live.part: "sent as a code," | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | start-where button.quiet: "Send a code instead" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |
| note | label-long | start-who button.chip: "one per person met" | 4 words | under 4 | Four words pass only when they name a thing. Otherwise cut one. |

Skipped: design-words: no DESIGN.md.

# Tells: 2026-12-17-open-books

**Blocked.** First viewport 6 (block at 3), worst screen 7 (block at 5), source 2 (block at 5), 13 distinct tells. Tells with one cause count once.

- blocking tells: T09 Small label directly above a heading; S01 Cream ground with serif display or terracotta accent
- 6 causes in the first phone viewport (limit 2)
- 7 causes on home phone light (limit 4)
- Skipped: motion rules M01, M09 and M11 to M13 (no motion dumps)

Fix the ground and layout findings first: they clear several rows at once. Look an id up in design/tells.md.

| id | level | what | where | measured | do this instead |
|---|---|---|---|---|---|
| T09 | block | Small label directly above a heading | home phone dark (+3): p.eyebrow "For programs paid by Polkadot OpenGov / Public money, on an open budge" | 14.1px line above a 31.8px heading | Delete the label. If it holds a fact the heading lacks, put the fact in the heading. |
| S01 | block | Cream ground with serif display or terracotta accent | home phone light (+1): page ground | ground #f9f6ee, headline Newsreader | Take the ground from the subject's own materials: a full color, or plain white. Then choose the display face again for the new ground. |
| T03 | count | Default display serif | home phone dark (+3): h1 "Public money, on an open budget sheet" | headline in Newsreader | Use the type class the direction dealt. If it is serif, pick one drawn for text sizes and not on this list. |
| T04 | count | Serif headline over sans body | home phone dark (+3): h1 "Public money, on an open budget sheet" | Newsreader over IBM Plex Sans | Use one family at two very different sizes, or two sans faces of clearly different width. |
| T10 | count | Tiny tracked uppercase labels | home phone dark (+3): p.eyebrow "For programs paid by Polkadot OpenGov" | 1 label, 14.1px, tracking 0.08em | Sentence case, same face, no tracking, one step smaller than body. |
| L08 | count | "How it works" section | home phone dark (+3): h2 "How it works" | explainer section | Delete the section and make the first control obvious. |
| S02 | count | Cream, green and serif | home phone light (+1): page ground | ground #f9f6ee, button #104e3a, headline Newsreader | Move the ground off cream. Keep the green only if it belongs to the subject. |
| S36 | count | First screen is a cover with nothing to operate | home phone dark (+1): first viewport "Open the Paseo fund / See a sample fund" | 2 links or buttons, no field or tool | Put the product's main control on the first screen, already holding a sample to change. |
| K13 | count | Filled and outlined button pair in the hero | home phone dark (+1): a.btn.primary "Open the Paseo fund / See a sample fund" | one filled and one outlined button together | Keep one action. Load the sample into the tool so no second button is needed. |
| K02 | count | Hairline border plus soft shadow on the same card | home phone dark (+1): figure.hero-shot | 1 box with a 1px border and a wide shadow | Keep the border or the shadow, never both. |
| M03 | count | Hover lift | source: src/style.css .btn:hover "transform: translateY(-1px); box-shadow: var(--shadow-1);" | moves on hover, outside @media (hover: hover) | Replace it with an :active pressed state. |
| W18 | count | Vague or cute error | source: src/app.ts:136 "Something went wrong" | names no cause | Say what failed and the fix, in one line. |
| S16 | note | Emerald accent | home phone dark (+1): a.btn.primary | button fill #5fc199 | Take the accent from the subject and compare it with the last builds. |

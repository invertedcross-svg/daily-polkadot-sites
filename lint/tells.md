# Tells: 2026-12-17-open-books

**Blocked.** First viewport 6 (block at 3), worst screen 8 (block at 5), source 2 (block at 5), 22 distinct tells. Tells with one cause count once.

- blocking tells: T09 Small label directly above a heading; S01 Cream ground with serif display or terracotta accent
- 6 causes in the first phone viewport (limit 2)
- 8 causes on demo-settled desktop light (limit 4)
- Skipped: motion rules M01, M09 and M11 to M13 (no motion dumps)

Fix the ground and layout findings first: they clear several rows at once. Look an id up in design/tells.md.

| id | level | what | where | measured | do this instead |
|---|---|---|---|---|---|
| T09 | block | Small label directly above a heading | home phone dark (+31): p.eyebrow "For programs paid by Polkadot OpenGov / Public money, on an open budge" | 14.1px line above a 31.8px heading | Delete the label. If it holds a fact the heading lacks, put the fact in the heading. |
| S01 | block | Cream ground with serif display or terracotta accent | home phone light (+15): page ground | ground #f9f6ee, headline Newsreader | Take the ground from the subject's own materials: a full color, or plain white. Then choose the display face again for the new ground. |
| T03 | count | Default display serif | home phone dark (+31): h1 "Public money, on an open budget sheet" | headline in Newsreader | Use the type class the direction dealt. If it is serif, pick one drawn for text sizes and not on this list. |
| T04 | count | Serif headline over sans body | home phone dark (+31): h1 "Public money, on an open budget sheet" | Newsreader over IBM Plex Sans | Use one family at two very different sizes, or two sans faces of clearly different width. |
| T10 | count | Tiny tracked uppercase labels | home phone dark (+31): p.eyebrow "For programs paid by Polkadot OpenGov" | 1 label, 14.1px, tracking 0.08em | Sentence case, same face, no tracking, one step smaller than body. |
| L08 | count | "How it works" section | home phone dark (+27): h2 "How it works" | explainer section | Delete the section and make the first control obvious. |
| K03 | count | Colored stripe on one side of a card | demo-ask-sheet phone dark (+23): section.vote.ok "Referendum #2318: approved" | border-left: 4px solid var(--ink-3) | Use a background tint, or a word that says what the note is. |
| S02 | count | Cream, green and serif | home phone light (+13): page ground | ground #f9f6ee, button #104e3a, headline Newsreader | Move the ground off cream. Keep the green only if it belongs to the subject. |
| S28 | count | Paper ground with one saturated accent | demo-ask-sheet phone light (+11): page ground | ground #f9f6ee, one accent hue at 60 degrees | Use a ground that is a color in its own right or plain white, and give two hues separate jobs. |
| W21 | count | First line restates the heading | broken-link phone dark (+3): p "This fund link is incomplete / Part of the fund's address is missing," | repeats fund, link | Delete the line. Keep one only if it holds a new fact. |
| S15 | count | Meta strings joined with middle dots or dashes | demo-settled phone dark (+3): p.req-who "Kemi asked from Workshops · 12 hours ago" | 5 strings joined with middle dots | Put one fact on each line, or write one sentence. |
| W34 | count | Button of five or more words | demo-sign-sheet phone dark (+3): button.btn.primary "Sign and pay Kemi $400" | 5 words | Cut the label to a verb and an object. |
| K09 | count | Chip soup | demo-settled desktop dark (+1): p.req-state.paid "Paid" | 6 chips within one screen height | Write the state as plain text in the row and mark only the one that needs action. |
| S36 | count | First screen is a cover with nothing to operate | home phone dark (+1): first viewport "Open the Paseo fund / See a sample fund" | 2 links or buttons, no field or tool | Put the product's main control on the first screen, already holding a sample to change. |
| K13 | count | Filled and outlined button pair in the hero | home phone dark (+1): a.btn.primary "Open the Paseo fund / See a sample fund" | one filled and one outlined button together | Keep one action. Load the sample into the tool so no second button is needed. |
| K02 | count | Hairline border plus soft shadow on the same card | home phone dark (+1): figure.hero-shot | 1 box with a 1px border and a wide shadow | Keep the border or the shadow, never both. |
| L07 | count | Row of stat numbers | demo-ask-sheet desktop dark (+11): dd.num "$54,900" | three or more numbers with small labels in a row | Put the number in the sentence it proves. |
| L11 | count | Cards inside cards | demo-ask-sheet phone dark (+1): p.signers "The Polkadot app has verified you, so 2 of 3 curators sign." | card inside another card | Keep one level of box and use dividers inside it. |
| L09 | count | Everything boxed | demo-settled phone dark (+1): li.req.paid | 4 boxes within one screen height | Group by space and alignment, with one rule where the content changes. |
| M03 | count | Hover lift | source: src/style.css .btn:hover "transform: translateY(-1px); box-shadow: var(--shadow-1);" | moves on hover, outside @media (hover: hover) | Replace it with an :active pressed state. |
| W18 | count | Vague or cute error | source: src/app.ts:136 "Something went wrong" | names no cause | Say what failed and the fix, in one line. |
| S16 | note | Emerald accent | home phone dark (+13): a.btn.primary | button fill #5fc199 | Take the accent from the subject and compare it with the last builds. |

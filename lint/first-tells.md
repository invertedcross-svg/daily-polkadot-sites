# Tells: 2026-12-16-sign-off

**Blocked.** First viewport 5 (block at 3), worst screen 6 (block at 5), source 3 (block at 5), 10 distinct tells. Tells with one cause count once.

- blocking tell: T09 Small label directly above a heading
- 5 causes in the first phone viewport (limit 2)
- 6 causes on home phone dark (limit 4)
- Skipped: motion rules M01, M09 and M11 to M13 (no motion dumps)

Fix the ground and layout findings first: they clear several rows at once. Look an id up in design/tells.md.

| id | level | what | where | measured | do this instead |
|---|---|---|---|---|---|
| T09 | block | Small label directly above a heading | home phone dark (+3): p.eyebrow "For freelancers and the people who hire them / Get paid for the work y" | 12.6px line above a 43.7px heading | Delete the label. If it holds a fact the heading lacks, put the fact in the heading. |
| T04 | count | Serif headline over sans body | home phone dark (+3): h1 "Get paid for the work you deliver." | Gloock over Hanken Grotesk | Use one family at two very different sizes, or two sans faces of clearly different width. |
| T10 | count | Tiny tracked uppercase labels | home phone dark (+3): p.eyebrow "For freelancers and the people who hire them" | 2 labels, 12.6px, tracking 0.12em | Sentence case, same face, no tracking, one step smaller than body. |
| W08 | count | Heading written as a sentence with a full stop | home phone dark (+3): h1 "Get paid for the work you deliver." | heading ends in a period | Use a noun phrase or the control's own label, with no period. |
| W21 | count | First line restates the heading | home phone dark (+3): p.lede "Get paid for the work you deliver. / Your client locks the money befor" | repeats paid, deliver | Delete the line. Keep one only if it holds a new fact. |
| S36 | count | First screen is a cover with nothing to operate | home phone dark (+1): first viewport "Start a job / See a sample job" | 2 links or buttons, no field or tool | Put the product's main control on the first screen, already holding a sample to change. |
| L08 | count | "How it works" section | home phone dark (+3): h2 "How it works" | explainer section | Delete the section and make the first control obvious. |
| M03 | count | Hover lift | source: src/style.css .btn:hover "transform: translateY(-1px); box-shadow: var(--shadow-1);" | moves on hover, outside @media (hover: hover) | Replace it with an :active pressed state. |
| M05 | count | Overshoot easing | source: src/tokens.css :root "color-scheme: light; --paper: oklch(97.6% 0.005 250); --paper-2:" | cubic-bezier passes its end value | Use an ease-out with no overshoot. |
| W18 | count | Vague or cute error | source: src/app.ts:117 "Something went wrong" | names no cause | Say what failed and the fix, in one line. |

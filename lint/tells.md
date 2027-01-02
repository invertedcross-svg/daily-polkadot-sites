# Tells: 2026-12-16-sign-off

**Blocked.** First viewport 5 (block at 3), worst screen 7 (block at 5), source 3 (block at 5), 17 distinct tells. Tells with one cause count once.

- blocking tells: T09 Small label directly above a heading; W01 Two-beat headline
- 5 causes in the first phone viewport (limit 2)
- 7 causes on demo-delivered desktop dark (limit 4)
- Skipped: motion rules M01, M09 and M11 to M13 (no motion dumps)

Fix the ground and layout findings first: they clear several rows at once. Look an id up in design/tells.md.

| id | level | what | where | measured | do this instead |
|---|---|---|---|---|---|
| T09 | block | Small label directly above a heading | home phone dark (+39): p.eyebrow "For freelancers and the people who hire them / Get paid for the work y" | 12.6px line above a 43.7px heading | Delete the label. If it holds a fact the heading lacks, put the fact in the heading. |
| W01 | block | Two-beat headline | demo-delivered phone dark (+11): h2.status-line "Ana delivered. Your move." | two short sentences in one heading | Write one name or one claim of 3 to 6 words. |
| T04 | count | Serif headline over sans body | home phone dark (+39): h1 "Get paid for the work you deliver." | Gloock over Hanken Grotesk | Use one family at two very different sizes, or two sans faces of clearly different width. |
| T10 | count | Tiny tracked uppercase labels | home phone dark (+39): p.eyebrow "For freelancers and the people who hire them" | 2 labels, 12.6px, tracking 0.12em | Sentence case, same face, no tracking, one step smaller than body. |
| K03 | count | Colored stripe on one side of a card | demo-changes phone dark (+27): div.status "Deliver by Tue 15 Dec, 15:00." | 3px #e9b452 on one side | Use a background tint, or a word that says what the note is. |
| S15 | count | Meta strings joined with middle dots or dashes | demo-changes phone dark (+27): p.clock-label "Deliver round 1 of changes by Tue 15 Dec, 15:00 · 09:00 in Toronto" | 6 strings joined with middle dots | Put one fact on each line, or write one sentence. |
| W34 | count | Button of five or more words | demo-changes phone dark (+23): button.btn.small "Skip ahead: Ines's review time runs out" | 7 words | Cut the label to a verb and an object. |
| W35 | count | Section heading that fits any site | demo-delivered phone dark (+15): h2 "What you get" | heading fits any site | Name what the section holds, or remove the heading. |
| W21 | count | First line restates the heading | home phone dark (+7): p.lede "Get paid for the work you deliver. / Your client locks the money befor" | repeats paid, deliver | Delete the line. Keep one only if it holds a new fact. |
| W08 | count | Heading written as a sentence with a full stop | home phone dark (+7): h1 "Get paid for the work you deliver." | heading ends in a period | Use a noun phrase or the control's own label, with no period. |
| S36 | count | First screen is a cover with nothing to operate | home phone dark (+1): first viewport "Start a job / See a sample job" | 2 links or buttons, no field or tool | Put the product's main control on the first screen, already holding a sample to change. |
| L11 | count | Cards inside cards | demo-paid phone dark (+7): div.unlock.open "Unlocked. Download them by Sat 26 Dec, 10:00." | card inside another card | Keep one level of box and use dividers inside it. |
| L08 | count | "How it works" section | home phone dark (+3): h2 "How it works" | explainer section | Delete the section and make the first control obvious. |
| W24 | count | Aside in brackets in a label or heading | write-a-job phone dark (+3): span.hint "(checked with the People chain)" | three or more words in brackets | Drop the aside, or make it a real option. |
| M03 | count | Hover lift | source: src/style.css .btn:hover "transform: translateY(-1px); box-shadow: var(--shadow-1);" | moves on hover, outside @media (hover: hover) | Replace it with an :active pressed state. |
| M05 | count | Overshoot easing | source: src/tokens.css :root "color-scheme: light; --paper: oklch(97.6% 0.005 250); --paper-2:" | cubic-bezier passes its end value | Use an ease-out with no overshoot. |
| W18 | count | Vague or cute error | source: src/app.ts:117 "Something went wrong" | names no cause | Say what failed and the fix, in one line. |

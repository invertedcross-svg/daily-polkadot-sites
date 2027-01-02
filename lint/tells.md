# Tells: 2026-12-19-pens-down

**Blocked.** First viewport 6 (block at 3), worst screen 10 (block at 5), source 2 (block at 5), 17 distinct tells. Tells with one cause count once.

- blocking tells: L18 Desktop is the phone column; R2 Retired look: dark poster
- 6 causes in the first phone viewport (limit 2)
- 10 causes on home phone dark (limit 4)

Fix the ground and layout findings first: they clear several rows at once. Look an id up in design/tells.md.

| id | level | what | where | measured | do this instead |
|---|---|---|---|---|---|
| R2 | block | Retired look: dark poster | home phone dark (+47): section.hero.night-scope | ground #0d0805 + Archivo Black at 46.4px + photo header + one bright button (#fcfaf6) | Put the working tool on the first screen, on a ground with a visible hue. Show any photo without a scrim, with the text beside or below it. |
| L18 | block | Desktop is the phone column | broken-link desktop dark (+1): page "broken-link" | content spans 43% of 1280px | Compose the screen for the width: put the thing the screen is about (the grid, the day, the picture) beside its controls. A page meant as one reading column is excused in quality.json, lint.allow, with the reason. |
| S04 | count | Near-black, giant heavy headline, one bright button | home phone dark (+25): h1 "Mark a quiz round in a minute." | ground #0d0805, Archivo Black at 46.4px, button #fcfaf6 | Let the working product fill the first screen and set the headline at a third of its size. |
| W21 | count | First line restates the heading | home phone dark (+11): p "Answer from your team's room in Chats. / Each team gets its own room f" | repeats answer, team, room | Delete the line. Keep one only if it holds a new fact. |
| S15 | count | Meta strings joined with middle dots or dashes | home phone dark (+11): span.sub "You · 4 players" | 2 strings joined with middle dots | Put one fact on each line, or write one sentence. |
| M01 | count | Same fade-and-rise on many elements | home phone dark (+9): section.hero.night-scope "page-in" | 7 elements enter with page-in | Show content at once. Animate only the thing the person just changed. |
| W08 | count | Heading written as a sentence with a full stop | home phone dark (+7): h1 "Mark a quiz round in a minute." | heading ends in a period | Use a noun phrase or the control's own label, with no period. |
| W27 | count | Build notes shown to users | demo-handin phone dark (+7): p.paper-note "4 of 8 written, saved on this phone." | about the build, not the task | Move it to the README. Keep at most one plain line on where private data stays. |
| W23 | count | Colon-led explanation | demo-join phone dark (+7): p "5 teams are in. One phone per table: you'll write your answers here, a" | 2 on this screen | Keep the second half. |
| S08 | count | Tilted stamp, tag or sticker | demo-start phone dark (+3): p.code-num "1" | rotated -2 degrees | Set it straight and state the fact once in running text. |
| I05 | count | Photo behind text with a scrim | home phone dark (+3): img table-round-640.avif | 390 by 844px image under a gradient and large text | Show the photo uncovered and set the text beside or below it. |
| S36 | count | First screen is a cover with nothing to operate | home phone dark (+1): first viewport "Ulaanbaatar Ulaanbaatar 4 / Beijing Beijing 1 / Host a quiz night / Tr" | 4 links or buttons, no field or tool | Put the product's main control on the first screen, already holding a sample to change. |
| L11 | count | Cards inside cards | home phone dark (+3): li.msg.bot "Pens Down:" | card inside another card | Keep one level of box and use dividers inside it. |
| L14 | count | Closing call to action repeats the first button | home phone dark (+1): a.btn.primary "Host a quiz night" | "Host a quiz night" is also the first button | End when the content ends. |
| M03 | count | Hover lift | source: src/style.css .pile-hit:not(.static):hover .strip:firs "transform: translateY(-2px); transition: transform var(--dur-2) var(--" | moves on hover, outside @media (hover: hover) | Replace it with an :active pressed state. |
| W18 | count | Vague or cute error | source: src/app.ts:141 "Something went wrong while opening it. Reload to try again." | names no cause | Say what failed and the fix, in one line. |
| L03 | note | Default page over 5 phone screens long | home phone dark (+1): page | 7.4 screens tall at 390px | Keep the tool plus one screen. Move reference text behind a link. |

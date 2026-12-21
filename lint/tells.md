# Tells: 2026-12-20-the-usual

**Blocked.** First viewport 7 (block at 3), worst screen 8 (block at 5), source 3 (block at 5), 23 distinct tells. Tells with one cause count once.

- blocking tells: S01 Cream ground with serif display or terracotta accent; R1 Retired look: paper object on cream
- 7 causes in the first phone viewport (limit 2)
- 8 causes on demo-saturday phone light (limit 4)

Fix the ground and layout findings first: they clear several rows at once. Look an id up in design/tells.md.

| id | level | what | where | measured | do this instead |
|---|---|---|---|---|---|
| S01 | block | Cream ground with serif display or terracotta accent | home phone light (+19): page ground | ground #f8f2eb, headline Young Serif | Take the ground from the subject's own materials: a full color, or plain white. Then choose the display face again for the new ground. |
| R1 | block | Retired look: paper object on cream | home phone light (+17): page ground | ground #f8f2eb + serif headline (Young Serif) + mono or typewriter text ("Mira · 1 country loaf · ") + paper costume (figure.punch.enter) | Change the ground first (white, cool pale, mid-tone, saturated or deep), then rebuild the main object as the native control for the job: list, table, form or board. |
| T02 | count | Default tasteful sans | home phone dark (+39): p.in "In the Polkadot app each bakery you buy from gets a room in Chats, and" | set in Instrument Sans | Try three faces from the dealt type class on the real headline and pick one not on this list. |
| T03 | count | Default display serif | home phone dark (+39): h1.hero-title "A standing order for your Saturday loaf." | headline in Young Serif | Use the type class the direction dealt. If it is serif, pick one drawn for text sizes and not on this list. |
| T04 | count | Serif headline over sans body | home phone dark (+39): h1.hero-title "A standing order for your Saturday loaf." | Young Serif over Instrument Sans | Use one family at two very different sizes, or two sans faces of clearly different width. |
| S29 | count | Serif display with mono or typewriter garnish | home phone dark (+35): text "Mira · 1 country loaf · up to $12" | headline Young Serif, garnish Courier Prime | Use one family over a wide range of sizes, with tabular figures from that family. |
| S11 | count | Monospace outside code | demo-bake phone dark (+31): p.band-dough.num "47.4 kg of dough · 4 mixes · 5 oven loads" | Courier Prime, 49% of visible characters | Use the text face with font-variant-numeric: tabular-nums. Keep mono for hashes and addresses. |
| S15 | count | Meta strings joined with middle dots or dashes | demo-bake phone dark (+27): p.band-dough.num "47.4 kg of dough · 4 mixes · 5 oven loads" | 15 strings joined with middle dots | Put one fact on each line, or write one sentence. |
| S07 | count | Interface dressed as a paper object | home phone dark (+27): figure.punch.enter | class punch enter | Build the native control for the job. Carry the subject through color, type and the words. |
| S28 | count | Paper ground with one saturated accent | home phone light (+19): page ground | ground #f8f2eb, one accent hue at 30 degrees | Use a ground that is a color in its own right or plain white, and give two hues separate jobs. |
| I05 | count | Photo behind text with a scrim | demo-bake phone dark (+13): img crumb-640.avif | 390 by 348px image under a gradient and large text | Show the photo uncovered and set the text beside or below it. |
| W08 | count | Heading written as a sentence with a full stop | home phone dark (+7): h1.hero-title "A standing order for your Saturday loaf." | heading ends in a period | Use a noun phrase or the control's own label, with no period. |
| W21 | count | First line restates the heading | broken-link phone dark (+3): p "This bakery link is missing part of its number. / The number after #b=" | repeats bakery, link, number | Delete the line. Keep one only if it holds a new fact. |
| W35 | count | Section heading that fits any site | home phone dark (+3): h2.in "What changes" | heading fits any site | Name what the section holds, or remove the heading. |
| S36 | count | First screen is a cover with nothing to operate | home phone dark (+1): first viewport "Watch a week at Small Hours" | 1 link or buttons, no field or tool | Put the product's main control on the first screen, already holding a sample to change. |
| M01 | count | Same fade-and-rise on many elements | home phone dark (+1): h1.hero-title "rise" | 3 elements enter with rise | Show content at once. Animate only the thing the person just changed. |
| I08 | count | Decorative stripes | demo-bake phone dark (+7): .bag-btn::before | repeating gradient stripes | Use a flat color. |
| L05 | count | Row or column of equal cards | demo-bake phone dark (+3): div.bag-btn.static "Ada" | 13 boxes of 175 by 84px | Use a plain list with dividers, or one large item and the rest as text. |
| S08 | count | Tilted stamp, tag or sticker | demo-saturday phone dark (+3): span.bag-stamp "given" | rotated -8 degrees | Set it straight and state the fact once in running text. |
| T10 | count | Tiny tracked uppercase labels | demo-saturday phone dark (+3): span.bag-stamp "given" | 1 label, 14px, tracking 0.06em | Sentence case, same face, no tracking, one step smaller than body. |
| M05 | count | Overshoot easing | source: src/style.css .punch.enter "animation: card-set var(--dur-4) cubic-bezier(0.34, 1.4, 0.5, 1) both;" | cubic-bezier passes its end value | Use an ease-out with no overshoot. |
| M08 | count | Numbers count up on load | source: src | countUp | Show the number. Animate only between two values the user caused. |
| W18 | count | Vague or cute error | source: src/ui/sheet.ts:106 "Something went wrong." | names no cause | Say what failed and the fix, in one line. |

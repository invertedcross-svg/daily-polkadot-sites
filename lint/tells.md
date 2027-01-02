# Tells: 2026-12-18-reserved

**Blocked.** First viewport 6 (block at 3), worst screen 11 (block at 5), source 3 (block at 5), 23 distinct tells. Tells with one cause count once.

- blocking tells: L18 Desktop is the phone column; R2 Retired look: dark poster
- 6 causes in the first phone viewport (limit 2)
- 11 causes on home phone dark (limit 4)

Fix the ground and layout findings first: they clear several rows at once. Look an id up in design/tells.md.

| id | level | what | where | measured | do this instead |
|---|---|---|---|---|---|
| R2 | block | Retired look: dark poster | home phone dark (+15): header.hero.book-hero | ground #0d0907 + League Gothic at 64.4px + one bright button (#f5f1ea) | Put the working tool on the first screen, on a ground with a visible hue. Show any photo without a scrim, with the text beside or below it. |
| L18 | block | Desktop is the phone column | broken-link desktop dark (+3): page "broken-link" | content spans 46% of 1280px | Compose the screen for the width: put the thing the screen is about (the grid, the day, the picture) beside its controls. A page meant as one reading column is excused in quality.json, lint.allow, with the reason. |
| T14 | count | Text under 12px | home phone dark (+21): small "PM" | 5 text blocks under 12px, smallest 10px | Set a 13px floor and delete labels until it fits. |
| S04 | count | Near-black, giant heavy headline, one bright button | home phone dark (+15): h1.hero-title.hero-in "One book runs the whole night." | ground #0d0907, League Gothic at 64.4px, button #f5f1ea | Let the working product fill the first screen and set the headline at a third of its size. |
| I05 | count | Photo behind text with a scrim | home phone dark (+15): img terrace-night-640.avif | 390 by 777px image under a gradient and large text | Show the photo uncovered and set the text beside or below it. |
| W08 | count | Heading written as a sentence with a full stop | home phone dark (+11): h1.hero-title.hero-in "One book runs the whole night." | heading ends in a period | Use a noun phrase or the control's own label, with no period. |
| S15 | count | Meta strings joined with middle dots or dashes | demo-booked phone dark (+11): p.r-hours "Little Havana, Miami · Tue to Sun, 5:30 PM to 10:30 PM" | 2 strings joined with middle dots | Put one fact on each line, or write one sentence. |
| W21 | count | First line restates the heading | home phone dark (+7): p.lede "Guests book a table without making an account. / A guest opens the res" | repeats guest, book, table | Delete the line. Keep one only if it holds a new fact. |
| M01 | count | Same fade-and-rise on many elements | home phone dark (+7): h1.hero-title.hero-in "rise" | 4 elements enter with rise | Show content at once. Animate only the thing the person just changed. |
| S03 | count | Near-black with one acid or vermilion accent | demo-phone phone dark (+7): page ground | ground #0d0907, only accent #baf147 | Give the ground a visible hue and give a second color its own job. |
| K03 | count | Colored stripe on one side of a card | demo-booked phone dark (+3): li.bubble "Cevichería Marisol" | 2px #baf147 on one side | Use a background tint, or a word that says what the note is. |
| S28 | count | Paper ground with one saturated accent | demo-booked phone light (+1): page ground | ground #f9f5f0, one accent hue at 126 degrees | Use a ground that is a color in its own right or plain white, and give two hues separate jobs. |
| S36 | count | First screen is a cover with nothing to operate | home phone dark (+1): first viewport | 0 links or buttons, no field or tool | Put the product's main control on the first screen, already holding a sample to change. |
| W34 | count | Button of five or more words | demo-book-sheet phone dark (+7): span.btn-label "Book Sat 19 Dec, 8:00 PM for 4" | 9 words | Cut the label to a verb and an object. |
| S07 | count | Interface dressed as a paper object | home phone dark (+3): section.ticket-show | class ticket-show | Build the native control for the job. Carry the subject through color, type and the words. |
| I08 | count | Decorative stripes | home phone dark (+3): .conversation-band | repeating gradient stripes | Use a flat color. |
| W36 | count | Reassurance or exclamation mark | home phone dark (+3): p.t-text "running 15 min late, sorry!" | cheer in interface text | Confirm the result: "Saved to Tuesday". |
| L11 | count | Cards inside cards | home desktop dark: figure.home-ticket.night-scope "HELD FOR YOU · RESERVED ·" | card inside another card | Keep one level of box and use dividers inside it. |
| S20 | count | Grain or noise overlay | source: css or svg | noise filter or image | Remove it. Use texture only when it comes from a real image. |
| M03 | count | Hover lift | source: src/style.css .btn:hover "transform: translateY(-1px); box-shadow: var(--shadow-1);" | moves on hover, outside @media (hover: hover) | Replace it with an :active pressed state. |
| W18 | count | Vague or cute error | source: src/app.ts:151 "Something went wrong" | names no cause | Say what failed and the fix, in one line. |
| L03 | note | Default page over 5 phone screens long | home phone dark (+1): page | 5.6 screens tall at 390px | Keep the tool plus one screen. Move reference text behind a link. |
| S22 | note | Drop cap or vertical text | source: src/style.css .hero-scroll "position: absolute; right: var(--gutter); bottom: 48px; display: flex;" | drop cap or vertical text | Set the text horizontally at reading size unless it labels an axis. |

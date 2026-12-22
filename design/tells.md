# Signs of machine-made design

`tools/quality/tells.mjs` finds the rows marked `script` after a build. A person or a screenshot reviewer judges the rows marked `critic`.
Scoring: a hit marked **block** stops the build alone. Other hits count per screen by cause, so a cream ground that trips three rows counts once.
The build stops at 3 causes in the first phone viewport, 5 on any one screen, or 5 found only in source. Rows marked *note* never count.
Read the rows marked **block** before you write a screen. Use the rest to repair, not to plan: look up the id from the report, make the change in the third column, build again.
Repair the ground, the layout and the headline first. They clear several rows at once.
A choice made in `direction.json` is not counted, except R1 and R2: the dealt language, type class, layout and motion each waive the rows that are theirs (comic panels keep S10's solid shadows; `WAIVE` in `tools/quality/tells.mjs` is the list, and the report names what it left out). Excuse a real exception in `quality.json` under `lint.allow`, with the reason.

## Retired looks

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| R1 | **block.** Paper object on cream: cream or off-white ground plus two of: serif headline, mono garnish, tilt, dashed border, receipt or ticket costume, print metadata, graph paper | Change the ground first (white, cool pale, mid-tone, saturated, deep). Rebuild the main object as the native control: list, table, form, board | script |
| R2 | **block.** Dark poster: near-black ground, heavy or condensed headline, one bright button, usually under a photo | Put the working tool first, on a ground with a visible hue. Show a photo without a scrim, text beside or below it | script |

## Clusters and costumes

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| S01 | **block.** Cream ground with a serif headline or a terracotta accent | Take the ground from the subject: a full color, or plain white. Choose the display face again for it | script |
| S02 | Cream, green and serif | Move the ground off cream. Keep green only if it belongs to the subject | script |
| S03 | Near-black ground, one acid-green or vermilion accent | Give the ground a visible hue and a second color its own job | script |
| S04 | Near-black, giant heavy headline, one bright button | Fill the first screen with the working product. Set the headline at a third of its size | script |
| S05 | Broadsheet dress: many hairlines, square corners, serif headline | Keep rules between rows of data. Separate the rest with space | script |
| S06 | Invented print metadata: Vol., No., Edition, serial codes | Delete it, or show a real date, amount or block number | script |
| S07 | Interface dressed as a receipt, ticket, stamp, certificate or punch card | Build the native control. Carry the subject through color, type and words | script |
| S08 | Tilted stamp, tag or sticker | Set it straight and state the fact once in running text | script |
| S09 | Graph paper, dot grid or hairline grid behind the page | Flat color, or an image that carries information | script |
| S10 | Thick black borders with hard offset shadows | One heavy edge on the main control, no offset shadow | script |
| S11 | Monospace labels, numbers, dates or buttons | Text face with tabular figures. Mono for hashes and addresses | script |
| S12 | Code syntax as decoration: `//`, `~/`, `[01]` | Plain words | script |
| S13 | Fake window with three colored dots | The live component, or a real screenshot | script |
| S15 | Facts strung together with middle dots or WORD + dash | One fact on each line, or one sentence | script |
| S16 | *note.* Emerald button | Take the accent from the subject and compare it with the last builds | script |
| S17 | Slate or navy ground, or espresso with orange | A ground from the subject. These two are the usual stand-ins for black | script |
| S18 | One hue family over the whole interface | Add one color that argues with the main hue and give it one job | critic |
| S19 | Over-corrected minimal: gray, empty, one rust accent, no picture | Keep one specific thing from the subject on screen | critic |
| S20 | Grain or noise overlay | Remove it. Texture only when it comes from a real image | script |
| S21 | Handwriting face, tape, scribbles | The text face. One real drawn mark if the product needs a hand in it | script |
| S22 | *note.* Drop cap or vertical text | Horizontal text at reading size, unless it labels an axis | script |
| S23 | Box-drawing lines, crosshairs, corner brackets, halftone | Empty space | script |
| S24 | Highlighter swipe or hollow letters in a heading | Set the whole heading one way, larger | script |
| S26 | LIVE chip or clock that measures nothing | Show time or status only where the feature uses it | script |
| S27 | Look guessed from the category: books get a serif, tech gets mono | Start from the `fact` in `direction.json` | critic |
| S28 | Off-white ground, dark ink, one loud color on the button only | A ground that is a color, or plain white. Two hues with separate jobs | script |
| S29 | Serif headline with typewriter or mono garnish | One family over a wide range of sizes, with its own tabular figures | script |
| S35 | Themed accent stuck on the stock template | Change the structure: what sits where, and how large | critic |
| S36 | First screen is a cover: a headline and links, no field or tool | The main control on the first screen, holding a sample to change | script |

## Type

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| T01 | Inter, Roboto or the system face with no scale behind it | Keep the face. Set 4 or more sizes, 3:1 range, largest tightened | script |
| T02 | Space Grotesk, Geist, DM Sans, Syne, Bricolage, Instrument Sans and similar | Try 3 faces from the dealt type class on the real headline | script |
| T03 | Instrument Serif, Fraunces, Playfair, Newsreader, Young Serif and similar as display | The dealt type class. If it is serif, one drawn for text sizes | script |
| T04 | Serif headline over a sans body | One family at two very different sizes, or two sans of different width | script |
| T05 | **block.** Part of a heading in italics, color, weight or another face | One style for the whole heading. Emphasis goes into size or the line break | script |
| T06 | Oversized italic serif headline | Roman | script |
| T07 | Display-size headline over 3 lines on a phone | Cut to 3 to 5 words, or set the long line at about 28px | script |
| T08 | **block.** Gradient text | One solid ink | script |
| T09 | **block.** Small label directly above a heading, in capitals or not | Delete it. Put any fact it holds into the heading | script |
| T10 | Tiny tracked uppercase labels | Sentence case, same face, no tracking, one step below body size | script |
| T11 | 1-2-3 explainer list | Make the first control obvious. Number only what is done in order inside the tool | script |
| T12 | *note.* Flat scale: largest text under 1.8 times the smallest | One thing on the screen at 3 times the body size | script |
| T13 | Tracking under -0.055em, or body text spaced out | About -0.02em at 40px, 0 at 16px | script |
| T14 | Text under 12px | Nothing under 12px, and body text at 16px or more. Delete labels until it fits | script |
| T15 | Font named in CSS that never loads | Self-host the file (`@import` lines go above every other rule), or remove the name | script |

## Color and surface

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| C01 | Violet or indigo gradient | One flat color with a job | script |
| C02 | Violet main button | Action color from the subject | script |
| C03 | Blurred blob or orb | Flat ground | script |
| C04 | Glass panel with nothing behind it | Solid surface. Blur only on a bar that content scrolls under | script |
| C05 | Colored glow around a control or card | Separate layers by lightness | script |
| C06 | Neutral page, one blue button | Let color carry a state, a chart or a photo. Button in ink | script |
| C07 | Near-black ground with muted gray body text | Ground with a visible hue, body text at 7:1 | critic |
| C08 | A different tint for every status or tile | Plain text for normal states, one color for the one that needs action | critic |
| C10 | Stock Tailwind or Coolors swatches | Values mixed in OKLCH from the subject's main color | script |
| C11 | Gradient fill on a button | Flat fill | script |

## Layout

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| L01 | Headline, text and button centered on one axis | Left-align the text. Start with the control | script |
| L02 | Three sections with the same heading, paragraph, figure order | Merge them into one real screen that shows the thing working | script |
| L03 | *note.* Default page over 5 phone screens long | The tool plus one screen. Reference text behind a link | script |
| L04 | Three or more stock section headings | Keep sections that answer a question asked before the first tap | script |
| L05 | Three or more equal cards | Plain list with dividers, or one large item and the rest as text | script |
| L06 | Whole screen inside one card | Remove the card. Run the tool to the screen edges | script |
| L07 | Row of big numbers with small labels | The number in the sentence it proves | script |
| L08 | "How it works" section | Delete it and make the first control obvious | script |
| L09 | More than 3 wide boxes in one screen height | Group by space and alignment. One rule where content changes | script |
| L10 | Same gap between all sections | Close the gap between related parts, open it before the one that matters | critic |
| L11 | Card inside a card | One level of box, dividers inside it | script |
| L13 | FAQ section | Answer the one real question next to the control that raises it | script |
| L14 | Last button repeats the first | End when the content ends | script |
| L17 | "Scroll to explore" | Let the next block show at the bottom edge | script |
| L19 | A phone screen with a hole in its middle: a third of the screen or more with nothing between the content and the buttons | Compose for the height: enlarge the thing the screen is about, or bring the controls up to it | script, block |
| L18 | A desktop screen that is the phone column: its content spans under 60% of the width | Compose for the width: the thing the screen is about sits beside its controls. A page meant as one reading column is excused in `quality.json`, `lint.allow` | script, block |

## Components

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| K02 | Hairline border and wide soft shadow on one card | One or the other | script |
| K03 | Colored stripe down one side of a card or note | Background tint, or a word that says what the note is | script |
| K04 | Icon in a tinted square above a heading | Icon beside the text at text height, or none | script |
| K05 | Emoji or sparkle as icon | A word, or one drawn icon set | script |
| K06 | Pill badge above the headline | Remove it | script |
| K07 | Status dot beside a label that never changes | Words for the state, shown only when it is unusual | critic |
| K08 | *note.* Every button a full pill | Radii by role: small parts small, large parts larger, square where dealt | script |
| K09 | More than 5 chips in one screen height | State as plain text in the row. Mark the one that needs action | script |
| K13 | Filled and outlined button side by side in the hero | One action. Load the sample into the tool | script |
| K14 | No focus or pressed style | `:focus-visible` and `:active` on every control | script |
| K16 | Sparkline, dot row or donut with no label or source | The one chart that answers a question, with units | critic |
| K17 | Row with tag, title, meta, quote and thumbnail all at once | Title, one deciding fact, one action | critic |
| K18 | "Sent" or "Saved" with nothing behind it | Wire it, or remove it | critic |
| K20 | A control that cannot be used now, or is waiting on a send, drawn like one that can: same ink, same fill, same edge | Its own look while it is off: lighter ink and a lighter or dashed edge, words still readable | script, block |
| K21 | A label with under 8px to its button's edge | Narrow what sits beside it, shorten the label, or let the row wrap | script, block |
| K19 | The browser's own date or time field (`input type=date`, `time`). It draws in the device's format, which will not match the dates the product writes | The product's own control: its squares, a strip of days, a row of times. A date years away is excused in `quality.json`, `lint.allow` | script, block |

## Motion

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| M01 | Three or more elements enter with the same fade and rise | Show content at once. Animate the thing the person just changed | script |
| M02 | Content invisible until script reveals it | Visible by default. Hide only under a class that script adds | critic |
| M03 | Cards or buttons lift on hover | An `:active` pressed state | script |
| M04 | `transition: all` | Name the property. Presses faster than sheets | script |
| M05 | Overshoot easing on ordinary parts | Ease-out with no overshoot | script |
| M06 | Marquee | A still row, or one the person can swipe | script |
| M07 | Headline types itself | Print the line | script |
| M08 | Numbers count up on load | Show the number. Animate between two values the user caused | script |
| M09 | Endless decorative loop | Stillness. Movement starts from a tap or a state change | script |
| M10 | No reduced-motion rule | `prefers-reduced-motion` swaps movement for an instant change | script |
| M11 | An animation too short to see (under 40 ms) | At least 80 ms. A script that reads a time from CSS parses both `ms` and `s`: the build rewrites `100ms` as `.1s` | script, block |
| M12 | The state marked `motion` does not move: its six frames are identical | The moment plays in the built page. Waived for the `instant` and `cut` personalities | script, block |
| M13 | A control moves and comes back while the core moment plays | Keep the space of anything that hides for a moment, so nothing under the thumb moves | script, block |

After removing motion, check that each tool still has one state change that visibly answers a tap.

## Imagery

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| I01 | Mock of the product drawn inside the page | Embed the live component | script |
| I02 | Device or screenshot tilted in 3D | Flat, cropped to the part that matters | script |
| I03 | Cup, plant or skyline built from simple SVG shapes | A real photo or a commissioned drawing, or type alone | critic |
| I04 | Glossy 3D blobs, clay objects, liquid chrome | The product's own output | critic |
| I05 | Photo behind large text with a gradient scrim | Photo uncovered, text beside or below it | script |
| I06 | 24 or more identical marks standing for a number | The number, large. Marks only when each can be tapped or differs | script |
| I07 | Torn edges and silhouettes cut with clip-path | A straight edge, or a real cut-out image | critic |
| I08 | Decorative stripes | Flat color | script |

## Copy

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| W01 | **block.** Two-beat headline: "Send the invoice. Get paid." | One name or one claim, 3 to 6 words | script |
| W02 | "Not X, it's Y" | State Y | script |
| W03 | "Without the X", "no X, no Y" | Say what is there | script |
| W04 | Three-part list in a heading | The one that matters | script |
| W05 | Em dash, or a spaced dash used as one | Period, comma or a shorter sentence | script |
| W06 | Hype words: effortless, seamless, elevate, made simple | The fact the word stands for: a time, an amount, a step | script |
| W07 | Headline that fits any product | Name the object and the act: "Tide times for Leith" | critic |
| W08 | Heading written as a sentence with a period | Noun phrase, or the control's own label | script |
| W09 | Calm words: quiet, simple, gentle, thoughtful | Delete the adjective. Give the fact that would prove it | script |
| W10 | Same warm, wry voice as every other product | Write to the `voice` lines in `direction.json`. Mostly labels | critic |
| W12 | Invented detail: a founding story, a room number, a time | Real data from the tool, or a plainer line | critic |
| W13 | "The result? Three hours back." | State it | script |
| W14 | Get started, Learn more, Submit, Continue | Verb and object: "Add a plant" | script |
| W15 | Arrow glued to a link or button | The words alone | script |
| W16 | "No sign-up needed" near a button | Delete it. The working tool proves it | script |
| W17 | "Nothing here yet" | The first row to fill, or a sample to replace | script |
| W18 | "Something went wrong" | What failed and the fix, in one line | script |
| W19 | Title Case On Labels | Sentence case | script |
| W20 | Helper line under two or more fields, or text about the interface | Fix the label, then delete the note | script |
| W21 | First line repeats the heading | Delete the line unless it holds a new fact | script |
| W22 | The mechanism explained in the interface | Label and value. Method on the separate explain page | script |
| W23 | "The idea is simple: you type, we sort" | Keep the second half | script |
| W24 | Aside in brackets in a label or heading | Drop it, or make it a real option | script |
| W25 | Hedges: might, typically, roughly | Once, with the real margin: "within 10 minutes" | script |
| W26 | Same fact in the hero, a section and the footer | Say it where it changes a decision | critic |
| W27 | "Runs in your browser", "smart contract", "no server" | Move it to the README. One plain line on where private data stays is fine | script |
| W28 | Paragraph ends on a quip: "That's it." | Stop at the last fact | script |
| W29 | "Made with care in Leith" | Legal line or nothing | script |
| W31 | "Welcome back" as the title | Name the page, or show today's answer | script |
| W32 | "Whether you're new or an expert" | Name the one user | script |
| W33 | Trailing benefit: ", ensuring nothing is lost" | End at the fact | script |
| W34 | Button of 5 or more words | Verb and object | script |
| W35 | "Good to know", "What you get", "The details" | Name what the section holds, or no heading | script |
| W36 | "You're all set!", "Don't worry" | Confirm the result: "Saved to Tuesday" | script |

## Code

| id | what it looks like | do this instead | found by |
|---|---|---|---|
| X01 | *note.* A comment naming each block | Strip comments at build | script |
| X02 | **block.** Generator signature | Remove it | script |
| X03 | Missing title, icon or description | The product's own | script |
| X05 | Colors and sizes typed in place beside unused tokens | All values through tokens. Delete unused ones | critic |
| X06 | Link that goes nowhere | Wire it, or remove it | script |
| X07 | **block.** `{{name}}`, lorem ipsum, "Certainly!" | Real copy | script |
| X09 | `100vh` on a phone page | `100svh` or `100dvh` | script |

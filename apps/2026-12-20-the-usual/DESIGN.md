# The Usual: design

## Design brief

- **Who:** two people at once. Mira, a regular, who wants her Saturday loaf without remembering a weekly form; and Ines, a home baker in Somerville, who needs one honest number on Thursday night and a pickup list on Saturday morning (PRODUCT.md, "Pitch").
- **The feeling:** the calm of a bakery that knows you. Paper, flour, a stamp, a warm oven. Never a dashboard, never a wallet.
- **The one job of the first screen:** show that a usual is a standing order that buys itself each week, and let a stranger watch one week happen in under a minute ("Skip ahead to Thursday").
- **What must be unmistakable:** the punch card. Each week is a hole; a bought week is punched through to the bread; a skipped week stays whole. Everything else is plain rows around it.
- **Constraints:** phone first at 390 by 844 inside the Polkadot app's frame; light and dark from the host; CASH amounts in dollars with the exact figure on the review sheet; no mock chat drawn in the page (the chat lives in Chats); 30 words or fewer above the fold.
- **Not this:** the Pens Down failures (cards in cards, tilted props, a framed phone, browser dead ends) and the generic host and form screens the Pens Down reviews named.

## References

Six visual references beyond the phone apps, each with what it gives the look.

1. [IBM 80-column punched card](https://en.wikipedia.org/wiki/Punched_card): a card whose grid of printed positions *is* its information. The card's slots are laid on a strict grid with small printed figures beside each position, and a punched position is simply absent paper.
2. [Poilâne](https://www.poilane.com/): one loaf as the whole brand, photographed close on a warm ground. Gives the hero's restraint: one photograph, one name, nothing decorative.
3. [Tartine Bakery](https://tartinebakery.com/): flour-white pages, dark crusts and plain sans text. Gives the light theme's ground and the rule that the bread supplies all the colour.
4. [Young Serif specimen](https://fonts.google.com/specimen/Young+Serif): a heavy, soft-edged old-style serif with ink traps, like a bakery's painted window. It sets every display line and the big counts.
5. [Courier Prime](https://quoteunquoteapps.com/courierprime/): a typewriter face made for screenplays, readable at small sizes. It prints the card's dates and the receipts, so anything the contract wrote looks typed, not designed.
6. [Bread Ahead](https://www.breadahead.com/): a bakery that sells classes and loaves with blunt, large type over close crumb photography. Gives the baker's band: a dark crumb photograph with one enormous number over it.
7. [Midori Traveler's Notebook](https://www.travelers-company.com/): kraft card, stitched edges, rubber stamps. Gives the card's colour (a kraft ramp) and the stamp ring used for a skipped week.
8. [Too Good To Go, how to collect](https://www.toogoodtogo.com/en-ca/how-to-collect-too-good-to-go): the pickup window stated on the order itself and a receipt you show at the door. Gives the pickup line under every week and the receipt's form.

## Phone references

Screenshots of each are saved in the session's working folder (`/home/user/refs`), not in the repo.

1. [Too Good To Go](https://apps.apple.com/app/1060683933): the pickup window as the main fact on every order, and collecting as one gesture on a receipt. We take "Pickup Saturday 26 Dec, 9 to 11 am" on every week and the receipt row the baker ticks.
2. [Misfits Market](https://apps.apple.com/us/app/id1564147180): every upcoming date with its own Skip, and an Undo in the same place after skipping. We take one Skip per week, on the week, that turns into "Buy it this week after all".
3. [Starbucks](https://apps.apple.com/us/app/starbucks/id331177714): the repeat order on the first screen, changes as small edits to it. We take the usual as the page's subject, with spares and changes as small things beside it.

## Research

Sources and the decision each drives (eight or more, PRODUCT.md and `docs/research/the-usual.md` hold the product research):

| Source | Decision |
|---|---|
| The three phone references above | Pickup window on every week; Skip on the week with an undo; the usual first |
| [Apple HIG, sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) | Every write goes through a bottom sheet with one button that names the outcome |
| [Material 3, steppers and segmented buttons](https://m3.material.io/components/segmented-buttons/overview) | Quantity steppers with 44px targets; "Every week / Every other week" as a segmented control |
| [Ledger clear signing](https://www.ledger.com/academy/topics/security/what-is-clear-signing) | The review sheet names the allowance as "up to $96 over 8 weeks", the weekly limit and who can take it |
| [WAI-ARIA spin button](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/) | The loaf steppers are spin buttons with arrow keys |
| [WAI-ARIA radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) | Cadence and allowance length are radio groups |
| `docs/research/product-design.md` | One primary action per screen; rows not cards; plain verbs |
| Pens Down's reviews (this repo) | No card in a card, no framed phone, a clear hand-off to Chats from every screen |

## Signature interaction

**The punch card.** A regular's usual is drawn as a kraft punch card with eight round slots, one per week, each printed with its Saturday's date. Under the card lies a photograph of the loaf. When the week's usual buys itself at the cutoff, that week's slot is punched: the paper disc drops out and the bread shows through the hole, and a typed receipt line prints under the card. States of a slot:

| State | Drawn as |
|---|---|
| bought | a clean hole through to the bread |
| next | a dashed ring with "Thu 8 pm" typed inside: the week that buys next |
| ahead | a printed outline, paper intact |
| skipped | paper intact, an oven-red stamp ring and the word "skip" |
| missed | paper intact, a small typed cross and "not bought" |
| off | an every-other-week gap: a dot |
| ended | faded outline after the usual ends |

On the baker's side the same moment is the bake list's count settling on its final number when the usuals run.

## Art direction

- **The concept:** a bakery punch card. The loyalty card every regular already knows, turned around: instead of earning a free loaf after ten, the card *is* the standing order, and the holes are the weeks it has bought. The contract does the punching.
- **Composition:** on the phone the card is the hero, edge to edge, with the bakery's name set large above it in Young Serif and a single line of status under it. Everything else is rows on flour-white paper. On desktop the card stays the anchor on the left and the week's rows sit to its right.
- **Type:** Young Serif for display, the big counts and the bakery's name; Instrument Sans for everything you read; Courier Prime only for what the contract wrote (dates on the card, receipts, block numbers).
- **Colour story:** flour, crust and char. A warm off-white ground (flour), a kraft card (crust), a near-black char for the baker's night band, and one oven-red for the primary action and the skip stamp. The photographs supply every other colour.
- **Imagery:** one shoot by one photographer (Evans Joel), so the light is the same everywhere: a loaf from above for the card's underside, a loaf at an angle for the bakery's page, the crumb, graded dark, for the baker's band.
- **Motion personality:** mechanical and short. A punch is quick and final, a receipt prints line by line, nothing floats or bounces.
- **The bold move:** the hero is a real punch card cut through to a photograph. The photo is only ever seen through the holes the contract has punched, so on a new usual you see almost no bread, and after eight Saturdays you see the whole loaf. It comes from the subject twice over: bakeries hand out punch cards, and a standing order is a promise kept once a week. No earlier site has a hero that reveals its photograph as the product is used.

## Design system

Tokens are in `src/tokens.css`.

- **Colour:** three inputs, in OKLCH: the neutral hue 75 (flour and kraft), the accent hue 30 (oven red), and the contrast. The neutral is a ramp of eleven steps (`--flour-0` to `--flour-10`), the kraft card a ramp of five (`--kraft-1` to `--kraft-5`), the accent a ramp of five (`--oven-1` to `--oven-5`). The role tokens (`--bg`, `--surface`, `--surface-2`, `--fg`, `--fg-muted`, `--line`, `--accent`, `--on-accent`, `--accent-text`, `--danger`, `--success`, `--warning` and their `-text` partners, `--focus`) are mapped from the ramps for light and dark. Product colours: `--card` and `--card-ink` (the punch card and its print), `--char` and `--on-char` (the baker's band).
- **Type:** a fluid scale with a 1.333 ratio, six steps (`--step--1` to `--step-4`), body 17px on phones; the display size (`--step-4`) is 2.6 times body on a phone and 5 times on desktop. Tabular figures for every amount and count.
- **Space:** a 4px scale (`--sp-1` 4px to `--sp-10` 96px). **Radii:** 4, 10, 18 and 999 (only the card's slots and the stepper buttons are round). **Elevation:** three steps; only sheets and the sticky bar are raised.
- **Motion tokens:** `--dur-1` 120ms, `--dur-2` 200ms, `--dur-3` 320ms, `--dur-4` 560ms, `--dur-5` 900ms; `--ease-out`, `--ease-in-out`, `--ease-in`, and `--ease-spring` (a `linear()` spring). Under reduced motion every duration falls to 1ms except fades.

## Layouts

- **Phone (360 to 500px), first:** one column. The top bar (brand, one link). The page head (the bakery's name, large). The punch card edge to edge. One status line ("On for Saturday"). Rows: this week, spares, your usual, receipts. The main action sits in a sticky bottom bar within thumb reach, above the host's bar.
- **Between (720 to 959px):** a wider single column; the card stops growing at 560px and centres.
- **Desktop (960px and up):** a two-column composition capped at 1180px: the card and its status in a sticky left column (it fits the viewport), the week's rows and receipts on the right at 60 to 70 characters a line. The baker's console puts the big count and the per-loaf rows left and the dough plan and pickup list right. 88px at the top for paseo.li's floating bar.

## Components

Each component with its states.

- **Punch card:** the seven slot states above; loading (a paper card with outline slots and no dates); a sparse card (a new usual: one "next" slot and seven "ahead"); error (the card greys and says "Couldn't read your week"). Slots are a list; each slot's words are its accessible name ("19 Dec, bought").
- **Buttons:** primary (oven red), quiet (text on the ground), danger (for cancel a week). Rest, hover on fine pointers only, pressed (scale 0.98), focus-visible (a 3px ring in `--focus`), disabled, loading (the label rolls to "Approve in the Polkadot app…").
- **Rows:** a label, a value and an optional action, divided by hairlines. Selected rows take a kraft fill.
- **Steppers:** a spin button (− count +) with 44px round buttons; disabled at 0 and 12; arrow keys.
- **Segmented control:** two or three choices; the selection glides (`glide()` in `src/ui/motion.ts`).
- **Review sheet:** a bottom sheet (`<dialog>`) with the intent line, what it does, the amounts with the exact CASH figure, the network fee and deposit, and one button that names the outcome.
- **Bake list:** the big count, one row per loaf with usuals and spares, a pickup list with ticks; empty (no usuals yet: "Share your bakery's link"), sparse (one usual), dense (60 and more, paged), error.
- **Receipt row:** typed in Courier Prime: date, what, amount, result.
- **Demo bar:** a slim bar that says it's a sample, names the moment ("Wednesday 23 Dec, 6 pm"), and carries the one "Skip ahead" button and the Mira / Ines switch.

## Key screens

Built and critiqued first, in this order:

1. **Home, phone and desktop.** The bakery's demo card as the hero (the real component, drawn from the demo's data), "A standing order for your Saturday loaf." and the button "Watch a week at Small Hours". Under it: the three lines of why, how it works in four steps ending in Chats, and the baker's band with the real bake list count.
2. **The signature moment.** The demo at Wednesday 6 pm, "Skip ahead to Thursday 8 pm": slot 8 punches, the receipt prints, the status line rolls from "On for Saturday" to "Bought".
3. **The baker's console** after the run: "57" set enormous over the dark crumb, the per-loaf rows, the dough plan.

Critique after the first build: the hero card read as a decoration until it carried the bakery's name and the regular's order on its own paper, so the card now prints "Mira · 1 country loaf · up to $12" across its top edge.

After the first design review (round 1 failed): the loaf under the card never painted (a relative address inside a CSS custom property resolved against the stylesheet), so it is now set on the element itself; bought holes are drawn as die-cuts with the paper's shadow inside. The regular's page was a stack of identical heading-and-rule sections, so each part now has its own object: the week is a ticket that prints from under the card, spares are a kraft shelf, the usual is one sentence, receipts are a typed roll under the ticket, and the room in Chats is a dark panel with the room's name. The page head follows the time of day: the angled loaf by day and at pickup, the dark crumb on the night of the run. The sample bar moved to a slim strip at the top, so a screen's own main action keeps the bottom. Home lost its framed screenshot and its long paragraph, and plays the punch once after the entrance.

After the second design review (round 2 failed): the card is the hero now, larger and taller (400 by 300) with clean die-cut holes and no rims, full width on the phone, so each hole reads as bread before anything else. Home has 18 words above the fold on a phone. The labels the review called kit are gone: no line over the ticket, one plain heading for the room in Chats, and the usual's heading is for screen readers only. Spares are a ruled shelf with an Add chip per line, struck through when sold out. Sam sees a blank card before he starts a usual. The baker console reads as a bake sheet: dough as numbered mixes in the typewriter face, the dough weight in the band, and pickup as a roll of kraft bag tickets that take a red stamp when handed over. Setting up a bakery prints the card as you type: name, pickup sentence, menu with leader dots and a row of empty holes. On desktop the home hero puts the card in its own column; dark mode relights the card darker with flour-white ink and a pale stamp. The card now rises on a short spring and the loaf settles under it; the card dips when the press comes down.

## Motion

| Motion | Trigger | What moves | Duration and curve | Reduced motion |
|---|---|---|---|---|
| Entrance | first paint of a page | the name rises 12px and fades in, then the card, then each slot in reading order (30ms apart), then the rows | `--dur-4`, `--ease-out`, staggered | fade only, no stagger |
| Scroll reveal | a section enters the viewport | rows rise 16px and fade in, once (`reveal()` with IntersectionObserver) | `--dur-3`, `--ease-out` | shown at once |
| The punch (signature) | a week turns "bought" while the page is open | the paper disc scales to 0.9, drops 40px and turns 40°, fading; the hole opens under it; the receipt line prints (clip from the top) | 600ms total: disc `--dur-4` `--ease-in`, receipt `--dur-3` `--ease-out` after 240ms | the hole and receipt appear with a 200ms fade |
| Status roll | the week's status changes | the status words roll up to the new words (`roll()`) | 280ms, `--ease-out` | swapped at once |
| Count settle | the bake list's count changes | the number counts from the old value to the new | `--dur-4`, `--ease-out` | swapped at once |
| Selection glide | a segmented choice changes | the indicator slides to the new choice (`glide()`) | 340ms, `--ease-out` | moves at once |
| Sheet | a write starts | the sheet rises from the bottom; the backdrop fades | `--dur-3` up, `--dur-2` down | fade only |
| Page change | a new route | the new page eases in 8px | `--dur-3`, `--ease-out` | fade only |

## Imagery

Three photographs by Evans Joel on Pexels, from one shoot, listed in `photos.json` and fetched by the "Fetch photos" workflow into `public/photos/` (AVIF and WebP at 640, 1024 and 1600px, with a blurred placeholder):

- **loaf-top** (Pexels 37703623): a round loaf from above. It lies under the punch card and shows only through the punched slots. It is the LCP image on the home page and the social image.
- **loaf-angle** (Pexels 37703579): the same loaf at an angle, for the bakery page's head on desktop and the broken-link page.
- **crumb** (Pexels 37703582): the crumb, graded dark, behind the baker's count. Its top-left corner is white, so it is cropped from the right.

Credits are in `public/photos/CREDITS.md` and the footer.

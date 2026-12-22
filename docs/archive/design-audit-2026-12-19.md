# Design audit, 19 Dec 2026

An honest look at the three newest live sites, Sign Off (16 Dec), Open Books (17 Dec) and Reserved (18 Dec), against what a top product design studio would ship. Judged from the live sites on a phone (500px) and desktop (1280px), and their review screenshots. Fair Shake (16 Dec) and the earlier sites share every problem below.

## The headline

**Fourteen sites, one template.** Every site is the same page with a different font and accent: an uppercase eyebrow, a serif headline, a 40 to 60 word paragraph, two pill buttons, a screenshot of the site shrunk into a phone frame, four equal bordered cards, a two-column "How it works", a footnote. Nothing moves, there isn't one photograph across fourteen sites, and the palette is always one accent on cream. The recipe asked for "a look" and got a colour and a font; nothing asked for a concept, a composition, imagery or motion, so none was made.

## What a studio would ship that we don't

| Area | What the sites do | What a studio does | Worst example |
|---|---|---|---|
| **Concept** | A "look" named after a material ("linen and wine", "the budget book", "press proof") that shows up only as a colour and a font | An idea about the subject that decides layout, imagery, type and motion together | Reserved: a restaurant product with no restaurant in it |
| **First screen** | The same stack on every site, 60 to 80 words above the fold on a phone, a framed screenshot of itself | One dominant element (a photograph, the live product, a number), under 30 words, the action in reach | Open Books: three bullet paragraphs before the first button |
| **Imagery** | None. The only pictures are screenshots of the site inside the site | Art-directed photography or illustration that sets the mood and explains the subject | Reserved: food and dining rooms are the most photographed subjects there are |
| **Motion** | None on load; screens rebuild their whole DOM on each tap, so nothing can animate; a sheet that slides up | Choreographed entrance, scroll reveals, transitions between states, a signature moment | Reserved: booking a table, the product's best moment, swaps one screen for another in a single frame |
| **Typography** | One serif display at 2.2 times body size, headings all alike, eyebrows on everything | A dramatic scale (4 times body on desktop), tight display tracking, italics, small caps, figures used deliberately | Sign Off: headline, section titles and card titles barely differ |
| **Colour** | One saturated accent on a cream page, everywhere, in light and dark | Tonal ramps, dark moments, a photo grade, a lit dark mode | All three: wine, green and magenta on the same cream |
| **Layout rhythm** | Sections of equal weight, equal bordered cards, a centred column with a phone mock on desktop | Dense and open sections alternating, full-bleed bands, a grid broken on purpose | Reserved desktop: four equal cards under a two-column hero |
| **Components** | Outlined pills as the default secondary button and chip on every screen; 1.5px borders on everything; the browser's blue focus ring in a wine palette | One confident primary, a quiet secondary, selection that moves, focus rings designed in the palette | Reserved: party, day and time are three rows of identical outlined pills |
| **Sample banners** | A tinted banner and a row of step chips above the product, pushing it down a third of the screen | Sample controls tucked into a bar that doesn't compete with the product | Reserved and Sign Off on a phone |

## Site by site

**Reserved (18 Dec).** The weakest gap between subject and design: restaurant booking is a category led by photography (Resy, Tock, OpenTable), and Reserved has none. The guest page opens with the sample banner, a name in serif and three lines of rules before the form; the form is three rows of identical pills; the Book button is the only thing with weight. Booking a table, the moment that should feel like being handed a reservation card, is an instant screen swap. Tonight's plan for the restaurant is the strongest screen (a real timeline of tables), but its bars appear all at once and the now line doesn't move.

**Open Books (17 Dec).** The idea, public money you can watch drain line by line, wants data art: lines that empty, a ledger that fills. It shows grey progress bars and a long paragraph in a tinted alert box. The desktop fund page is a two-column form layout with a floating pill at the bottom.

**Sign Off (16 Dec).** The most characterful of the three (crop marks, CMYK rule, a magenta stamp idea), but the screens are still the stack: a bordered demo panel, a chip pair, a big headline, a bordered checklist card, a blurred preview, a pill. The "press proof" concept never reaches the layout or the motion (a proof could slide out of a printer, a stamp could land).

## What changes

The recipe now has a design standard ([design-standard.md](design-standard.md)) and an eighth gate that a separate design reviewer judges and can fail on design alone. Reserved is rebuilt to it as the worked example.

# The design standard

How every daily site is designed, from 19 Dec 2026. It sits beside [RECIPE.md](../RECIPE.md): the recipe decides whether a product is worth building and built well; this file decides whether it **looks and moves like a professional design studio made it**. Gate 8 in the recipe holds a site to it, and a separate design reviewer can fail a site on design alone.

Why it exists: the [audit of 19 Dec 2026](design-audit-2026-12-19.md) found that fourteen sites in a row were one template wearing different fonts. Same first screen, no photography, no motion, one accent on cream. Every site passed its checks and still looked like nobody designed it. The owner's words:

> We're super lacking in design here. The agents are not producing anything nearly like what I would expect good design to be. We should think like pro designers here - use motion design, stock images, professional design philosophy at all turns.

The bar: **put the site next to the product pages of Resy, Linear, Airbnb, Stripe, Monzo or Arc. If it looks like a weaker cousin, it fails.**

---

## 1. The process: seven artefacts, in order

A studio never opens the code editor first. Each step below leaves an artefact in the app's `DESIGN.md` (CI checks the headings) before the next begins. Do them in this order; each takes 15 to 45 minutes and the whole is worth it.

### 1.1 Design brief (`## Design brief`)
Written before anything is drawn, half a page:
- **Audience and moment:** who opens this, where, holding what, in what mood. ("A guest on their sofa on Thursday night, phone in one hand, deciding where to eat on Saturday.")
- **The job of the first screen:** the one thing a stranger must feel and do in five seconds.
- **Three brand words** and, for each, what it rules out ("Warm, not cosy-twee"; "Assured, not corporate").
- **Anti-goals:** what this must not look like, naming the daily sites and generic patterns it must not resemble.
- **Success test:** the named product it should sit beside without embarrassment.

### 1.2 References and moodboard (`## References`)
At least **six visual references** beyond gate 4's three phone apps, each with a link and the specific thing taken (a grid, a type treatment, a photo grade, a transition). Draw from the best of the field, not from other AI-made sites:
- product sites: Linear, Stripe, Vercel, Arc, Raycast, Things, Monzo, Mercury, Airbnb, Resy, Tock, Apple product pages;
- studios and galleries: Pentagram, Collins, Koto, Instrument, Locomotive, Godly, Awwwards Sites of the Day, Siteinspire, Mobbin (for app screens);
- editorial and print: magazine spreads, menus, posters, type specimens that fit the subject.
Save screenshots in the session's working folder (not the repo: they are other people's work). Under the list, one paragraph: **what the references agree on**, which becomes the art direction.

### 1.3 Art direction (`## Art direction`)
One page that a second designer could execute without asking:
- **Concept:** a name and two sentences. It must be an idea about the subject, not a colour ("The pass: the shelf where finished plates wait for a server", not "warm and modern").
- **Composition idea:** how the screens are built: full-bleed photography with type set over it, an editorial split, a big-number dashboard, a single object centre stage. Name the one layout move that makes it ownable.
- **Type:** a display face with character and a workhorse, with the reason for each, the scale (see 2.2) and three typographic details (italics for emphasis, small caps for labels, oldstyle or tabular figures, optical sizes, tight display tracking).
- **Colour story:** a tonal ramp per hue, not a single accent; where the dark moments are; how dark mode is lit.
- **Imagery direction:** subject, light, grade, crop and what is never shown (section 4).
- **Motion personality:** three adjectives and the curve that expresses them (section 3).
- **Texture and detail:** grain, rules, hairlines, numerals, iconography style.

### 1.4 Design system (`## Design system`, and `src/tokens.css`)
Tokens before components; the recipe's colour token names still apply. On top of them, section 2's rules.

### 1.5 Key screens first (`## Key screens`)
Compose the **first screen on a phone and on desktop** and the product's **signature moment** in full fidelity before building anything else. Build them, screenshot them, critique them against the references in writing (what's weaker, what to change), change them. Only then build the rest of the product in the same language.

### 1.6 Motion spec (`## Motion`)
A table of every motion in the product (section 3), with trigger, property, duration, curve and the reduced-motion fallback.

### 1.7 Design review (`## Design review` in `REVIEW.md`)
A separate reviewer, never the builder, judges the live site against this file (section 6). Its verdict decides gate 8.

---

## 2. Visual rules

These are the floor, not the target. A site that meets every rule can still fail the review for having no idea.

### 2.1 Composition
- **The first screen is a composition, not a stack.** Banned as the first screen on any size: the pattern every earlier site used (an uppercase eyebrow, a serif headline, a paragraph of 40+ words, two pill buttons, then a screenshot in a phone frame). Lead with one dominant element: a full-bleed photograph, a large live product surface, a single huge number, an object.
- **At most 30 words above the fold on a phone**, headline included. Detail goes lower, where people who want it scroll.
- **Rhythm:** alternate dense and open sections; at least one full-bleed moment (edge-to-edge photo or colour band) per page; vary section layouts (no three sections in a row with the same structure).
- **No equal-card grids for value propositions.** Four identical bordered cards with a bold first sentence is the template look. Use a numbered editorial list, a split with an image, a large statement with supporting lines, or show the product doing the thing.
- **Grid:** a 4-column phone grid with 20 to 24px margins; a 12-column desktop grid, max content 1200 to 1320px; text measures 45 to 75 characters; align to the grid, and break it once, on purpose.
- **Whitespace is a material:** section padding at least 64px on phone and 120px on desktop for open sections.

### 2.2 Typography
- A **modular scale of at least 1.25** (1.333 recommended) with fluid `clamp()` sizes. The display size on desktop is **at least 4 times the body size** (a 16px body and a 64px+ headline); on a phone at least 2.5 times.
- Display set tight (`letter-spacing` −0.02 to −0.04em, line-height 0.95 to 1.1); body at 1.5 to 1.6; labels in small caps or a mono at +0.04 to +0.08em.
- Use the faces' features: `font-optical-sizing`, `font-variant-numeric: tabular-nums` for money and times, real italics, `text-wrap: balance` on headings and `text-wrap: pretty` on paragraphs.
- Two families at most, from `@fontsource`, self-hosted, only the weights used. Never Unbounded. Never a face an earlier site used as its display face (README "Look" column).

### 2.3 Colour and tone
- Each hue is a **ramp** (at least five steps in OKLCH), not a single swatch. Plan where the page goes dark: a dark band, a dark hero, a photo graded dark.
- No more than one saturated accent; neutrals carry the page. A page that is cream plus one accent everywhere fails ("one accent on cream" was 14 sites in a row).
- Dark mode is **lit**, not inverted: photos keep their grade, surfaces step up in lightness, the accent is re-tuned for the dark ground.
- Focus rings are designed in the palette, never the browser's blue.

### 2.4 Components
- Buttons: one primary style with real weight (a filled shape with a confident label), one secondary; no outlined pill as a default secondary on every screen. Pressed state scales to 0.97; hover lifts or shifts tone.
- Chips and selectors show selection with motion (a sliding indicator or a fill that grows), not only a colour swap.
- Cards are the exception: separation by space, rules and tone first. Never a card inside a card.
- Icons drawn in one style at one stroke weight, or none. No emoji as UI.

### 2.5 Stock AI design habits (banned)

The owner, 19 Dec 2026: "all of this stock ai randomly italicized text is not it", and "same with mini eyebrows and all of those ai tells, we need to be innovative and bold". These are the moves a generator reaches for when it has no idea of its own. Each one makes a page read as machine-made at a glance, however well it's built. None may appear unless the art direction names it and gives a reason that comes from the subject, not from taste.

- **Italic or coloured emphasis inside a headline.** The roman line that turns italic halfway ("Every table, *its own conversation.*"), or one word set in the accent colour. Italic is for what italic means in writing: a title, a quoted line, a foreign word, a voice (a guest's lines in a transcript). Never for decoration.
- **The two-beat headline.** "Pick a time. That's the booking." "Plans change. Just say so." "X, without the Y." "Not X. Y." Write a headline that says one thing plainly.
- **Eyebrows.** No small label above a heading, ever: not "FOR GUESTS" over a section, not the area over a restaurant's name, not the brand over a ticket (the owner, 19 Dec: "same with mini eyebrows"). If the reader needs the fact, it goes in a sentence under the heading. Labels set in tiny spaced capitals anywhere are the same habit: form labels and section labels are sentence case.
- **The section kit.** Eyebrow, headline, two or three lines of text and a picture in a two-column split, repeated down the page. Every section is composed for what it shows; no two in a row share a structure.
- **Decorative numbering.** "01 02 03 04" in front of items whose order doesn't matter. Number steps, never promises.
- **The tilted device.** A product screenshot rotated a few degrees with a big soft shadow. Show the product flat, live where possible, or as an object in a real scene.
- **The default "premium" pairing used as the idea.** A high-contrast serif display (Cormorant, Playfair, Fraunces) over a neutral grotesk, chosen because it reads as "luxury". A pairing has to come from the references and the subject.
- **Glow and glass.** Gradient text, blurred colour blobs, glassmorphism panels, purple-to-blue gradients, sparkle or emoji icons.
- **Copy tells.** Em dashes as rhythm; "seamless", "effortless", "elevate", "unlock", "experience"; three adjectives in a row; a closing line that restates the headline.
- **Filler furniture.** A vertical "Scroll" hint, stat rows with invented numbers, "Trusted by" logo rows, a pill badge saying "New".

The design reviewer checks this list screen by screen (hard fail 8).

### 2.6 Be bold

Removing habits only gets a site to neutral. Each site also needs **one bold move**: a thing a designer would screenshot and send to a friend, that only this product could make, drawn from its subject rather than from a trend. Reserved's is the night's book drawn as a poster across the whole page; others might be a live object you play with on the first screen, a scale shift no template would dare, type used as the picture, or a transition that tells the product's story. Write it in DESIGN.md "Art direction" as **"The bold move:"** with why it comes from the subject, and build it before anything else on the page. Safe is a fail: the reviewer scores distinctiveness by whether the bold move exists and lands.

---

## 3. Motion

Motion is how a product feels alive and how it explains change. Every site has it, designed and specified, in four layers.

| Layer | What it does | The bar |
|---|---|---|
| **Entrance choreography** | The first screen assembles in a considered order on load: photograph settles, headline rises line by line, supporting content and the primary action follow | Staggered 40 to 80ms, total under 900ms, never blocks interaction, plays once per load |
| **Scroll reveals** | Sections and items ease in as they enter the viewport; photographs drift slowly (parallax of 5 to 10%) | `IntersectionObserver` or `animation-timeline: view()`, 16 to 24px rise with opacity, once only |
| **State transitions** | Route changes cross-fade or slide (View Transitions API where supported); lists add and remove with height and opacity; sheets rise and fall | Nothing appears or vanishes in one frame when it could transition |
| **Micro-interactions and the signature moment** | Press feedback, selection indicators that slide, numbers that roll, a confirmation that lands with weight (a stamp, a check that draws, a ticket that prints) | Feedback within 100ms; the signature moment is the most memorable 600ms in the product |

### Rules
- **Tokens:** durations `--dur-1` 120ms (presses), `--dur-2` 200ms (small state), `--dur-3` 320ms (sheets, cards), `--dur-4` 560ms (entrances), `--dur-5` 900ms+ (photo settle); curves `--ease-out` `cubic-bezier(0.16, 1, 0.3, 1)` for entrances, `--ease-in-out` `cubic-bezier(0.65, 0, 0.35, 1)` for moves, `--ease-in` `cubic-bezier(0.4, 0, 1, 1)` for exits (shorter than entrances), and a spring (`linear()` easing) for selections.
- Animate `transform`, `opacity`, `clip-path` and `filter` only; never `transition: all`; never from `scale(0)`.
- **No full re-render on the main interactions.** A screen that rebuilds its whole DOM on every tap can't animate anything (Reserved 1.1 did). Update in place, or key the elements and run a FLIP so selections and list changes move instead of jumping.
- **Reduced motion:** under `prefers-reduced-motion: reduce`, entrances, parallax and movement are removed; short opacity fades (under 200ms) may stay. Test both.
- No animation on actions repeated many times a minute, on typing, or that delays reading. Motion never costs layout shift.
- **Evidence:** CI captures a motion filmstrip (frames at 0, 150, 300, 600 and 1200ms after load, motion on) for every `quality.json` state marked `"motion": true`, and the design reviewer judges it. The live review checks the signature moment by hand.

---

## 4. Imagery: photography and illustration

Every site uses real imagery where the subject has a visual world: food, places, people at work, objects, materials. A site with no photograph or commissioned-quality illustration fails gate 8 unless the art direction gives a reason that the reviewer accepts (a pure data tool may be all type and charts, and then the charts are the imagery).

### Where photos come from
- **Licensed free stock only:** [Pexels](https://www.pexels.com/license/) and [Unsplash](https://unsplash.com/license). Both allow free commercial use and editing without attribution; we credit anyway. Never Google Images, Pinterest, another product's site or anything without a clear licence. Never AI-generated images presented as real photographs of real places, food or people.
- **Not allowed under those licences, so never:** showing an identifiable person in a negative light, implying a person or brand endorses the product, using a photo as a logo or trademark, or redistributing photos as a stock library. Avoid recognisable faces, logos and shop signs altogether; prefer hands, objects, spaces and details.
- **Getting them:** the cloud computer can't reach the stock sites, so the session browser is used to choose and the **"Fetch photos" workflow** downloads them. List each photo in `apps/<dir>/photos.json` (name, source, id, page, photographer, profile, licence link, alt text, where it's used and why, focal point, widths) and push: the workflow fetches by id from the source's own image host, encodes AVIF and WebP at 640, 1024, 1600 and 2400px wide with a blurred 24px placeholder and the dominant colour, writes `src/photos.gen.json`, and commits it all back to the branch. `git pull` before pushing again.

### Art-directing them
- **One shoot, one grade.** Pick photos that look like one photographer took them on one day: same light (all night-time and warm, or all daylight and cool), same depth of field, compatible palettes. Two images from the same photographer's set are worth more than two better images that don't belong together.
- **Crop for the phone first.** A landscape hero cropped to a phone shows a sliver; choose a tall image or a focal point (`object-position`) per breakpoint, or a tall companion image from the same set.
- **Grade in CSS, not by hand:** a scrim (gradient overlay) for text contrast that still meets 4.5:1, and an optional unified tone (duotone, slight warm or cool cast, grain) so stock looks like a commission.
- **Never decorative filler:** each image says something about the subject or the moment. "A laptop on a desk" and "people pointing at a screen" fail.

### Shipping them
- `<picture>` with AVIF and WebP `srcset` and `sizes`; width and height (or `aspect-ratio`) set; the blurred placeholder and dominant colour painted first; `fetchpriority="high"` and no lazy loading on the LCP image, `loading="lazy"` and `decoding="async"` on the rest.
- **Budget:** the LCP photo at most 180 KiB on a phone; all images on the first screen at most 350 KiB; LCP under 2.5s on a throttled 4G phone.
- **Alt text** describes what's in the picture in plain words; purely atmospheric images behind text get `alt=""` and the words carry the meaning.
- **Credits:** `public/photos/CREDITS.md` lists each file, its page and photographer, and the licence; the site's footer credits the photographers in one line.

### Illustration
When the subject is abstract (money, time, governance), commission-quality illustration or data art replaces photography: one style, drawn in SVG to the art direction, animated where it explains something. Clip art, stock icon packs used as illustration and generic "blob people" fail.

---

## 5. Product screenshots inside the page

Gate 6 still asks for a hero screenshot of the real product on the first screen or right after it. Present it as design, not as proof: crisp (2x), cropped to the moment that matters, shown on a ground that belongs to the art direction (over the photograph, in a tilted stack, on a coloured plane), with a subtle entrance. A whole phone screenshot shrunk into a grey frame is the template look.

---

## 6. Gate 8: the design review

A **separate design reviewer**, a fresh general-purpose subagent that has not seen the build, judges the live site from the phone and desktop screenshots, the motion filmstrips, `DESIGN.md`'s brief, references and art direction, and the reference screenshots. The prompt is in [`review-prompt.md`](review-prompt.md) ("Design review prompt"). It scores eight criteria from 1 to 5:

| Criterion | 5 looks like | 3 looks like |
|---|---|---|
| Concept and art direction | An ownable idea you can see in every screen | A colour and a font |
| Composition and layout | Editorial rhythm, a dominant element per screen, full-bleed moments | Stacked sections, equal cards |
| Typography | Dramatic, well-crafted scale; details used | Correct but flat |
| Colour and tone | Tonal range, a designed dark mode | One accent on a neutral page |
| Imagery | Art-directed, consistent, cropped for the phone | Missing, or stock that looks like stock |
| Motion | Choreographed, purposeful, a memorable signature moment | Hover states and a sheet that slides |
| Craft and polish | Every state designed; nothing default | Mostly fine; some defaults show |
| Distinctiveness | Couldn't be mistaken for another daily site or a template | Could swap logos with an earlier site |

**Passes when** every criterion scores 4 or more **and** no hard fail applies. **Hard fails,** any one fails gate 8 whatever the scores:
1. The banned first screen (2.1), or 30+ words above the fold on a phone.
2. No photography or illustration without an accepted reason (section 4).
3. Nothing animates on load or on the main interaction, or the main interaction rebuilds the screen without a transition.
4. A value section of equal bordered cards.
5. One accent on cream, again.
6. Stock photos that don't belong together, or a crop that shows a sliver on the phone.
7. A screen the reviewer would call "a template" or "generic".
8. Any stock AI design habit from 2.5, on any screen, without the art direction's stated reason.

The design reviewer can fail a site on design alone, even when every other gate passes. Fix what it names and review again, up to three rounds; the verdicts go in `REVIEW.md` under "Design review", newest first, never edited.

---

## 7. What CI checks (evidence only)

`tools/quality/recipe-check.mjs` fails a site dated 19 Dec 2026 or later, or any older site whose `DESIGN.md` has a "Design brief" (one being rebuilt), when:
- `DESIGN.md` lacks "Design brief", "References" (six or more links), "Art direction", "Design system", "Key screens", "Motion" or "Imagery";
- `photos.json` is missing, has fewer than two photos, or an entry lacks its photographer, page, licence link or alt text, or names a source other than Pexels or Unsplash; `public/photos/CREDITS.md` is missing; the photos aren't used in `src/`;
- `src/tokens.css` has no motion tokens (`--dur-` and `--ease-`), or `src/` has no `prefers-reduced-motion` handling or no entrance animation;
- `REVIEW.md` has no "Design review", or the newest one's verdict isn't "Verdict: pass", or a design score is under 4.

`tools/quality/check.mjs` adds the motion filmstrips. Green still means only that the evidence exists: the design reviewer decides.

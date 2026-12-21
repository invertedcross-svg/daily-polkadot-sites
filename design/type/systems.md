# Worked type systems

Twelve type systems for a 390 px phone with 24 px side padding. Copy the structure (scale, contrast, the one bold decision), then change the fonts: each display face here can be used by one site only.

1. Take the system whose type axis value matches yours, or the nearest one.
2. Swap in a display face with an empty `used_by` from `library.json`. Keep the text face if it suits.
3. Set the sizes again for the new face. Widths differ, so measure the longest real word at 390 px.
4. Copy the sizes you settle on into `sizes` in `direction.json`.

No system covers grotesque, geometric, humanist, rounded, light, comic or system. Start those from the nearest structure.

**Status.** Systems 2 to 8 and 10 to 12 were rendered at 390 px with the real fonts. System 1 was rendered only at its default width: its 50% and 200% widths are not verified. System 9 was not rendered. System 4 was rendered from the full upstream file, not the npm file it names now. Weights above 400 in Familjen Grotesk, National Park, Golos Text, Atkinson Hyperlegible Next and Special Gothic are not verified.

## Setup

- npm fonts: install the exact version in `library.json` and import the package's CSS. A `get.css` value names the file to import (for example `standard.css`).
- Variable packages name the family with a suffix: `"Science Gothic Variable"`.
- `url` fonts (Alegreya, Ysabeau here): `fetch.mjs` writes the faces, fallbacks and a `--font-<name>` variable to `src/fonts.gen.css`.

```css
html { font-synthesis: none; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
p { text-wrap: pretty; }
h1, h2 { text-wrap: balance; }
```

## 1. One family, width carries rank (variable)

Race timer, league table. Three rows share one size, so the podium reads by width alone.
Fonts: Science Gothic (`standard.css`). Sizes: 14, 16, 24, 72.

```css
body    { font: 400 1rem/1.4 "Science Gothic Variable", sans-serif; font-stretch: 75%; }
.time   { font-size: 4.5rem; line-height: .9; font-weight: 700; font-stretch: 50%; letter-spacing: -.01em; font-variant-numeric: tabular-nums; }
.first  { font-size: 1.5rem; line-height: 1.1; font-weight: 800; font-stretch: 200%; }
.second { font-size: 1.5rem; line-height: 1.1; font-weight: 600; font-stretch: 125%; }
.rest   { font-size: 1.5rem; line-height: 1.1; font-weight: 400; font-stretch: 50%; }
.note   { font-size: .875rem; line-height: 1.35; font-stretch: 100%; letter-spacing: .01em; }
```

Long names overflow at 200%. Measure, then step the width down to the largest value that fits.

## 2. One mono that reads as print (serif)

Chess clock, setlist. A high-contrast mono looks printed, not like a terminal.
Fonts: Xanh Mono (400 and 400 italic). Sizes: 16, 18, 36, 80.

```css
body   { font: 400 1.125rem/1.45 "Xanh Mono", monospace; max-width: 38ch; }
.clock { font-size: 5rem; line-height: .95; letter-spacing: -.03em; }
.move  { font-size: 2.25rem; line-height: 1.05; font-style: italic; letter-spacing: -.02em; }
.note  { font-size: 1rem; }
.row   { display: grid; grid-template-columns: 4ch 8ch 8ch; column-gap: 2ch; }
```

Align everything to `ch`, because every glyph is .5em wide. Italic does the work of a second family. There is no bold.

## 3. Compressed caps over a book serif (condensed)

Theater or fixtures listing. The caps are the picture.
Fonts: Six Caps, Alegreya. Sizes: 19, 172.

```css
.title { font: 400 clamp(8rem, 44vw, 14rem)/.94 "Six Caps", sans-serif; text-transform: uppercase; letter-spacing: .012em; }
body   { font: 400 1.1875rem/1.42 var(--font-alegreya); font-variant-numeric: oldstyle-nums proportional-nums; max-width: 34em; }
.when  { font-variant-caps: all-small-caps; letter-spacing: .06em; }
.price { font-variant-numeric: lining-nums tabular-nums; }
```

There is no middle size: small caps carry the second level. Break the title by hand.

## 4. One text serif, extreme scale (serif)

Medicine reminder. The dose is the page.
Fonts: Source Serif 4 (`standard.css`, for its optical sizes). Sizes: 15, 18, 203.

```css
body  { font: 400 1.125rem/1.45 "Source Serif 4 Variable", serif; font-optical-sizing: auto; }
.dose { font-size: clamp(9rem, 52vw, 16rem); line-height: .74; font-weight: 300; letter-spacing: -.045em; }
.dose + p { font-size: 1.125rem; font-weight: 600; margin-top: 1.5rem; }
.fine { font-size: .9375rem; }
```

Nothing sits between 18 and 203. Weight drops as size grows, because stems thicken with scale.

## 5. Pixel face with a plain sans (bitmap)

Arcade bracket.
Fonts: Jersey 25, Inria Sans. Sizes: 15, 17, 41, 205.

```css
.score { font: 400 205px/.72 "Jersey 25", monospace; font-variant-numeric: tabular-nums; }
.name  { font: 400 41px/1 "Jersey 25", monospace; }
body   { font: 400 1.0625rem/1.45 "Inria Sans", sans-serif; }
.meta  { font-size: .9375rem; line-height: 1.4; }
```

Jersey 25 has 41 modules per em, so set it only at 41, 82, 123, 164 or 205 px: other sizes blur the pixels. No `clamp()`, no tracking, no sentences.

## 6. Blackletter name over a grotesque (lettering)

Pub quiz, tap list.
Fonts: UnifrakturCook, Familjen Grotesk. Sizes: 18, 28, 98.

```css
.name { font: 700 clamp(4.5rem, 25vw, 8rem)/.82 "UnifrakturCook", serif; }
body  { font: 400 1.125rem/1.42 "Familjen Grotesk Variable", sans-serif; }
.tap  { font-size: 1.75rem; line-height: 1.1; font-weight: 700; letter-spacing: -.015em; }
.abv  { font-variant-numeric: tabular-nums; }
```

Set blackletter in mixed case, because its capitals are unreadable in a row. Use it once, on the name. Everything people act on is in the grotesque.

## 7. Fat numerals with a trail-sign sans (slab)

Market price board.
Fonts: Ultra, National Park. Sizes: 18, 32, 59, 140.

```css
.price     { font: 400 clamp(6rem, 36vw, 10rem)/.8 "Ultra", serif; letter-spacing: -.02em; }
.price sup { font-size: .42em; line-height: 0; vertical-align: .82em; letter-spacing: 0; }
body       { font: 400 1.125rem/1.4 "National Park Variable", sans-serif; }
.item      { font-size: 2rem; line-height: 1.05; font-weight: 700; letter-spacing: -.02em; }
.unit      { font-variant-numeric: tabular-nums; }
```

The currency mark and cents hang from the top, like a painted ticket. Give the full price once in an `aria-label`.

## 8. Inscription capitals over a serifless Garamond (serif)

City-walls walk, night-sky guide.
Fonts: Forum, Ysabeau. Sizes: 19, 64.

```css
.place { font: 400 clamp(3rem, 16.5vw, 5.5rem)/.98 "Forum", serif; text-transform: uppercase; letter-spacing: .03em; margin-left: -.04em; }
body   { font: 440 1.1875rem/1.45 var(--font-ysabeau); font-variant-numeric: oldstyle-nums; }
.leg   { font-variant-caps: all-small-caps; font-weight: 600; letter-spacing: .07em; }
.num   { font-variant-numeric: lining-nums tabular-nums; }
```

Roman capitals take positive tracking. Body weight is 440, because Ysabeau runs light on phones.

## 9. Narrow headline serif over a compact sans (narrow)

One-dish restaurant. Not rendered: check the size, leading and weight on a phone.
Fonts: Imbue (`standard.css`, for its optical sizes), Golos Text. Sizes: 16, 20, 86.

```css
.dish { font: 500 clamp(4rem, 22vw, 7.5rem)/.9 "Imbue Variable", serif; font-optical-sizing: auto; letter-spacing: -.02em; }
body  { font: 400 1rem/1.5 "Golos Text Variable", sans-serif; }
.call { font-size: 1.25rem; line-height: 1.25; font-weight: 600; letter-spacing: -.01em; }
.cost { font-variant-numeric: tabular-nums; }
```

A narrow face lets a long dish name stay large on one or two lines.

## 10. School handwriting with a low-vision sans (lettering)

Letter tracing, spelling.
Fonts: Playwrite GB S, Atkinson Hyperlegible Next. Sizes: 19, 24, 82.

```css
.word { font: 400 clamp(4rem, 21vw, 7rem)/1.35 "Playwrite GB S", cursive; letter-spacing: 0; }
body  { font: 400 1.1875rem/1.5 "Atkinson Hyperlegible Next Variable", sans-serif; }
.ask  { font-size: 1.5rem; line-height: 1.25; font-weight: 700; letter-spacing: -.01em; }
```

Keep script line height above 1.3, because its extenders are long. Keep tracking at 0, because spacing breaks the joins.

## 11. One serif at three levels of decay (serif)

Records request, archive. The erosion is the illustration.
Fonts: Redaction, Redaction 35, Redaction 70. Sizes: 16, 18, 36, 156.

```css
.count { font: 400 clamp(7rem, 40vw, 12rem)/.8 "Redaction 70", serif; letter-spacing: -.04em; }
.head  { font: 400 2.25rem/1.05 "Redaction 35", serif; letter-spacing: -.015em; }
body   { font: 400 1.125rem/1.45 "Redaction", serif; }
.ref   { font-size: 1rem; }
```

Erosion rises with size, so the coarse cut appears only where its pixels are large enough to look intended.

## 12. Four letters wide (wide)

Gig countdown, match day. Short words stacked three deep become the image.
Fonts: BBH Bartle, Special Gothic (`standard.css`). Sizes: 17, 28, 66.

```css
.stack { font: 400 clamp(3.25rem, 17vw, 7rem)/.8 "BBH Bartle", sans-serif; text-transform: uppercase; letter-spacing: -.02em; margin-left: -.03em; }
body   { font: 400 1.0625rem/1.42 "Special Gothic Variable", sans-serif; }
.where { font-size: 1.75rem; line-height: 1.08; font-weight: 700; font-stretch: 75%; }
```

Words over 5 letters do not fit this face on a phone. Choose words for the width, or choose another system.

# Type rules

Read once, when you set type for a new product. Sizes are CSS px at a 390 px wide phone. `code` at the end of a line is the rule id `tools/quality/type.mjs` reports. "By eye" means no script checks it: look at the screenshot. Limits the script uses are in `design/budgets.json`.

## Start with this

```css
html { font-synthesis: none; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
p { text-wrap: pretty; }
h1, h2, h3 { text-wrap: balance; }
button, input, select, textarea { font: inherit; }
```

`font-synthesis: none` makes a missing bold or italic show as plain, so you see it. Put every `@import` above every other rule: an `@import` after an `@font-face` is ignored and the font never loads.

## Measure and leading

- Running text is 45 to 75 characters a line, 35 to 50 on a phone, never under 28. `measure`
- Cap the column in `em` or `ch` (`max-width: 34em`), so it holds when text size changes. By eye
- Body `line-height` follows the measure: 1.35 to 1.45 at 35 to 45 characters, 1.5 to 1.6 at 60 to 80. `body-leading`. Mono, wide and large x-height faces take 0.05 to 0.1 more, by eye.
- Leading falls as size rises: 1.2 at 24 px, 1.1 at 32 px. `heading-leading`
- At 40 px and up: 1.05, then 0.85 to 0.95 above 64 px. `display-leading`
- Mixed case stops at 0.85 and all caps at 0.78, or descenders hit the next line. Check each face: some collide sooner. `tight-leading`
- New font, new numbers: reset size, measure and leading together. By eye

## Tracking (`letter-spacing`, always in `em`)

- Running text at 14 to 23 px: 0. `body-tracking`
- Caps and small caps below 24 px: 0.05 to 0.12em. Above 48 px: 0.03em at most. `caps-tracking`
- Large mixed case: -0.01em at 28 px, -0.02em at 40 px, -0.03em above 80 px. Never positive at 40 px and up. The exception is a heavy face drawn tight (weight 800 and up: comic, poster, compressed): look at its largest setting at twice the size and, where two letters fuse, open it up to +0.05em at most. `display-tracking`
- Stop at -0.045em. Below -0.06em letters touch. `tight-tracking`
- Under 14 px: 0 to 0.03em, never negative. `small-tracking`
- Script, blackletter and pixel faces: 0. Tracking breaks the joins and the grid. `script-tracking`

## Scale

- Use 3 to 5 sizes on a screen. Two is often enough. `too-many-sizes`
- The largest size on the first screen is at least 3 times body, and 5 to 10 times when type is the image. `timid-scale`
- Neighboring sizes differ by a ratio of 1.1 or more. For a smaller step use weight or color. `crowded-scale`
- Leave a gap: from 18 go straight to 72. A middle size weakens both. By eye
- Use only sizes listed in `direction.json`, within 0.5 px. `stray-size`
- For fluid sizes use `clamp()` with a `rem` term, so zoom works. By eye
- A heading differs from body in one or two of: size, weight, caps, face, italic, color. Four is noted. `loud-heading`
- No small caps line above a heading. Work it into the heading or delete it. `kicker`

## Pairing

- Two families at most. A superfamily counts as one, and so does the system font. `too-many-families`
- Load only families listed in `direction.json` `stray-family`, and put every one of them on screen: the largest text of the first screen is in the display face, not a system fallback. `missing-family`
- One family is enough when it has two of: width axis, optical sizes, real italic, 400 points of weight. By eye
- Pair by clear contrast. Two similar grotesques or two similar serifs look like a mistake. Match x-heights with `font-size-adjust`. By eye
- The display face has one job and appears on at most 3 blocks in the first screen. `loud-face`
- At most 3 weights on a screen. `too-many-weights`

## Figures and money

- `font-variant-numeric: tabular-nums` where numbers stack or change: tables, timers, scores, prices. `tabular`
- Right-align a column of amounts, with the same number of decimals in each. `ragged-figures`
- One giant number takes proportional figures. Old-style figures belong in running text only. By eye
- Money: symbol tight to the number. On a display price, symbol and cents at 40 to 45% size, aligned to the cap line, with the plain price in `aria-label`. By eye
- Minus is U+2212, times is U+00D7, a range takes an en dash with no spaces. `number-marks`
- Group long digit strings in fours and track them 0.02 to 0.05em. `long-digits`

## Caps

- All caps for less than one line. `caps-body`
- Use `font-variant-caps` only when the loaded file has real small caps (`smcp`). By eye

## Punctuation

- Curly quotes and apostrophes: U+2018, U+2019, U+201C, U+201D. Straight marks are for feet, inches and code. `straight-quotes`
- No double hyphen and no em dash. Use a period or a comma. `double-hyphen`
- The ellipsis is one character, U+2026. `three-dots`
- No-break space between a number and its unit, and in "8 pm": U+00A0, or U+202F if the font has it. By eye

## Rag and breaks

- Headings of two lines or more: `text-wrap: balance`. At display size, break by hand and by sense: no line ends on "the", "a" or "of". `heading-wrap`
- No last line under 6 characters in running text. By eye
- Left-align running text. Center only one or two lines. `centered-long`
- Never justify on a phone. `justified`

## Optical trimming

- `text-box: trim-both cap alphabetic` on buttons, chips and big numbers, inside `@supports`. Check both renderings. By eye
- Pull large type left by 0.03 to 0.06em so its stem lines up with the text below. Above 24 px, hang opening quotes outside the edge. By eye

## Phone minimums and fit

- Body 16 px or more, 17 to 19 for reading. `body-size`
- Nothing under 12 px. `min-size`
- Button and link text 14 px or more. `tap-size`
- Form fields 16 px or more, or iOS zooms the page. By eye: the page dump does not list field text
- Weight 400 or more below 24 px. On dark grounds, drop weight by 20 to 40 units or use `GRAD` -25 to -50. `thin-small`
- Contrast 4.5:1, or 3:1 at 24 px and up. Over a photo, measure the lightest or darkest spot behind the text by eye. `contrast`
- No text past the edge (`overflow`) and none wider than its box (`clipped`). Test the longest name at 360 px.

## Loading

- Every weight and style in the CSS has a file: `fake-bold`, `fake-italic`, `missing-weight`. Headings default to 700, so set `font-weight: 400` on a one-weight display face.
- Every family named in the CSS loads. `font-not-loaded`
- At most 2 files before first paint and 100 KB in all. Preload only the display face. By eye
- Use `font-display: swap` with a local fallback matched by `size-adjust`, `ascent-override` and `descent-override`: one for Arial or Georgia, one for Roboto or Noto Serif. Name it "<Face> fb". By eye

## Variable axes and very large type

- Set `font-weight` and `font-stretch` directly. Use `font-variation-settings` for custom axes only. Leave `font-optical-sizing: auto`. By eye
- Import the package file that carries the axis (`standard.css` or `full.css`). The default is weight only. By eye
- Fit a word to the column with the width axis first, size second. Never `transform: scaleX`. A one-line headline fills 92 to 100% of the column. By eye
- Let type be the image when the content is one number, one word or a list of names: one face, 8 times body, nothing decorative beside it. Use a photo when people must recognize a place, dish or person. By eye

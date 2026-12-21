# Design system for the daily builds

How a build gets its look, and the files that decide it. The builder reaches these files through `recipe/2-direction.md`. Read this one when a stage sends you here, or when you maintain the menus.

## How it works

1. The builder states one fact about the product and marks which menu entries would be true for it.
2. `tools/design/draw.mjs` deals three directions from the menus with a seeded random draw. It skips whatever recent builds used, by reading the ledger.
3. The builder takes the first direction that holds up, writes it down as a contract (`direction.json`), and builds the first screen only.
4. Scripts measure that screen against the contract and against every earlier build. A fresh critic sees only screenshots.
5. When the product ships, what was measured goes into the ledger, so the next build starts further away.

The menus do not make builds good. The draw, the measurements and the critic do. A menu left unchanged becomes a house style too, so the retro retires and replaces entries.

## Files

| File | What it is | Who reads it |
|---|---|---|
| `layouts.md` | 36 layout systems, A01 to A36 | The draw script. The builder sees the three dealt entries |
| `languages.md` | 30 visual languages, B01 to B30, each with the mediums, grounds, type classes and motions it allows | Same |
| `mediums.md` | How the pixels get made (11 mediums), the web platform baseline, optional sound | The draw script, and the builder in stages 3 and 4 |
| `type/library.json` | 270 font families with license class, type class, where to get the file, and which build used it | The draw script and `tools/fonts/fetch.mjs` |
| `type/rules.md` | Typography rules with numbers. Each has the id `tools/quality/type.mjs` reports | The builder, when setting type and when repairing |
| `type/systems.md` | Worked type systems to adapt. Not every type class has one | The builder, when setting type |
| `type/README.md` | Font licenses, parked fonts, how to add a family | Whoever adds fonts |
| `copy.md` | How the products talk, and the word budgets | The builder, in stage 2 for the voice lines and in stage 5 |
| `budgets.json` | Every number the copy and type checks use | `tools/quality/copy.mjs`, `type.mjs` |
| `motion.md` | The seven motion personalities with numbers | The builder, in stage 2 for the motion sentence and in stages 3 and 4 |
| `assets.md` | Getting photographs, archive images and cut-outs through CI | The builder, when the medium is `photo` or `archive` |
| `tells.md` | The marks of machine-made design, with what to do instead | The builder when repairing a finding; the design critic |
| `ledger.jsonl` | One line per shipped build: its dealt axes and what was measured on its first screen | The draw script and `tools/quality/sameness.mjs` |
| `shots/` | Each build's first phone screen, 390 by 844 | The contact sheet the critics see |

## The axes

A direction is one value on each of eleven axes. A value stays out for the number of builds shown after it has been used, and a new build must differ from each of the last 8 on at least 8 of the 11.

| Axis | Values | Stays out for |
|---|---|---|
| `layout` | A01 to A36 | 12 builds |
| `layout_group` | object, timeplace, board, quantity, sequence, language, surface | 2 |
| `language` | B01 to B30 | 12 |
| `language_kind` | T typographic, D data, I illustration, M modeled, L lens, S screen-native, P public | 2 |
| `medium` | dom, svg, canvas, shader, 3d, sprite, photo, archive, video, map, plates | 1 |
| `ground` | white, coolpale, midtone, saturated, deep, split, scene | 2 |
| `type` | grotesque, geometric, humanist, rounded, condensed, wide, narrow, slab, serif, light, bitmap, comic, lettering, variable, system | 3 |
| `explain` | E1 tool only, E2 sample to alter, E3 plays once, E4 other side, E5 one figure one variable, E6 separate plain page | 2 |
| `motion` | instant, mechanical, spring, continuous, cut, stepped, regroup | 1 |
| `density` | sparse, medium, dense | 0 |
| `hue` | twelve 30-degree sectors of OKLCH hue, for the color that covers the most screen | 2 |

## Ground bands, as measured

`tools/quality/sameness.mjs` reads the color that covers the first phone viewport and names its band in OKLCH (L from 0 to 1). The contract's `ground` axis must match.

| Band | Rule |
|---|---|
| white | L 0.985 or more, C under 0.003. White means white: `#fff` to `#fafafa` |
| coolpale | L 0.89 or more, C from 0.015 to 0.05, hue outside 20 to 150. A pale tint you can see, such as `oklch(0.94 0.03 240)` |
| midtone | L 0.42 to 0.89 with C under 0.10, or L 0.89 or more with C from 0.05 to 0.10 |
| saturated | C 0.10 or more, L above 0.42 |
| deep | L 0.42 or less, and not near-black |
| split | two full fields of different color (read from the contract, not measured) |
| scene | a photo, video, canvas or background image covers 60% or more of the first viewport. A drawing in SVG sits on the page ground and does not make a scene |
| cream (retired) | L 0.89 or more, C from 0.004 to 0.05, hue 20 to 150: warm and sage papers |
| off-white (retired) | L 0.89 or more, C under 0.015, and not white or cream: `#f5f7fa`, `#e5e8ed`, `#f2f2f7` |
| near-black (retired) | L 0.25 or less, C 0.03 or less |

## Retired looks

Two looks made up 16 of the first 16 builds. They are out of the menus, and `tools/quality/tells.mjs` blocks them.

**The paper object on cream.** A cream or off-white ground with a serif display face, and the product dressed as a paper thing: a receipt, ticket, index card, punch card, ledger or form. Its marks: a rotated rubber stamp, dashed "tear here" borders, a typewriter or mono face for garnish, invented print details (serial numbers, "No. 0042", "est."), paper texture, a drop shadow that lifts the sheet.

**The dark poster.** A near-black ground, a photograph across the top with a dark gradient over it, one heavy or condensed sans in white on the photo, and one bright button.

A direction can still use a serif, a photograph or a dark color. What is retired is each combination as a whole.

## Menu format

The draw script parses the menus, so the format is fixed. An entry is a level-2 heading with the id and name, then a flat list of `- key: value` lines with lowercase keys, one line each, no blank lines inside an entry.

- `layouts.md` keys, in order: `group`, `ai`, `principle`, `phone`, `desktop`, `suits`, `wrong for`, `needs`, `study`, `trap`.
- `languages.md` keys: `kind`, `ai`, `mediums`, `grounds`, `type`, `motion`, `look`, `build`, `suits`, `wrong for`, `study`, `trap`.
- `mediums.md` keys: `fits`, `make`, `stack`, `budget`, `fallback`, `test`, `trap`.

`ai` records how often models reach for the entry unprompted (layouts: default, rising, rare; languages: yes, rising, no). `study` holds at most two links, each one opened and confirmed to show what the entry says.

After any edit run `node --test "tools/design/test/*.test.mjs"` and `node tools/design/draw.mjs menu`.

## The ledger

One JSON object per line in `ledger.jsonl`, oldest first. `node tools/quality/sameness.mjs apps/<dir> apps/<dir>/.quality --record` writes it at ship time: the eleven dealt axes from `direction.json`, then `display`, `body`, `ground_hex`, `fact`, `reference`, `shot`, and `measured` (the fingerprint of the first screen, with its silhouette). The 16 builds before 22 Dec 2026 have axis values that start with `x-` or are retired grounds: they were not dealt, and the values describe what they turned out to be.

## Keeping the menus alive

Every tenth build (`recipe/8-retro.md`, step 3): look at the last 16 first screens together, bar whatever three of them share, replace the two entries that produced the weakest builds, tune the limits in `sameness.mjs` with `--pairs`, and top up any type class that `draw.mjs barred` shows with fewer than 3 unused display faces. Changes to menus and limits are proposed in `recipe/proposals.md` and made by the owner.

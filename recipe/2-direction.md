# Stage 2: direction

Time: 45 minutes. No code. You leave with `direction.json`, the design contract the build is held to.

Three ideas do the work. You say what is true of the product, and a script decides what gets built. The design comes from one fact that is true of this product and false of its neighbors, because a category only gives you the category's look. And every build is compared with the ones before it by measurement.

## Steps

1. **Write six facts, keep one.** Answer each in one plain sentence about this product:
   1. What stays constant while other things change? (a total, a room, a deadline)
   2. When does it happen, and does it repeat?
   3. Who can block whom?
   4. Where are people's bodies and hands when they use it?
   5. What physically exists because of it?
   6. What goes wrong most often?

   Run the swap test on each. The neighbor is the thing the person uses today, named in the pitch's "Today" line (the provider's outage map, the payroll app, the worksheet marketplace). Replace the product with it. If the sentence is still true, strike it. "People want to book quickly" survives any swap. "The same hour is worth different things at different tables" does not survive a move to a hair salon. From what remains, keep the one that most changes what the person does next. If two survive and belong together, join them into one sentence. That is the fact.

2. **Name the two reflex looks.** Write the two looks a stranger would guess from the category alone (bakery: wheat and serif; rustic chalkboard). Both are excluded today.

3. **Mark what is eligible.** Run `node tools/design/draw.mjs menu` (or `menu layouts` and `menu languages` if your tool cuts long output short). It prints every layout and visual language in one line each, 66 in all. In `apps/<dir>/eligible.json` mark every one of them `"ok"` or `"no: <reason>"` in 10 words or fewer. The example shows two of each:

   ```json
   {
     "fact": "The same hour is worth different things at different tables.",
     "reflex": ["warm bistro photo with a serif", "calendar grid with green slots"],
     "layouts": { "A01": "ok", "A04": "no: one venue, location is not the question" },
     "languages": { "B01": "ok", "B21": "no: no footage of this venue exists" }
   }
   ```

   There are three reasons to reject, and no others:
   - **False.** The entry's "needs" names data, photos or permissions the product lacks.
   - **Unusable.** The entry's "wrong for" names this product's core task. "Wrong for: long tables" rejects it only if the core task is a long table.
   - **Reflex.** The entry is one of your two reflex looks itself (the map layout, when "a map with pins" is a reflex look).

   Taste is not a reason. Aim for 12 or more of each. The script refuses fewer than 8, and refuses a list with an id missing. Mark with care: after the deal, the lists stand.

4. **Deal.** Run `node tools/design/draw.mjs deal apps/<dir>`. It writes `deal.json` and prints three directions in full: the layout entry, the language entry, the medium entry, the ground and its hue range, font candidates, the motion personality, the density and the explanation pattern. The seed is the folder name, and the script refuses to deal again from changed lists, so the deal stands. The one exception: if it reports slack of 2 or more, your eligible lists were too narrow. Go back to step 3, mark more entries ok, and deal again.

5. **Fuse, in the order dealt.** For direction 1 write three lines:
   - what the fact becomes on screen;
   - what the first thumb movement does;
   - one named real-world reference: a specific object, publication, building, broadcast or sign, with a link. Not an adjective and not another app's landing page. Open the link: the page has to show the thing, not only name it. The dealt entry's own "study" link may be the reference when it shows something from this product's world.

   Take the first direction where all three lines are concrete and true. A direction may be vetoed only for a false claim, an impossible asset, or a task that becomes slower than a plain form. A dealt entry's "trap" line is a test: failing it is a false claim. Keep each veto as `{ "direction": 1, "reason": "impossible asset: ..." }` for the `vetoed` list in step 6. The reason starts with exactly one of `false claim:`, `impossible asset:` or `slower than a form:`. Do not rank the three and do not take the one you like best.

   The dealt parts will sometimes pull against each other. That is intended: it is where an unfamiliar design comes from, and it is not a veto. Settle it in this order:
   - Density decides how much is on screen. A layout that describes 16 rows, dealt with "sparse", shows the few rows that matter.
   - The layout decides where things sit and what stays fixed. Its counts and its example controls are examples: put this product's own actions where the entry puts its own.
   - The language decides how things are drawn. A language that is wrong for changing text draws the fixed parts (the title, the frame, the picture), and the text face carries what changes.

   If all three are vetoed, take the one whose veto goes away with the smallest change to the product's scope, make that change in `PRODUCT.md`, and say so in `LOG.md`.

6. **Write the contract**, `apps/<dir>/direction.json`:

   ```json
   {
     "seed": "<folder name>",
     "axes": { "layout": "A09", "language": "B22", "medium": "photo", "ground": "saturated", "type": "slab",
               "explain": "E2", "motion": "spring", "density": "medium", "hue": "60-90" },
     "vetoed": [],
     "fact": "...",
     "fuse": { "on_screen": "...", "first_thumb": "..." },
     "reference": { "name": "...", "url": "https://...", "take": "what the design takes from it" },
     "schemes": "one",
     "palette": [ { "name": "ground", "value": "oklch(0.83 0.16 85)", "job": "page ground" } ],
     "fonts": [ { "family": "...", "role": "display" }, { "family": "...", "role": "text" } ],
     "sizes": [16, 20, 30, 84],
     "radius": [0],
     "motion": "One sentence: what moves, how far, how fast.",
     "bans": [],
     "voice": ["...", "...", "...", "...", "..."],
     "first_screen": "..."
   }
   ```

   - `axes`: the JSON line the deal prints under the direction you took, copied whole.
   - `fuse`: your first two lines from step 5. The third is `reference`.
   - `palette`: 3 to 6 colors, each with one job, written as `#rrggbb`, `rgb()` or `oklch(L C h)`. The ground's band and hue are dealt (`design/README.md` has the bands as numbers), and `node tools/design/draw.mjs color "<value>"` tells you where a color falls. A white, split or scene ground has no hue of its own, so the dealt hue goes on the signal color, the one that marks the main action. Take every other color from the reference, not from habit.
   - `fonts`: the display face is one of the dealt display candidates. The text face is one of the dealt text candidates, or the display family when the deal says it has text weights. Read each candidate's note: a face that may not be converted or subset cannot be used for lettering drawn as paths. Together the files stay under 100 KB (the deal prints sizes). Read `design/type/rules.md` before choosing sizes, and the worked system for your type class in `design/type/systems.md` if it has one.
   - `sizes`: 2 to 5 font sizes in px at 390 wide. The largest is at least 3 times the text size.
   - `radius`: at most two corner radii.
   - `schemes`: `"one"` for a single designed scheme that ignores the phone's dark setting, `"two"` for designed light and dark. A saturated or deep ground is usually `"one"`.
   - `bans`: at most 5. Three things recent builds did (`node tools/design/draw.mjs barred`) and the two reflex looks. More than five makes the build worse.
   - `voice`: five lines this product would say, 12 words or fewer each: a button, a status, an error, an empty state, a confirmation. Write them as the person who would run this in real life talks (a quiz host, a baker), not as an app. The empty-state line says what to do first, and is never "No <things> yet". `draw.mjs verify` runs the copy rules over all five, because the interface will repeat them. Read `design/copy.md` first: it is one page, and stage 3 holds the first screen to it.
   - `motion`: one sentence with numbers. The row for your dealt motion value in `design/motion.md` has the distances and durations.
   - `first_screen`: what sits where at 390 by 844 as the page opens, before any tap, with the sample on it, by position and size. Three limits from stage 3 apply now: the control that does the core action has its top edge above 600 px, because the Polkadot app's bars take part of the height; inside the app a menu covers the top left corner, so the top row must still work when it starts 72 px in (the positions you write are for a plain browser, where there is no menu); and the screen's own words, sample data aside, come to 30 or fewer.

7. **Fill in "Signature interaction"** in your row of `docs/ideas.md`: the first thumb movement, in a few words.

## Exit check

`node tools/design/draw.mjs verify apps/<dir>` (also run by `node tools/recipe/check.mjs apps/<dir> direction`)

It deals again from `eligible.json` and confirms that `direction.json` is one of the three, that skipped directions have a valid veto, that the display face is a dealt candidate, that the ground color measures in the dealt band and hue, and that every field is present and within its limits.

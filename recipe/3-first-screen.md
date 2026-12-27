# Stage 3: first screen

Time: 2 to 3 hours. You build one screen, the first one, and nothing else until it passes. Most of a product's character is decided here, and a first screen is cheap to throw away.

## What the first screen is

- **The product, working.** The control that does the core action is on screen at 390 by 844 with its top edge above 600 px, because the Polkadot app's own bars take part of the height. Tapping it does something real.
- **Running on the sample.** In a plain browser there is no chain, so the bare address opens straight on the sample: the starter's fake chain, seeded with the scenario from `PRODUCT.md`, the same names and numbers every time (`stageFor()` in `src/demo/sample.ts` decides). Inside the Polkadot app the same screen opens on the person's own data, or on its empty state. Neither opens on a cover with a "Try the demo" button. Mark sample rows and anything a person typed with the attribute `data-content`, so the checks can tell data from the product's own words. Say once that it is a sample, in one line of 12 words or fewer.
- **Makes sense to someone who isn't in the sample.** The first screen reads as a tool for anyone it is for. The product's own words name no person, trade or place unless the product is for that trade. Where one example would look like the whole product, let people switch between two or three.
- **Explained the dealt way.** The contract's `explain` value (E1 to E6) is the only explanation. There is no landing page, no "how it works", no list of benefits. If the screen needs more words to be understood, the layout is not doing its job.
- **At most 30 of the product's own words** in the first viewport, sample data not counted.
- **Built to the contract.** Layout, language, medium, ground, type, radius and motion as `direction.json` says. Read the three dealt entries again (`node tools/design/draw.mjs deal apps/<dir>` reprints them) and treat the medium entry's `stack`, `budget`, `fallback` and `test` lines as the spec.

## Steps

1. **Read what this stage needs.** `starter/README.md`. The row for your motion value in `design/motion.md`. When the medium is `photo`, `archive` or `plates`, `design/assets.md`: fetch the images now, because the first screen is checked for them.

2. **Write the least code under the screen.** The one rule the core action needs in `src/domain/` with its test, its call and its fake in `src/chain/`, and the scenario as the sample in `src/demo/sample.ts`. Add your files beside the starter's EXAMPLE files and leave those in place: stage 4 replaces them along with the contract. Stage 4 finishes the rest.

3. **Fonts.** Run `node tools/fonts/fetch.mjs --check apps/<dir>`. For each font that comes from npm, add it with the command `design/type/library.json` implies: `npm install --package-lock-only -E <package>@<version>` in the app folder, which writes `package.json` and the lockfile and downloads nothing. Import its CSS in your stylesheet. Fonts from other sources are fetched by CI from `direction.json`: import `src/fonts.gen.css` when the contract has one.

4. **Write the screen** in `src/ui/`, started from `src/start.ts`. Start from an empty file. Name CSS custom properties for their job in this product (`--felt`, `--chalk`, `--lane`), not for a generic role, so nothing from an earlier build fits by accident. Use the platform features in the "Baseline" table of `design/mediums.md` before reaching for a library (the deal already printed your medium's entry, so the table is all you need from that file). Set type by `design/type/rules.md`. Read the first eight lines of `design/tells.md` and its rows marked **block** before you write; the rest is for repairs. Draw `icon.png` in the product's look (256 by 256, at most 64 KiB) and link it from `index.html`.

5. **Desktop is its own composition.** At 1280 wide the layout entry's `desktop` line applies. A phone column centered on a wide screen fails.

6. **States for the screenshots.** In `quality.json`, the first entry of `states` is this screen at the bare address: `{ "name": "start", "hash": "" }`. Add one more for the screen after the core tap, with the tap in `clicks`, so the reports see what the tap does. The starter's `<html>` carries `data-wait`, and `src/start.ts` removes it. Remove it when the first screen has painted, which for a slow medium means after the shader compiles or the first images decode: screenshots wait for that moment (8 seconds at most) and the motion filmstrip starts its clock there. Screenshots are taken with reduced motion on, so your reduced-motion frame is what reviewers see first: make it a composed still, not a blank.

7. **Push, then read the results.** Push to the session branch. When "Quality checks" finishes, run `node tools/recipe/shots.mjs apps/<dir>` and open, in this order:
   - `.quality/<first state>-phone-light.png` and `-desktop-light.png`. Look at them before reading any report.
   - `.quality/lint/sameness.md`, `tells.md`, `type.md`, `copy.md`.

8. **Repair by rule.**
   - `sameness` blocks on traits or silhouette: the page is too close to an earlier build. Go back to stage 2 step 5 and take the next dealt direction, recording the one you leave in `vetoed` as `{ "direction": 1, "reason": "sameness: <the build it was close to>" }`. Changing a color to pass is not a fix.
   - `sameness` blocks on the contract: the page does not match `direction.json`. Fix the page. Change the contract only if the page was right and the contract was wrong, and say why in `LOG.md`.
   - `tells`, `type`, `copy`: each finding names its fix. `design/tells.md` and `design/type/rules.md` explain any rule id.

9. **Get a fresh critic.** When the four reports are clear, start a new agent with `recipe/prompts/first-screen-critic.md`, the phone and desktop screenshots, and `.quality/contact.png` (your first screen beside the nearest and newest earlier builds). Give it nothing else: no contract, no notes. Save its reply unedited as `reviews/first-screen.md`, then `first-screen-2.md` and `first-screen-3.md` for later rounds.

10. **At most three rounds.** After each critic reply, commit, copy `.quality/first.jpg` to `reviews/candidates/round-<n>.jpg`, and write the round's commit and total score in `LOG.md`. If the verdict is `rework`, fix what it names and repeat steps 7 to 9. After round three, or on `pass`, keep the candidate with the highest total, which may not be the last one: `git checkout <commit> -- apps/<dir>/src apps/<dir>/index.html` brings it back. If none passed, record that in `LOG.md` and go on: stage 6 reviews the whole product again.

11. **Freeze the system.** Move the values the passing screen uses (colors, sizes, spacing steps, radii, easing curves) into one tokens file. Later screens use these and add none without a reason.

## Exit check

`node tools/recipe/check.mjs apps/<dir> first-screen`

It runs `sameness`, `tells`, `type` and `copy` on the first state with blocking on, confirms that state opens the bare address, and looks for `Verdict: pass` with all six scores in the newest `reviews/first-screen*.md` (or three complete rounds on file).

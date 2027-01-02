# Stage 7: ship

Time: 45 minutes. `recipe/ref/deploy.md` has the commands.

## Steps

1. **Deploy the site.** The contract was deployed in stage 4: deploy it again only if it changed since. Open the live link in the session's browser on a phone-size window, press Reload if the host offers a new version, and walk the sample once.

2. **Hero shots.** Mark one or two states `"hero": true` in `quality.json` (the first screen and the core moment). CI writes them at twice the pixels. Copy them to `public/hero/`.

3. **`README.md` for the app**, at most 350 words, not counting the pictures' descriptions (write those in full: a sentence each, for someone who cannot see the picture). This is where explanation lives, since the product has no landing page. In order: the hero shots; one sentence on who it is for and what they do with it; a five-line walk through the scenario; what is on chain and why that matters to the person, in plain words; how to open it in the Polkadot app; what could not be tested inside the app. Use the `product-readme` conventions if that skill is available. No badges, no feature grid.

4. **`REVIEW.md`**, at most 400 words, three headings:
   - `## Promises and their tests`: a table, one row per rule the product promises, with the test that checks it.
   - `## Not tested inside the Polkadot app`: every capability and flow that ran only on the sample or in CI.
   - `## Weak spots`: what the reviewers scored lowest and would fix first, the lines of `reviews/weak-spots.md` a person deciding whether to trust the product needs (what is not proven, what it cannot promise, what it reveals), and a link to that file for the rest. The file can run to 700 words, and this one has 400.

5. **Record the build.** Run `node tools/quality/sameness.mjs apps/<dir> apps/<dir>/.quality --record`. It writes this build's line to `design/ledger.jsonl` (its dealt axes and what was measured on screen) and its first screen to `design/shots/`. Then add the fonts to `design/type/library.json`: append `"<dir>:display"` or `"<dir>:text"` to each family's `used_by`.

6. **Lists.** Add the row to the table in the root `README.md`: the date; the name, linked to the app's README; what it does in one sentence of at most 20 words; the look as the dealt layout, language, medium and display face in at most 12 words; the live link. Earlier rows are longer. Do not match them. Then add the entry in `ECOSYSTEM.md` with what this product offers others to read.

7. **In-app proof.** If a capture from inside the Polkadot app exists, put it in `proof/`. If not, the report asks the owner for one. It also asks the owner to do the main action once, signed in, before deciding on the merge (`recipe/ref/signed-in.md`).

8. **Commit and push everything**: the README, `REVIEW.md`, the ledger line, the shot, the library and the two lists. The next build deals from the ledger on the branch, so an unpushed ledger line is a lost one. Do not merge.

The report is written at the end of stage 8, so the retro is never skipped.

## Exit check

`node tools/recipe/check.mjs apps/<dir> ship`

It checks: the README and its word cap, the hero images, `REVIEW.md` and its headings, the ledger line with measurements, the first-screen shot in `design/shots/`, `used_by` updated and the two table rows.

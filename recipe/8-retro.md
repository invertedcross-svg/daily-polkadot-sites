# Stage 8: retro

Time: 15 minutes. The recipe improves only if each build says where it fell short. This stage turns what the checks and reviewers caught into changes to the recipe, so the next build does not repeat them.

## Steps

1. **Write `apps/<dir>/RETRO.md`**, at most 30 lines:
   - `## Caught late`: each problem a reviewer or a check found after the stage that should have prevented it, as one `- ` line each: what, which stage let it through, who caught it. Write `- none` when there is nothing.
   - `## Rounds`: how many rounds each review took, and the lowest score in each.
   - `## Deal`: the direction built, any vetoes, and one line on whether the dealt entries were enough to build from or what was missing in them.
   - `## Time`: where the day went, by stage.

2. **Propose changes.** For each "caught late" line, add one entry to `recipe/proposals.md`:

   ```
   ## 2026-12-22 <product>: <one-line problem>
   - File: the recipe, menu or script that should change
   - Change: the exact edit, in one or two lines
   - Kind: script (a check can catch this) | menu (an entry was wrong or thin) | stage (a step is missing or unclear)
   ```

   Prefer `script`. A check that catches a problem works every day. A sentence asking the next builder to be careful does not. Do not edit the recipe, menus or scripts yourself: the owner reads `recipe/proposals.md` and decides.

3. **Every tenth build** (count the lines of `design/ledger.jsonl`): open `design/shots/` and look at the last 16 first screens together. If any three look related, name what they share in `recipe/proposals.md` as a new value to bar. Name the two menu entries that produced the weakest builds and propose a replacement for each. Run `node tools/quality/sameness.mjs --pairs` and propose new limits if lookalike pairs score under them. Run `node tools/design/draw.mjs barred`: if a type class has fewer than 3 display faces left, propose faces to add to `design/type/library.json`, because a class at 0 can no longer be dealt.

4. **Report.** The last thing you do, as one short message to the owner:
   - the two hero shots (copy them to `/mnt/project-files/` so they can be attached), and one sentence on who it is for and why they would want it;
   - the live link and the app README link;
   - anything that failed or was skipped, first and plainly: failing checks, failing review scores, stages that ran out of rounds;
   - the dealt direction in one line (layout, language, medium, type) and the reference;
   - the ask, when there is no in-app proof: "Can you open <link> in the Polkadot app, go to its room in Chats, and send me a screenshot or a short recording?";
   - the ask to try it, before the ask to merge: "Can you do <the main action> once in the Polkadot app, signed in, from <link>?" (`recipe/ref/signed-in.md`);
   - the ask to merge: "Shall I merge <branch> to main?";
   - what could not be tested inside the app, and how many entries you added to `recipe/proposals.md`.

   Never call a product done while a check or a review fails. Say which, and what would fix it.

   Commit and push `RETRO.md` and `recipe/proposals.md` before you send it.

## Exit check

`node tools/recipe/check.mjs apps/<dir> retro`

It checks `RETRO.md` and its four headings, that "Caught late" is a list, and that `recipe/proposals.md` gained an entry for each line of it. Run it before the report.

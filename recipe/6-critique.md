# Stage 6: critique

Time: 60 to 90 minutes. Two fresh reviewers judge the finished product from evidence. Neither sees your notes, the contract or the other's verdict.

## Before the reviewers

1. Deploy a preview (`recipe/ref/deploy.md`, "Preview") and open it in the session's browser at 390 px wide, then at 1280. Walk every state. Fix what you see.
2. Fetch the latest CI results: `node tools/recipe/shots.mjs apps/<dir>`. All four lint reports clear, `report.md` clean.
3. List what a hostile person could do: spam, abandon a flow halfway, replay (send an old action again), front-run (see someone's action before it settles and act first). List what a confused person could do: back button, two tabs, refresh while signing. Fix each, or note it for `REVIEW.md`, "Weak spots".

## Design critic

Start a new agent with `recipe/prompts/design-critic.md` and:
- phone and desktop screenshots of every state (light, and dark if `schemes` is `"two"`);
- the motion filmstrips (`.quality/motion-*.png`);
- `.quality/contact.png`, the first screen beside the nearest and newest earlier builds;
- the rows of `design/tells.md` that only a person can judge, saved to a file: `grep "| critic |" design/tells.md > apps/<dir>/.quality/critic-rows.md`.

Save its reply unedited as `reviews/design.md`. For round two and three, name the files `design-2.md`, `design-3.md`.

## Product reviewer

Start a second new agent with `recipe/prompts/product-review.md` and:
- `recipe/prompts/owner.md`;
- the preview link, if it can open it, and the phone screenshots of every state;
- `PRODUCT.md` sections "Person", "Problem", "Today" and "Scenario" only;
- the capture from inside the Polkadot app, when one exists (`proof/`).

Save its reply unedited as `reviews/product.md` (then `product-2.md`, `product-3.md`).

## Acting on verdicts

- A verdict is `pass` when every score is 4 or more and no hard fail is named.
- On `rework`, fix what the reviewer names. Fix the thing, not its description: a reviewer who could not tell what the product is for needs a clearer first screen, not a sentence.
- Three rounds each at most. Each round is a new agent with the same prompt and fresh screenshots. Do not tell it what changed.
- If a reviewer says the first screen is close to an earlier build, treat it as a `sameness` block: back to stage 2 step 5 for the next dealt direction, with the veto reason `sameness: <the build it named>`, then stages 3 to 5 again for the screens that change.
- After three rounds without `pass`, stop. The product ships for review with the failing scores at the top of the report.

## Exit check

`node tools/recipe/check.mjs apps/<dir> critique`

It runs all four design checks on every state with blocking on, then reads the newest `reviews/design*.md` and `reviews/product*.md`: each has a `Verdict:` line and a score for every dimension, and either both pass or three complete rounds are on file.

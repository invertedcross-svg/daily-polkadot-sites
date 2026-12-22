# Stage 6: critique

Time: 60 to 90 minutes. Two fresh reviewers judge the finished product from evidence. Neither sees your notes, the contract or the other's verdict.

## Before the reviewers

1. Deploy a preview (`recipe/ref/deploy.md`, "Preview") and open it in the session's browser at 390 px wide, then at 1280. The bare address opens the visitor's own empty log, because paseo.li counts as the app: add `#demo=<first state>` to see the sample there.
2. Walk every flow, not every state. The listed states will look clean; on the first run of this stage all thirteen faults were between them. On each screen: press every control, press the browser's back button, refresh in the middle of a send, fill the fields in the wrong order, and open what a second person would receive. Fix what you see.
3. List what a hostile person could do: spam, abandon a flow halfway, replay (send an old action again), front-run (see someone's action before it settles and act first). List what a confused person could do: back button, two tabs, refresh while signing. Fix each, or write it in `reviews/weak-spots.md`, which stage 7 copies into `REVIEW.md`. Cases that need a log of the person's own (two tabs, a refresh while signing, a second person's link) cannot be walked in a plain browser, which only has the sample: cover each with a test on the fakes and say so in the note.
4. After the last fix, run the checks again: push, then `node tools/recipe/shots.mjs apps/<dir>`. All four lint reports clear, `report.md` clean. Raise `appVersion` and deploy the preview again, so the reviewers see what you fixed.

## Design critic

Start a new agent with `recipe/prompts/design-critic.md` and:
- phone and desktop screenshots of every state (light, and dark if `schemes` is `"two"`);
- the motion filmstrips (`.quality/motion-*.png`);
- `.quality/contact.png`, the first screen beside the nearest and newest earlier builds;
- `.quality/critic-rows.md`: the rows of `design/tells.md` that only a person can judge. The fetch writes it each time.

Save its reply unedited as `reviews/design.md`. For round two and three, name the files `design-2.md`, `design-3.md`.

## Product reviewer

Start a second new agent with `recipe/prompts/product-review.md` and:
- `recipe/prompts/owner.md`;
- the preview link with `#demo=<first state>`, if it can open it, and the phone screenshots of every state. Tell it that the bare address is the real product with nothing in it yet;
- `.quality/product-sections.md`: `PRODUCT.md`'s "Person", "Problem", "Today" and "Scenario" and nothing else. The fetch writes it each time;
- `.quality/chat-transcript.md`, the chat played on the sample by the product's own worker code. Tell it this is not a capture;
- the capture from inside the Polkadot app, when one exists (`proof/`).

Save its reply unedited as `reviews/product.md` (then `product-2.md`, `product-3.md`).

## Acting on verdicts

- A verdict is `pass` when every score is 4 or more and no hard fail is named.
- On `rework`, fix what the reviewer names. Fix the thing, not its description: a reviewer who could not tell what the product is for needs a clearer first screen, not a sentence.
- Three rounds each at most. Each round is a new agent with the same prompt and fresh screenshots. Do not tell it what changed.
- A fix may add a state, or change the sample story so a screen shows what the reviewer could not see (a coworker's yes inside the pay period). It may not change `PRODUCT.md`'s person, problem or scenario to fit the product. When a fix costs words, cut them elsewhere: the budgets still hold.
- If a reviewer says the first screen is close to an earlier build, treat it as a `sameness` block: back to stage 2 step 5 for the next dealt direction, with the veto reason `sameness: <the build it named>`, then stages 3 to 5 again for the screens that change.
- After three rounds without `pass`, stop. The product ships for review with the failing scores at the top of the report.

## Exit check

`node tools/recipe/check.mjs apps/<dir> critique`

It runs all four design checks on every state with blocking on, then reads the newest `reviews/design*.md` and `reviews/product*.md`: each has a `Verdict:` line and a score for every dimension, and either both pass or three complete rounds are on file.

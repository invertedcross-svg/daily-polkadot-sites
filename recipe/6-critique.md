# Stage 6: critique

Time: 75 to 120 minutes. A fresh finisher lists every loose detail, then two fresh reviewers judge the finished product from evidence. None of them sees your notes, the contract or another's reply.

## Before the reviewers

1. Deploy a preview (`recipe/ref/deploy.md`, "Preview") and open it in the session's browser at 390 px wide, then at 1280. The bare address opens the visitor's own empty log, because paseo.li counts as the app: add `#demo=<first state>` to see the sample there.
2. Walk every flow, not every state. The listed states will look clean; on the first run of this stage all thirteen faults were between them. On each screen: press every control, press the browser's back button, refresh in the middle of a send, fill the fields in the wrong order, and open what a second person would receive. Fix what you see.
3. List what a hostile person could do: spam, abandon a flow halfway, replay (send an old action again), front-run (see someone's action before it settles and act first). List what a confused person could do: back button, two tabs, refresh while signing. Fix each, or write it in `reviews/weak-spots.md`, which stage 7 copies into `REVIEW.md`. Cases that need a log of the person's own (two tabs, a refresh while signing, a second person's link) cannot be walked in a plain browser, which only has the sample: cover each with a test on the fakes and say so in the note.
4. **Finish pass.** Start a new agent with `recipe/prompts/finish.md` and the phone and desktop screenshots of every state. It gives no scores: it lists every loose detail, state by state. Save its reply unedited as `reviews/finish.md` and fix every row; a row you leave goes in `reviews/weak-spots.md` with the reason. The design critic names three fixes a round, and each new critic finds the faults the last one left out, so without this pass finish stays at 3.
5. After the last fix, run the checks again: push, then `node tools/recipe/shots.mjs apps/<dir>`. All four lint reports clear, `report.md` clean. Raise `appVersion` and deploy the preview again, so the reviewers see what you fixed.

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
- Before a fix, read what earlier replies said about the same part. Two reviewers can pull opposite ways: one said the links at the bottom move when one is missing, the next said the missing one leaves a hole. The answer was a third thing: every link stays in every state, and one that cannot be used is drawn as off (tell K20). A fix that undoes an earlier fix buys a round of nothing.
- Look at every fix at both sizes, and on every state that draws the changed part. A fix made for the phone changed the order of the weeks there and left the desktop as it was, and the next critic marked consistency down for it.
- Before round three of the design critic, run the finish pass once more (`reviews/finish-2.md`): two rounds of fixes leave loose ends of their own. The second finisher also gets the first list and the rows left as is (`recipe/prompts/finish.md`).
- A fix may rearrange a screen inside the dealt layout. When it changes what `first_screen` in `direction.json` describes, rewrite that sentence to match and say so in `LOG.md`. Sizes, faces, colors and the motion sentence do not move.
- A fix may add a state, or change the sample story so a screen shows what the reviewer could not see (a coworker's yes inside the pay period). It may not change `PRODUCT.md`'s person, problem or scenario to fit the product. When a fix costs words, cut them elsewhere: the budgets still hold. Take them from `lint/unseen.md` and from lines said twice; an error keeps its "what to do next".
- If a reviewer says the first screen is close to an earlier build, treat it as a `sameness` block: back to stage 2 step 5 for the next dealt direction, with the veto reason `sameness: <the build it named>`, then stages 3 to 5 again for the screens that change.
- After three rounds without `pass`, stop. The product ships for review with the failing scores at the top of the report.

## Exit check

`node tools/recipe/check.mjs apps/<dir> critique`

It runs all four design checks on every state with blocking on, then reads the newest `reviews/design*.md` and `reviews/product*.md`: each has a `Verdict:` line and a score for every dimension, and either both pass or three complete rounds are on file.

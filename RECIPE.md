# Daily recipe

One new product ships to the Paseo testnet each day. It runs inside the Polkadot app, is published on the Paseo Bulletin chain, and is served at `https://<label>.paseo.li`.

This file is the whole route. Each stage has its own file in `recipe/`. Open a stage file when you reach that stage, not before. Reference files in `recipe/ref/` and menus in `design/` are opened only when a stage sends you there.

## What a finished product is

1. **For anyone, or any business of a kind.** People set it up themselves, with their own names, amounts and rules, in a few minutes. The problem is real and comes back every week, and today's tools fail at it. A named person appears only as sample content.
2. **Better than what they would do anyway.** In their first minute it beats the group chat or the spreadsheet, and the Polkadot part is the reason.
3. **A new kind of product.** Not a shape `docs/ideas.md` has retired, and not an earlier site with a new topic.
4. **The first screen is the product.** On a phone, the thing you use is on screen when the page opens. No cover, no landing page, no tour.
5. **At home in the Polkadot app.** The core action can be done from the product's chat room, and a capture from inside the app proves it.
6. **Unlike anything shipped before.** Its layout, look, type and words are its own, measured against every earlier build.
7. **Made with craft.** Type, spacing, motion and copy hold up next to the best apps on the same phone.
8. **Sound underneath.** Rules enforced on chain, tested logic, and at least four parts of the Polkadot stack doing work the person feels (`recipe/ref/stack.md`).

## Stages

Do them in order. A stage is done when its exit check passes. Run the check, read its output, fix what it names, run it again.

| # | Stage | File | You produce | Exit check |
|---|---|---|---|---|
| 0 | Orient | `recipe/0-orient.md` | Nothing yet: its `LOG.md` line is written when stage 1 creates the folder | `node tools/recipe/check.mjs apps/<dir> orient` |
| 1 | Pitch | `recipe/1-pitch.md` | `PRODUCT.md`, `site.json`, `reviews/pitch.md` | `... pitch` |
| 2 | Direction | `recipe/2-direction.md` | `eligible.json`, `deal.json`, `direction.json` | `... direction` |
| 3 | First screen | `recipe/3-first-screen.md` | The first screen, working, and `reviews/first-screen.md` | `... first-screen` |
| 4 | Build | `recipe/4-build.md` | Every screen and state, the chain flows, the chat, tests | `... build` |
| 5 | Copy | `recipe/5-copy.md` | Every word, cut to budget and in one voice | `... copy` |
| 6 | Critique | `recipe/6-critique.md` | `reviews/finish.md`, `reviews/design.md`, `reviews/product.md` | `... critique` |
| 7 | Ship | `recipe/7-ship.md` | The deploy, `README.md`, `REVIEW.md`, the ledger line | `... ship` |
| 8 | Retro | `recipe/8-retro.md` | `RETRO.md`, proposals for this recipe, the report to the owner | `... retro` |

`node tools/recipe/check.mjs apps/<dir>` with no stage name prints every stage and where you are.

## Rules that hold in every stage

1. **The script deals the look. You do not choose it.** `tools/design/draw.mjs` draws the layout, visual language, medium, type and color family from menus, away from what recent builds used. Left to choose, a model returns to its favorite: 13 of the first 16 sites were a paper object on cream with a serif.
2. **Judge the render, not the plan.** Decisions about design are made looking at screenshots from CI. A design that reads well in your notes and badly on screen is a bad design.
3. **You do not grade your own work.** Pitch, first screen, design and product are each judged by a fresh agent that sees the evidence and none of your reasoning. Paste its verdict unedited.
4. **Evidence, not claims.** A check passes on a file, a screenshot or a test result. A sentence that says it passes is not evidence.
5. **Fewer words.** Every screen has a word budget and CI counts. When a control needs a sentence to explain it, redesign the control.
6. **Start from `starter/`, never from another app.** Copying an earlier app carries its skeleton, class names and tokens into the new one, which is how fifteen sites came to share one page structure. Reading an earlier app for a chain technique is fine, and `recipe/ref/signed-in.md` names the few chain files to take.
7. **Two looks are retired:** the paper object on cream (receipt, ticket, stamp, card, ledger), and the near-black photo header with a heavy sans. `design/README.md` lists what they include.
8. **When a check or a reviewer says no three times, stop repairing.** Keep the best candidate, record what failed in `LOG.md`, and go on to the next stage: later stages do not wait for earlier ones. The report leads with what failed. A product never ships as "done" with a failing check.
9. **Merging to `main` waits for the owner's yes.**

## Names, branches and reviewers

- `<dir>` is the app's folder name, `<YYYY-MM-DD>-<slug>`, which you choose in stage 1. `<app>` in the reference files is the same thing. `<label>` is the name in the web address, such as `settle-tab-dec06` (`recipe/ref/deploy.md` has the rule).
- Work on a branch named `claude/<anything>`. A push to it that touches the app starts "Quality checks". Commit and push at the end of every stage: an unpushed stage is lost when the session ends.
- A "fresh reviewer" is a new agent you start that gets only the files the step lists (`recipe/ref/environment.md`, "Fresh reviewers"). If you cannot start one, write no verdict yourself: record "no reviewer" in `LOG.md`, go on, and lead the report with it.
- The report is the last message of the session, written at the end of stage 8. It asks the owner for what only she can give: the merge to `main` and a capture from inside the Polkadot app.

## Working across sessions

`apps/<dir>/LOG.md` is your memory. After each stage add one line: the date, the stage, the result, what is next. When you start a session, look for the newest `apps/*/LOG.md`. If its last line is not a `retro` line, that build is unfinished: run the check with no stage name and carry on from the stage it names. Otherwise start a new build at stage 0.

## The machine you are on

Read `recipe/ref/environment.md` before the first stage that pushes code (stage 3), and again at the start of any later session. Stages 0 to 2 do not need it. In short: the cloud computer does not install npm packages, cannot take the check screenshots, and cannot reach Paseo. The session's own browser can open live pages. GitHub Actions installs, tests, builds, takes screenshots, measures the page and deploys. Results come back on the `shots/<app>` branch. `node tools/recipe/shots.mjs apps/<dir>` fetches them into `apps/<dir>/.quality/`. On a machine with a browser, `node tools/quality/local.mjs apps/<dir>` produces the same folder without CI.

## Map

| Path | What it is |
|---|---|
| `recipe/` | The stages, the prompts for fresh reviewers (`recipe/prompts/`), and engineering reference (`recipe/ref/`) |
| `design/` | Menus the draw script deals from, the ledger of past builds, the font library, copy and motion rules |
| `starter/` | The headless start of every app: chain adapters, state, demo runner, chat worker, tests. No interface |
| `tools/design/`, `tools/fonts/`, `tools/photos/` | The draw script; the font fetcher; image search and fetch |
| `tools/quality/` | Screenshots, the page probe, and the checks: `tells`, `copy`, `type`, `sameness` |
| `tools/recipe/` | The stage checker and the fetch for CI results |
| `apps/` | One folder per product. Earlier ones are records, not templates |
| `docs/archive/` | The recipe and design standard used until 20 Dec 2026. Do not follow them |

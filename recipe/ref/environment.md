# Environment: what this computer can do and what CI does for it

Read this at the start of every build.

Status words in `recipe/ref/`: `proven on a phone (date)`, `proven in CI (date)`, `from the SDK source`, `from docs`, `untested`. "Changed with host 0.38.1, not yet confirmed on a phone" marks a new fact, with the proven fallback beside it.

## The cloud computer

| Can | Cannot | Do this instead |
|---|---|---|
| Edit files, run Node on code with no dependencies | Install a project's npm dependencies without the owner's yes | Typecheck, test and build in "Quality checks" |
| Add or pin a dependency: `npm install --package-lock-only -E <name>@<version>` in the app folder writes `package.json` and `package-lock.json` and downloads no package code (untested under this recipe; earlier builds committed new lockfiles daily) | Edit `package-lock.json` by hand: `npm ci` in CI then fails | If the registry cannot be reached, say so in the report and ask the owner |
| Use the session's browser for the live review | Install a browser | Screenshots from "Quality checks" |
| Reach GitHub with `git` and `gh api` | Reach Paseo RPC servers | Deploy and probe through workflows |
| Browse Pexels in the session browser (`https://images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg?w=1200` shows one photo) | Download from Pexels or Unsplash, or browse Unsplash (seen 19 Dec 2026) | "Fetch photos" |
| Read job logs | Download artifacts | The `shots/<app>` branch, or the job log |
| | Open the Polkadot app | Ask the owner for a capture (`chat-worker.md`) |
| Attach a file to a message to the owner: copy it to `/mnt/project-files/` first | | If that folder does not exist, link the file on the branch instead |

## On a laptop instead

Everything above is the cloud computer. On a machine that has a browser and may install packages, one command stands in for "push, wait for Quality checks, fetch the results":

```sh
QUALITY_BROWSER_CHANNEL=chrome node tools/quality/local.mjs apps/<dir>
```

It fetches the fonts, installs the app's packages on first run, builds, serves, takes the same screenshots and page dumps, runs the four design checks and the contact sheet, and writes `apps/<dir>/.quality/`, the folder the exit checks read. `QUALITY_BROWSER_CHANNEL=chrome` uses the installed Chrome; leave it out if Playwright's own browser is installed. Add `--no-build` to shoot the last build again, and `--only <state,state>` to shoot just those states into `.quality/only/` at about 15 seconds a state, with the tells, copy and type checks run on those states alone: a look after a fix. The full run takes about six minutes for 20 states and empties `.quality/` first, so keep nothing of your own there. It exits 1 when the screenshot pass finds a fault or any of the four design checks is blocked, and prints `BLOCKED: <check>` for each. It does not run the typecheck or the tests: run `npm run typecheck` and `npm test` in the app yourself, and `forge test` in `contracts/` if Foundry is installed. Wherever a stage says "push, then fetch", run this. One difference from CI: the browser's own date and time fields follow the laptop's region, so a laptop set to British dates shows 30/11/2026 where CI and a US phone show 11/30/2026. That is not a defect in the page. `quality.json` may set `"locale"` (default `en-US`) and `"timezone"` for everything else.

## Workflows

`<app>` is a folder under `apps/`, such as `2026-12-18-reserved`.

| Workflow (file) | Starts when | What it does | Result lands in |
|---|---|---|---|
| Quality checks (`quality.yml`) | Push to `claude/**` that touches `apps/**`, `tools/quality/**` or `tools/recipe/**`; or by hand with `app` | See below | Job log, artifact `quality-<app>`, branch `shots/<app>` |
| Deploy contract to Paseo (`contracts.yml`) | By hand | Compiles, deploys as Alice, runs write, read and smoke tests | Commit on your branch: `contracts/deployments.json`, `contracts/build/` |
| Deploy site to Paseo (`deploy.yml`) | By hand with `app` and optional `name`; or a push to `main` that touches `apps/**` | Builds page and worker, publishes both, polls the gateway | Job log |
| Fetch photos (`photos.yml`) | Push to `claude/**` that changes `apps/*/photos.json`; or by hand with `app`, and with `source` and `query` to search (`design/assets.md`) | Downloads each image by source and id, encodes AVIF and WebP, cuts out and tones as `photos.json` asks. A search writes a contact sheet | Commit on your branch: `public/photos/`, `src/photos.gen.json`. A search: `search/` on branch `shots/<app>` |
| Probe Paseo (`probe.yml`) | Push that touches `tools/probe/**`; or by hand | Reads runtime versions, pallets, constants, referenda | Job log, artifact `probe-report` |
| Test CASH balances and sends (`send-cash.yml`) | Push that changes `tools/contracts/cash-request.json` | Shows balances; sends when `amount` is over 0 | Job log |
| Send test PAS to a username (`send-pas.yml`) | Push that changes `tools/contracts/send-request.json` | Resolves a username; sends when `amount` is over 0 | Job log |
| Testnet dev funds (`dev-funds.yml`) | By hand, optional `top_up` | Shows dev balances; tops up the deploy tool's signer | Job log |
| Compare chat workers (`worker-compare.yml`) | By hand | Prints Mandate's worker build beside Sign Off's. Run it when Mandate's room works on a phone and ours does not | Job log |

On a push: `cash-probe.yml` reads the CASH facts when `tools/cash/**` changes; `referendum.yml` submits a test Treasury spend when `tools/contracts/referendum-request.json` changes.

## Start a workflow and read it

```sh
R=repos/invertedcross-svg/daily-polkadot-sites
gh api -X POST $R/actions/workflows/quality.yml/dispatches -f ref=<branch> -f 'inputs[app]=<app>'
gh api "$R/actions/runs?branch=<branch>&per_page=5" --jq '.workflow_runs[] | [.id,.name,.status,.conclusion] | @tsv'
gh api $R/actions/runs/<run id>/jobs --jq '.jobs[] | [.id,.name,.conclusion] | @tsv'
gh api $R/actions/jobs/<job id>/logs
```

### The probe report

"Probe Paseo" prints what is live on the chains: runtime versions, pallets, constants, referenda. Its report sits in the job log after about 200 lines of setup, from the line `# Paseo Next probe`.

```sh
gh api "$R/actions/workflows/probe.yml/runs?status=success&per_page=1" --jq '.workflow_runs[0] | [.id,.created_at] | @tsv'
gh api $R/actions/runs/<run id>/jobs --jq '.jobs[0].id'
gh api $R/actions/jobs/<job id>/logs | sed -n '/# Paseo Next probe/,$p'
```

### Fresh reviewers

Several stages hand work to a reviewer who has not seen the build. Start a new general-purpose agent with your agent tool. Give it the prompt file's text and the paths of the files the step lists, and nothing else: no summary, no reasons, no hint of what you hope to hear. It reads images from paths. Save its whole reply unedited to the file the step names.

If you cannot start an agent, do not write the verdict yourself. Put "no reviewer" in `LOG.md`, go on, and lead the report with it: the owner will run the review.

### Rules for every command

1. Set `R` in every command: shell variables may not persist.
2. `git pull` before the next push after "Deploy contract" or "Fetch photos": both commit to your branch.
3. A push that touches several apps checks or deploys only the last one in name order. Name the app by hand for the others.

## Quality checks, step by step

1. Fonts: `tools/fonts/fetch.mjs` downloads the fonts `direction.json` names that npm does not carry.
2. `npm ci`, `npx tsc --noEmit`, `npm test` (a missing `test` script is only a warning).
3. `npm run build`, and `npm run build:worker` when the script exists. A non-ASCII byte in `dist-worker/worker.js` fails the run.
4. Bundle table: raw and gzipped KiB per file. No limit is enforced.
5. `tools/quality/check.mjs` opens every state in `quality.json` at 390 by 844 and 1280 by 800, light and dark, with reduced motion on. It saves a screenshot and a page dump (`dom/<state>-<size>-<scheme>.json`: every text run, box, image and control with its computed styles).
6. The four design checks read the page dumps and write `lint/tells.md`, `lint/copy.md`, `lint/type.md` and `lint/sameness.md`. `contact.png` shows your first screen beside earlier builds'. These never fail the run: your stage's exit check holds you to them.
7. Foundry tests in a separate job, when `contracts/test` exists. A compile error or failed test fails the run.

Step 5 fails the run on page overflow, an element past the screen edge, any console error, a click selector that does not match, or a serious or critical axe problem (WCAG 2.2 A and AA). In dark it checks only contrast unless the state sets `axeDark`.

A push that touches `tools/`, `starter/` or `design/` also runs "Tools and starter" (`tools.yml`): the scripts' own tests and the starter's install, tests and builds.

### `quality.json`

`{ "timezone": "<IANA name, optional>", "states": [ { "name": "home", "hash": "" } ] }`. Fields of a state:

| Field | Effect |
|---|---|
| `name`, `hash` | File name and the URL hash to open |
| `wait` | Milliseconds to settle (default 400) |
| `clicks` | CSS selectors pressed in order after load |
| every state, automatically | A pass at 360 wide with no screenshots: page overflow, elements past the edge, and text wider than its box fail the report |
| `motion: true` | Filmstrip with motion on: frames at 0, 150, 300, 600, 1200 and 2000 ms. With `clicks`, the clock starts at the last click, so the frames show what the tap sets off. Without, it starts when `data-wait` leaves `<html>` (the starter's `src/start.ts` removes it) |
| `lint.allow` (top level, beside `states`) | Up to five excuses for the design checks: `{ "rule": "S06", "match": "<text on screen>", "why": "<reason>" }` |
| `hero: true` | A 2x phone shot (`heroScroll`, `heroHide`, `heroSchemes` tune it) |
| `axeDark: true` | All axe rules in dark too |

### Get the results

```sh
node tools/recipe/shots.mjs apps/<app>
```

It unpacks the `shots/<app>` branch into `apps/<app>/.quality/` (not tracked by git) and runs the four design checks again on your checkout. The branch is replaced on every run; its `README.md` names the commit, and the script warns when the app has changed since. The folder holds `<state>-<phone|desktop>-<light|dark>.png`, `motion-*.png`, `hero-*.png`, `first.jpg`, `contact.png`, `dom/*.json`, `lint/*.md` and `report.md`. Image search results sit in `search/` (`design/assets.md`).

When the branch is missing or stale, the run failed before screenshots: typecheck, tests or build. Read the job log.

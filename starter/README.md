# Starter

Everything below the interface of a new product, working and tested. It has no HTML, no CSS and no copy, so those start from a blank page. Copy this folder to `apps/<date>-<slug>/`, then replace what is marked EXAMPLE.

## Commands

| Command | Does |
|---|---|
| `npm ci` | Installs the pinned versions. The `@parity/product-sdk-*` packages pin each other: move them together |
| `npm run dev` | Serves the page |
| `npm run typecheck`, `npm test` | Types; unit and property tests on Node's own runner |
| `npm run build`, `npm run build:worker` | `dist/` for the page; `dist-worker/worker.js` for the chat, ASCII only |
| `forge test` in `contracts/` | Contract tests. Needs forge-std in `contracts/lib/` (CI clones it) |

## You write these

1. `site.json` and `polkadot-app-deploy.config.ts`: the name and description, the same in both. Add `icon.png`, 256 by 256, at most 64 KiB.
2. `contracts/`: your contract, its tests and `smoke.mjs`. The deploy workflow writes `build/` and `deployments.json`. Then change the import and `NAME` in `src/chain/contract.ts`. The page imports `build/<Name>.json` for the ABI, so nothing typechecks until that file exists: before the first deploy, write it with `forge build` and copy the `abi` array from `out/<Name>.sol/<Name>.json` into `build/<Name>.json` as `{ "abi": [...] }`. The deploy replaces it.
3. `src/domain/`: the rules, pure, with a property test per promise. Delete `example.ts`; keep `cash.ts`.
4. `src/chain/example.ts`: rename it. Calls, views, the fake's rules, live signals. Update its imports in `src/state/app.ts`, `src/demo/sample.ts`, `src/worker/script.ts`. Four tests are about the example and get rewritten for your product: `chain/contract.test.ts`, `chain/statements.test.ts`, `worker/bot.test.ts`, `demo/scenario.test.ts`. The engine's own tests (`chain/fake.test.ts`, `state/tx.test.ts`) use the small fixture in `src/testing/jar.ts`: keep it.
5. `src/demo/sample.ts`: the sample data, and one stage per state worth showing. List the stages in `quality.json`. `stageFor(hash, place)` there decides what opens: the bare address opens the first stage in a plain browser and the person's own data in the Polkadot app, and `#demo=<stage>` opens a stage anywhere.
6. `src/worker/script.ts`: what the chat says. Every line in [brackets] is a placeholder. Leave `review` off a reply whose call only records what the person just said. Set `HOME.acts` to true when the product has one room. Then rewrite `src/worker/transcript.ts`: it plays your scenario through the real bot on the fake chain, and `npm run chat-sample` prints the conversation.
7. `src/start.ts` and everything it imports: the interface. Remove `data-wait` from `<html>` when the first screen has painted; screenshots and the motion filmstrip wait for it. Set the title in `index.html` and link an icon there: a missing favicon logs a console error, which fails the quality check.

## What is here

| Path | For |
|---|---|
| `src/main.ts` | Calls `start(boot())` and nothing else |
| `src/state/app.ts` | `App`: what the interface gets. Place, account, theme, storage, contract, live signals |
| `src/state/tx.ts` | One write: idle, checking, review, permission, approval, sending, in-block, finalized, failed |
| `src/state/store.ts` | A store, and pending writes shown over confirmed state |
| `src/chain/ports.ts`, `errors.ts` | The interfaces, and every failure as a code with data |
| `src/chain/paseo.ts` | The contract on Paseo: dry runs, the CASH approval in one signature, fees |
| `src/chain/credit.ts` | Waits for the app's free credit, which pays fees and deposits, before the first check |
| `src/chain/files.ts` | Photos and files: stored through the app, read back and checked. Delete it when there are none |
| `src/chain/watch.ts`, `tracked.ts` | Following a signed transaction; handing one to the app to follow |
| `src/chain/host.ts` | The app: account, permissions, storage, theme, notifications, links |
| `src/chain/statements.ts` | Live signals between phones |
| `src/chain/fake.ts` | The contract and the signals in memory, for tests and the demo |
| `src/chain/switches.ts` | New host features, off until seen on a phone |
| `src/demo/scenario.ts` | Opens a stage of the sample, the same way every time |
| `src/worker/bot.ts` | The chat engine: posts each event once, asks before it sends |
| `src/worker/text.ts`, `card.ts`, `log.ts` | Numbered options; cards with buttons; the last five problems |

## Rules the code relies on

- Outside the Polkadot app and dot.li there is no chain: `place` is "browser" and only the demo works.
- A new person is signed out, has no credit and has allowed nothing, and the sample never is. Call `app.signer()` before you store or check anything: it waits for the account (`recipe/ref/signed-in.md`).
- `app.reader()` never prompts. `app.signer()` and `app.tx` do, so use them only where someone writes.
- A write that moves money or gives something up: show the amount, who gets it and what cannot be undone at "review", and wait for a tap, because the app may sign without asking. A write that only records something the person just said (a vote, a log line) needs no second tap: the labelled button is the confirmation.
- When `failed` has `sent: "unknown"`, read the contract before offering another try. `canRetry()` says which.
- `failure` is a code. Write the words per product, for every code and every Solidity error.
- `events` is null when the app followed the send: read the state instead.
- The account in a live signal is a claim. Check what matters against the contract.
- The page draws under the app's bars. Pad with `env(safe-area-inset-*)`; the insets change while it is open.
- The app may stop the worker when its room closes. Keep memory in storage and schedule notifications ahead.
- Every host call has a timeout. Give yours one too: `timeout()` in `host.ts`.

## Confirm on a phone

The first five are off in `src/chain/switches.ts`. Off is the path already proven. Use an Android nightly from 1107.

| What | How to tell |
|---|---|
| `roomIcon` | The room appears in Chats with its icon. If refused, it registers without one |
| `cardButtons` | The buttons show, a press answers once, and the card then switches off |
| `trackedSend` | A contract call lands. Check that the fee is covered, and what happens when the app closes |
| `productContext` | A preview deploy gets an account under its own name |
| `roomLink` | `openRoom()` opens the room on Android. On iOS it returns false |
| `localStorage.subscribe` | A page left open shows the worker's write at once, not after 5 seconds |
| `system.info` | The chat's status line names the app and its build |
| Scheduled notification | `notify(text, link, at)` arrives on time with the app closed |
| Rooms on host 0.38.1 | A room with no icon still appears. The bytes sent equal the proven ones; the phone run is not verified |
| Allowances | Asked one at a time after sign-in: at most two prompts, and none on load |
| Signing prompt | Whether a contract call from the product's account asks at all |
| Closed room | Whether the chat still posts ten minutes after its room closes |

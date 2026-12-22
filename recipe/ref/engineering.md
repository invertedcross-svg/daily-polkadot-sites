# Engineering: architecture, transactions, accessibility, tests

Read this before writing code. Everything here is a must unless it says "prefer".

## Set up

1. Copy `starter/` into `apps/<YYYY-MM-DD>-<slug>/`.
2. Set the pins from `stack.md` and the names from `deploy.md`. Commit `package-lock.json`: CI runs `npm ci`.

## Architecture

| Folder | Holds |
|---|---|
| `src/domain/` | Pure logic. No DOM, no SDK. Time and randomness are passed in |
| `src/chain/` | One adapter per capability behind a small interface, with a timeout and an in-memory fake for tests and demo mode |
| `src/state/` | One store: state, actions, a reducer or small state machines. Pending writes are operations over confirmed state, so they can be shown and rolled back |
| `src/worker/` | The chat worker. Imports `src/domain` and `src/chain`. No DOM |
| `src/ui/`, `src/main.ts` | Rendering and events only, reading from the store; wiring |

- Static site, no server of ours. State lives on chain, in host storage or in the URL.
- TypeScript strict, no `any` unless a library forces it.
- **Chains:** `createChainClient({ chains: { assetHub: paseo_asset_hub } })` with only the chains used. Load it with a dynamic `import()` after first paint. Never block the first screen on the chain or the host.
- **Host calls:** each one gets a timeout and a plain-words failure, because some hang for two minutes (from docs). Use about 15 s for reads, 60 s for permission prompts.
- **Sign-in:** use a read-only chain client for reads, and connect the signer only when a screen needs it. Build `SignerManager` with a `HostProvider` that has `requestChainSubmitPermission: false`. Call `requestPermission({ tag: "ChainSubmit", value: undefined })` right before the first signature. Never ask on load.
- **Sign-out** clears the accounts, and a later sign-in fires `onConnect` again: make everything in it safe to repeat (from the SDK source).
- **No account shared:** point to "Sign in with Polkadot" at the top right of the page.
- **Connection state** is shown when it changes what the person can do: an error, or "sample" in a plain browser. A working connection needs no label.
- **Money is CASH**, never PAS, which pays only fees and storage deposits. Keep `bigint` base units (1 CASH = 1,000,000), show dollars (`$600`), and give the exact CASH figure on the review sheet (`contracts.md`).
- **The sample:** the `PRODUCT.md` scenario on the fakes in `src/chain`: same names, amounts and outcome every run, from a fixed seed and clock. In a plain browser the bare address opens on it, with no tap; in the Polkadot app the bare address shows the person's own data (`stageFor` in `src/demo/sample.ts`). Never use `Math.random()`: the build stage's exit check fails sample files that contain it.

## Safe areas

Changed with host 0.38.1, not yet confirmed on a phone (Android nightly 1103 and later, iOS from 16 Dec 2026). Older builds kept pages clear of the bars.

1. `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`. Without `viewport-fit=cover` every inset reads 0 and the app's bars cover content.
2. Pad content with `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`. Never hard-code bar sizes.
3. Insets jump while the page is open and the viewport does not resize.
4. The keyboard is not in the bottom inset: use `visualViewport`.
5. Paint the background to every edge. Keep key content out from under the menu at the top left: inside the app (`place` is "app"), start the top row 72 px in until its real size is measured. In a plain browser there is no menu, so the screenshots, and the positions in `direction.json`, show the page without that indent.

## Transactions

Never rely on the app to ask. Its approval prompt is proven on a phone (18 Dec 2026), but truapi 0.34 may sign with the site's own account without one (from the SDK source; sources conflict). So when money moves or something is given up, take a separate confirming tap, in the page and in the chat, after the review sheet. A write that only records what the person just said (a vote, a log line) needs no second tap: the labelled button, or the message in the chat, is the confirmation.

1. **Review sheet first:** an intent line; what it does in plain words; from (the product account); each recipient or contract by name with a short address; each amount and the total; network fee and storage deposit; what becomes public; that it can't be undone. Cancel is always visible.
2. **Dry run first.** Stop with a plain message when it would fail.
3. **During:** "Approve in the Polkadot app", "Sending to Paseo", "Included in block N", "Finalized".
4. **Rejected by the person:** return to editing, no error tone.
5. **Timed out:** say "still confirming". Never resubmit.
6. **Success:** what changed, the block number, and refresh everything affected.
7. **Failure:** whether anything was sent, why, how to try again.
8. Batch related calls into one signature where the chain allows.

**App-tracked transactions.** Changed with host 0.38.1, not yet confirmed on a phone: `(await getTruApi()).signing.createAndSubmitTransaction({ name: { group, key }, origin, genesisHash, callData, retryRules })` has the app sign, send, retry and follow the call even if the site closes. Follow it with `observeGroup`. Code: `starter/src/chain/tracked.ts`, off until proven.
- `maxRetries` is 1 to 4; `deadline` at most 6 hours ahead; at most 16 live per product (from docs).
- A used `group` and `key` is refused, which stops double sends: derive both from your state.
- dot.li answers `Unsupported`. The fallback is the signer path (`tx.createSubmitAndWatch`), proven on a phone (18 Dec 2026).

## Robustness

- Every screen has these states: first run, loading (skeleton after about 150 ms, kept at least 300 ms), empty, sparse, dense, error, offline or host missing, success. Errors say what happened, what it means and what to do.
- Also cover a broken link, a full group, a passed deadline, two tabs, a refresh while signing.
- The back button goes back one screen. A product with more than one screen pushes a history entry for each step (`history.pushState`) and redraws on `popstate`. Without it, back leaves the product (found in the flagship, 22 Dec 2026).
- A page left open follows what happens elsewhere: lines written from the chat or another tab show up without a reload.
- Reconnect after a drop. Refresh after writes. Mark old data "as of block N". Retries are safe to repeat; no double submits.
- Feedback within 100 ms of every press. Optimistic updates need a visible pending state and a rollback.
- Prefer undo for reversible actions. Confirm irreversible ones in the page with a button that names the outcome.
- Never call `window.confirm`, `window.alert` or `window.prompt`: the paseo.li frame blocks them silently.

## Accessibility

- Semantic HTML: landmarks, headings in order, real buttons, a label for every field, `<dialog>` for sheets with focus moving in and back.
- Everything works by keyboard with visible focus: Enter confirms, Escape closes, arrows move.
- `aria-live` for status. `aria-label` on icon-only buttons. The WAI-ARIA pattern for every custom control.
- Text contrast 4.5:1, control edges and focus rings 3:1.
- Touch targets at least 44 by 44 px. A tap alternative for every drag. Focus is never obscured.
- Respect `prefers-reduced-motion`. No serious or critical axe problem in any listed state.

## Tests

| Layer | Must have |
|---|---|
| Domain | Unit tests for zero, one, many, rounding, large numbers and bad input. A `fast-check` property for every invariant the product promises |
| State | A reducer test for every action, including failure and rollback of a pending write |
| Worker | Tests against a fake chat (`chat-worker.md`, step 16) |
| Contract | Foundry tests (`contracts.md`) |
| Screens | `quality.json` with at least five states, including start, demo loaded, the core action's review sheet and an error state |

- fast-check's default arrays stay near ten items. Ask for real sizes: `fc.array(x, { minLength: 1, maxLength: 48 })`, `fc.integer({ min, max })`.
- Never use `fc.pre` or `.filter` to reach a size: a filter that rarely passes spins until the runner gives up. Give slow properties a `numRuns` and a timeout. Test the largest real case.
- `createFakeHost()` in `@parity/product-sdk-host/testing` gives an in-memory host without chat, notifications or payments: keep your own fakes for those (from the SDK source).

## Performance budget

Initial JavaScript under 150 KiB gzipped before the chain client chunk. WOFF2 fonts, at most two preloaded. No runtime requests to third-party hosts. LCP under 2.5 s. No layout shift on load. CI does not fail on these: report anything over.

# Known facts

Look things up here, and add what a build proves or disproves, with date and status. CASH and calls are in `contracts.md`, rooms and cards in `chat-worker.md`, pins in `stack.md`, CI in `environment.md`.

## Chains, accounts and money

Sites run on Paseo Next (`paseo-next-v2`). Inside the host the chain client routes through the host and needs no URLs: proven on a phone (17 Dec 2026).

Proven in CI (15 Dec 2026):
- Asset Hub: `wss://paseo-asset-hub-next-rpc.polkadot.io`, runtime next-asset-hub-paseo 3007000 (probe of 18 Dec 2026)
- People: `wss://paseo-people-next-system-rpc.polkadot.io`, next-people-paseo 3007000 (probe of 18 Dec 2026), statement store RPCs live
- Bulletin: `wss://paseo-bulletin-next-rpc.polkadot.io`, bulletin-paseo 1000030, `TransactionStorage` and `DataRenewal` present
- `Revive.NativeToEthRatio` is 100000000
- Alice and Bob hold test PAS. Charlie and later start empty

Proven in CI (16 Dec 2026): Alice held about 21 CASH, Bob 2, the others none; no dev account held USDt. 10 PAS bought about 18 CASH, so swap when Alice runs low.

Proven in CI (2 Jan 2027, `tools/probe/fees.mjs`): the free credit (PGAS) pays a contract call's storage deposit as well as its fee. An account with PGAS and no PAS passes the dry run, and an account with neither fails it with `StorageDepositNotEnoughFunds`. The app hands the credit out after the account, and it lands some seconds later, so wait for it before the first dry run (`apps/2027-01-01-best-offer/src/chain/credit.ts`).

Proven in CI (17 Dec 2026): a test referendum was submitted on Asset Hub, where OpenGov and Treasury live.

Names belong to the deploy tool's shared testnet account unless someone signs in with the app (from docs). The tool may warn that DotNS is newer than it checked: harmless so far.

## Statement store and Bulletin

| Fact | Status |
|---|---|
| One statement per account per channel; a new one replaces the old. At least one topic each | from docs |
| Bulletin keeps content for 201,600 blocks of 6 seconds: 14 days after it was last stored. Keep anything permanent in a contract | measured (probe of 26 Dec 2026) |
| The chain says when content goes: `TransactionStorage.TransactionByContentHash(digest)` gives its newest block, and block + `RetentionPeriod` is the end. Code: `until()` in `apps/2026-12-25-going-dutch/src/chain/files.ts` | measured in CI; untested from a site |
| The app's `BulletinAllowance` goes to the site's own allowance account, not to the person's account. An upload signed with the person's signer (`CloudStorageClient.store().send()`) is therefore turned away with `Invalid: Payment`, which reads like a missing network fee. Upload with `getPreimageManager()` and `submit(bytes)`: the app signs it. Example: `apps/2027-01-01-best-offer/src/chain/files.ts` | from the type files; the old way failed and the new way worked for a person in the app (2 Jan 2027) |
| To keep content longer, store the same bytes again: the CID stays the same. `DataRenewal` can renew without the bytes, but charges a separate permanent allowance, and whether a product's account gets one is unknown | from the type files; storing again untested from a site |
| A page can ask the app to sign plain bytes with the product's account (`signer.signBytes`, `signRaw` underneath, which wraps them in `<Bytes>`). What the person sees, and whether a refusal comes back as an error, is not known: treat no answer as a no after 90 s | from the SDK's type files; unproven on a phone |
| The test network can be reset, and then every contract and log is gone. A product that checks a saved file against the chain must tell "the network has nothing" apart from "this file was changed" | from docs; found the hard way, 22 Dec 2026 |
| Data is at most 512 bytes per statement in the SDK. Small allowance per account: signals, not storage | from the SDK source |
| The app signs statements with the product's allowance key, not the person's contract account. Put the account in the payload. A signer equal to it is verified; otherwise pin the first signer heard for that account (`apps/2026-12-16-fair-shake/src/domain/rollcall.ts`), or store the statement key in the contract | from the SDK source (15 Dec 2026), untested on a phone |

## The app and the dot.li host

| Fact | Status |
|---|---|
| Only nightly and debug builds open names not built into the app | from docs |
| Inside the worker, the product account is available and contract reads work | proven on a phone (17 Dec 2026) |
| "Proceed in chat" from the page; a CASH payment from page or room | untested |
| dot.li (behind paseo.li) passes the page's hash only on first load. In a review use the page's own links, or open the full link in a new tab | seen on dot.li (Dec 2026) |
| dot.li runs the worker as well as the page (17 Dec 2026), and draws a floating bar over about the top 88 px on desktop | seen on dot.li |
| iOS `navigateTo` may drop the path and hash. Make the target useful without them, or pass state through host storage | from docs |
| Open another site: `navigateTo("https://<label>.paseo/<hash>")` inside the app, `https://<label>.paseo.li/<hash>` outside | untested on a phone |

## Screenshots

- The screenshot tool parks the pointer after a state's clicks. Before 22 Dec 2026 it stayed where it pressed, so whatever was drawn there showed its hover style and a critic read an underlined button as a link.
- `<input type=date>` and `type=time` draw in the format of the machine taking the screenshot: 30/11/2026 and 14:30 on a British laptop, 11/30/2026 and 2:30 PM in CI. Neither Playwright's `locale` nor `--lang` changes it. Tell K19 keeps them out.

## Code

- Reuse Apache-2.0 and MIT code with credit. GPL and AGPL code (Mandate) is for ideas only.
- `polkadot-chat-agents` (MIT) needs a server, so our sites use a worker. Its chat rules are worth borrowing: `docs/research/prototypes.md` 5.
- Some `@fontsource` packages map `./*` to `./*.css`. If `@fontsource/<family>/latin-700.css` fails, import it without `.css` (proven in CI, Dec 2026).

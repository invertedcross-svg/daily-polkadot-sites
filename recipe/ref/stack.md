# Stack: capabilities, pins and what counts as deep use

Read this when planning the product.

Details: `docs/research/polkadot-stack.md`. Working code: `docs/research/prototypes.md` ("prototypes" below). Both predate host 0.38.1: this folder wins.

## Capabilities

"Parity 1107": Parity's own test site passed on Android nightly 1107 (from docs, 18 Dec 2026).

| What a person gets | Package and call | Needs | Status | Without it |
|---|---|---|---|---|
| An account for this site; approve an action | `product-sdk-signer`: `SignerManager`, `getProductAccount("<label>.paseo", 0)`, `getSigner()` | `ChainSubmit` | proven on a phone (18 Dec 2026) | Demo mode; say how to sign in |
| An action the app finishes even if closed | raw `signing.createAndSubmitTransaction` | none listed | from the SDK source; not on dot.li | The signer path above |
| Rules nobody can change | `ReviveApi.call`, then `Revive.call` (`contracts.md`); typed: `product-sdk-contracts` | `ChainSubmit` | reads and writes proven on a phone (17 and 18 Dec 2026) | Read-only view. Other sites' contracts: `ECOSYSTEM.md` |
| Live presence and signals | `product-sdk-statement-store`: `StatementStoreClient`, `ChannelStore` | `StatementSubmit`, `StatementStoreAllowance` | live, proven in CI (15 Dec 2026); untested from a site | Poll the contract |
| Files and photos by CID | `product-sdk-cloud-storage`: `fetchBytes(cid)` to read; to store, `getPreimageManager()` and `submit(bytes)` from `product-sdk-host` | `BulletinAllowance` | live, proven in CI (15 Dec 2026); stored from a site in the app (2 Jan 2027) | Keep the small part in the contract |
| Drafts and settings on this device | `getHostLocalStorage()`, or `createLocalKvStore` in `product-sdk-local-storage` | none | untested | `localStorage`, then memory |
| Private content | `product-sdk-crypto` (sealed box, AES-GCM, XChaCha), `product-sdk-keys`, host `deriveEntropy` | none | untested in the app | `crypto.subtle` and a key in the link |
| Names, not addresses | `signer.getUserId()`, `lookupUsername` (`product-sdk-individuality`) | none | untested | Ask for a name |
| One person, one vote | `readPersonhoodState`; precompile `0x000000000000000000000000000000000a010000` (`personhoodStatus`, `personhoodInfoByProof`); `signer.createRingVRFProof` | People-chain grant may be needed | untested with a verified person | Record "not checked" and say so |
| Chat and the other app surfaces | see `chat-worker.md` | | | |
| Tickets, deposits, staking | `assetHub.tx.Assets`, `.Nfts`, `.Scarcity`, `.NominationPools` | `ChainSubmit` | present, proven in CI (15 Dec 2026); untested | none |
| Reading and voting on referenda | `Referenda`, `ConvictionVoting`, `Treasury` on Asset Hub | `ChainSubmit` to vote | proven in CI (17 Dec 2026); voting untested | Read-only |
| Value across chains | `PolkadotXcm`, only after `DryRunApi` proves the route | `ChainSubmit` | untested | Stay on Asset Hub |
| A public score per subject | raw `honour.vote`; attestations have no published Paseo address (from docs) | full personhood | from the SDK source; untested | none |

Rules:
1. Wrap each capability in an adapter with a timeout, detect support first (`featureSupported`, `isInsideContainer`) and give a working path without it.
2. Ask for a permission or allowance at the moment it is needed, after one line that says why. Never on load.
3. Ask for one allowance per request. Asking for all at once timed out after 120 s on Android 1106 and 1107 (from docs).
4. Use a capability only when it helps the person. Show it in words they understand, never as jargon.
5. The first site to prove one in the app updates this table and `known-facts.md`.

## Pins

The `@parity/product-sdk-*` packages name each other by exact version, so move them as one set and never mix sets. Install only what you import. Never add `@parity/truapi` yourself: two copies break the wire format.

Prefix `@parity/product-sdk-`: `host` 0.38.1, `signer` 0.18.2, `chain-client` 0.14.4, `descriptors` 0.18.0, `tx` 0.5.17, `address` 0.3.1, `statement-store` 0.7.17, `cloud-storage` 0.14.4, `local-storage` 0.3.33, `contracts` 0.12.4, `keys` 0.5.17, `individuality` 0.13.3, `crypto` 0.1.1, `renderer` 0.15.0, `react-renderer` 0.12.0 (needs `react ^19.2.0`).

Others: `@parity/truapi` 0.34.0 (comes with host), `@parity/polkadot-app-deploy` 0.24.0, `polkadot-api` 3.3.2, `viem` 2.58.14, `vite` 7.3.8, `typescript` 5.9.3, `esbuild` 0.25.12, `fast-check` 4.11.1.

- Changed with host 0.38.1, not yet confirmed on a phone. Test on Android nightly 1107 or later; 1103 to 1105 failed Parity's whole run (from docs). Whether dot.li speaks truapi 0.34 is unknown: try a preview deploy there first.
- Fallback: the pins in `apps/2026-12-20-the-usual/package.json` (host 0.37.2, signer 0.18.0, chain-client 0.14.2, descriptors 0.17.0), the set the phone proofs of 16 to 18 Dec 2026 used, with the room codec swap in its `build-worker.mjs`.

## Stack areas: at least four, used deeply (must)

Include a chain area (any row but `app`), the `app` area, and two areas on the same core flow that hand data or authority to each other. The build stage's exit check (`tools/recipe/check.mjs`) looks for the last column.

| Id | Deep use (counts) | Token use (does not count) | CI looks for |
|---|---|---|---|
| `contracts` | The contract enforces a promised rule and people write to it in the core flow | It stores a string or a counter | `.sol` with custom errors, a `.t.sol`, `Revive.call` and `ReviveApi.call` in `src/` |
| `assets` | Value or ownership moves in the core action | Showing a balance | `tx.` and `query.` on `Assets`, `Nfts`, `ForeignAssets`, `Balances`, `NominationPools` or `Staking` |
| `identity` | Personhood or a ring-VRF alias changes what someone may do | Showing a username | `readPersonhoodState`, `createRingVRFProof`, `personhoodStatus`, `personhoodInfoByProof` or `0a010000` |
| `statements` | Live signals change what people see or do | A ping nobody reads | the statement-store package, `.subscribe(`, and `.publish(` or `.submit(` |
| `bulletin` | Content the product depends on, fetched by CID and verified, with expiry handled | An upload nobody reads back | the cloud-storage package, `getPreimageManager`, and `fetchBytes` or `.fetch(`. Not `.store(…).send()`: it signs with the wrong account (`signed-in.md`) |
| `xcm` | Value or a message crosses chains in the core flow after a dry run | Mentioning XCM | `XcmPallet` or `PolkadotXcm`, and a dry run |
| `governance` | People read, discuss or vote on real referenda, or the product's decisions tie to them | A link to Polkassembly | `Referenda` or `ConvictionVoting` |
| `app` | A product chat where people act, plus one more surface in the core flow | Default sign-in only | a `worker` in the deploy config, `getChatManager`, and one other surface or host storage |

In `PRODUCT.md` under "Stack", write for each area: what someone can do because of it, in plain words; which core step uses it and what feeds it; what breaks, or who could cheat, if a server replaced it. "Nothing much" means token use.

## Depth menu: at least two (must)

| Id | Counts only if | Examples |
|---|---|---|
| `algorithm` | In `src/domain`, cited, and its guarantee is a `fast-check` property | Envy-free division, stable matching, ranked choice, routing |
| `crypto` | It changes what someone else can see or do | Commit-reveal, AES-GCM with a link-only key, signatures checked on chain, Merkle or ring-VRF proofs |
| `multiparty` | Three or more phases, deadlines both ways, enforced on chain, and everyone can leave without being stuck | Sealed bids, turns, quorums, escrow |
| `realtime` | Uses the statement store, with a fallback that polls the chain | "Mira is bidding now", "your turn" |
| `composition` | Another product's on-chain state gates or changes what people can do here | Room Draw members only |
| `storage` | Fetched by CID and verified; renewal or expiry handled in the interface | Photos, receipts |
| `identity` | Read from the People chain or checked by the personhood precompile | One person one vote, username lookup |
| `agent` | Limits set by a contract or signed mandate; every action leaves a readable receipt | `lovelaced/mandate`, `polkadot-chat-agents` |

## Combinations that work

- Contract, commit-reveal, link-key encryption: `apps/2026-12-15-room-draw/src/domain/codec.ts`
- Contract and statement store: `apps/2026-12-19-pens-down/src/chain/statements.ts`
- Personhood and a contract gate: `apps/2026-12-16-sign-off/src/chain/paseo.ts`, prototypes 2.9
- Referenda and statement store: `apps/2026-12-17-open-books/src/chain/governance.ts` (referenda)
- Bulletin and a contract pointer: `apps/2026-12-16-sign-off/src/chain/bulletin.ts`
- Chat worker, contract and CASH: `apps/2026-12-18-reserved/src/worker/`
- NFT with contract rules: prototypes 2.10. Mandate, agent and receipts: prototypes 4

## Ties to other sites (optional, never count toward the four areas)

`site.json` `bar.tie` levels: 1 links to a site; 2 reads its contract (CI looks for its address in `src/`); 3 lets its state decide what people can do here (`composition`); 4 both read each other or share a topic. Ideas: `ECOSYSTEM.md`.

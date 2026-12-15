# What the Polkadot stack offers products on Paseo (researched 15 Dec 2026)

Scope: web products running inside the Polkadot app host (TrUAPI) on Paseo Next v2 ("paseo-next-v2", served at `<label>.paseo.li`), built with the Parity product SDK.

How this was researched:
- Every package below was fetched with `npm pack` into its own empty directory under `/home/user/research/pkgs/<name>/package/`. No code from them was run.
- Evidence paths below are relative to that directory.
- Docs were read on developers.polkadot.com (docs.polkadot.com redirects there). Each doc's "last updated" date is given in section 6.
- Live chain state could NOT be queried. The proxy refused the Paseo Next RPC hosts, and Node WebSocket does not use the proxy. So "pallet present" means present in the descriptor metadata that ships in `@parity/product-sdk-descriptors@0.17.0` (and 0.14.0). Each runtime's code hash is listed in section 3.
- **What would settle the live state:** a `state_getMetadata` / `rpc_methods` call against `wss://paseo-asset-hub-next-rpc.polkadot.io` and `wss://paseo-people-next-system-rpc.polkadot.io` from an unrestricted machine, or a run inside the host with `@parity/product-lab`.

Status labels used throughout:
- **[LIVE-PRODUCT]**: live and usable from a product now
- **[LIVE-NOT-PRODUCT]**: live, but not reachable from a product
- **[PLANNED/UNCLEAR]**: planned, or not settled by the evidence

---

## 0. Package map (latest versions, Dec 2026)

| Package | Latest | Role |
|---|---|---|
| `@parity/product-sdk` | 0.50.0 | Umbrella. `createApp()`, re-exports, plus the `identity`, `profile` and `wallet` modules |
| `@parity/product-sdk-host` | 0.37.2 | Thin wrappers over the TrUAPI client (`@parity/truapi` 0.33.0) |
| `@parity/product-sdk-signer` | 0.18.0 | `SignerManager`, `HostProvider`, `DevProvider` |
| `@parity/product-sdk-chain-client` | 0.14.2 | `createChainClient`, `getChainAPI(env)` |
| `@parity/product-sdk-descriptors` | 0.17.0 | PAPI descriptors per environment × chain, plus `./stacks` |
| `@parity/product-sdk-tx` | 0.5.15 | `submitAndWatch`, `batchSubmitAndWatch`, dry-run helpers, `ensureAccountMapped` |
| `@parity/product-sdk-contracts` | 0.12.2 | `ContractManager`, `createContractFromClient`, codegen, auto dry-run |
| `@parity/product-sdk-statement-store` | 0.7.15 | `StatementStoreClient`, `ChannelStore` |
| `@parity/product-sdk-cloud-storage` | 0.14.2 | `CloudStorageClient` (Bulletin) |
| `@parity/product-sdk-individuality` | 0.13.1 | Personhood state, aliases and origins, game |
| `@parity/product-sdk-reputation` | 0.3.0 | Attestations (EAS-like contracts) and Honour tallies |
| `@parity/product-sdk-nfts` | 0.5.1 | Read-side Scarcity and NftClaims |
| `@parity/product-sdk-keys` | 0.5.15 | `KeyManager`, `SessionKeyManager` |
| `@parity/product-sdk-crypto` | 0.1.1 | AES-GCM, XChaCha, NaCl box / sealed box, HKDF, hashes |
| `@parity/product-sdk-local-storage` | 0.3.31 | `createLocalKvStore` (host KV) |
| `@parity/product-sdk-renderer` | 0.14.0 | Validator and schema for the RendererNode protocol |
| `@parity/product-sdk-react-renderer` | 0.11.0 | JSX to RendererNode |
| `@parity/product-sdk-auth` | 0.7.2 | CLI or desktop QR login (not for products in the host) |
| `@parity/polkadot-app-deploy` | 0.24.0 | Deploy, manifest, `trustedProducts` |
| `@parity/truapi` | 0.33.0 | Generated TrUAPI client (protocol v2, codec v3) |
| `@novasamatech/*` (host-api, host-api-wrapper, statement-store, host-chat, product-bulletin, product-react-renderer) | 0.13.0 | Older or alternative SDK, mostly host-side |
| `tr-ui` (paritytech/trUI) | 0.3.1 | React and Tailwind v4 component kit (last published Aug 2026) |

**Important:** every `@parity/product-sdk-*` package pins its siblings to exact versions.
- For example, `product-sdk@0.50.0` depends on host `0.37.2`, signer `0.18.0`, chain-client `0.14.2`, descriptors `0.17.0`, tx `0.5.15`, errors `0.3.0` and keys `0.5.15`.
- Mixing the team's pinned host 0.36.0 with any newer SDK package puts two copies of host into the bundle. Upgrade the set together.

The umbrella `createApp()` returns `App = { wallet, localStorage, chain, cloudStorage, getAppInfo() }`.
- Subpath exports: `address`, `cloud-storage`, `chain`, `contracts`, `core`, `crypto`, `host`, `identity`, `individuality`, `individuality/host`, `nfts`, `profile`, `reputation`, `react`, `local-storage`, `renderer`, `wallet`, `testing`.
- The statement store is NOT wrapped by the umbrella. Use `@parity/product-sdk-statement-store`.
- Evidence: `product-sdk/package/src/index.ts`, `src/core/types.ts`.

---

## 1. Capabilities

### Host permission model (applies to everything below)

Remote permissions (RFC 0002) use `requestPermission({ tag, value })` from `@parity/product-sdk-host`. The tags are:
- `Remote { domains: string[] }`
- `WebRtc`
- `ChainSubmit`, `PreimageSubmit`, `StatementSubmit`, `BalanceAccess`. These four are also prompted implicitly by the first business call that needs them.
- `NftPurseRead { owner }`

Device permissions use `requestDevicePermission(tag)`. The tags are: Notifications, Camera, Microphone, Bluetooth, NFC, Location, Clipboard, OpenUrl, Biometrics, Motion.

Resource allocation (RFC 0010) uses `requestResourceAllocation([...])`. It is usually called inside the `SignerManager` option `onConnect(account, { requestResourceAllocation, signal })`.
- Resources:
  - `StatementStoreAllowance`
  - `BulletinAllowance`
  - `SmartContractAllowance(DerivationIndex)`, which pre-warms PGAS fee credit for that product account
  - `AutoSigning`
- Outcomes: `Allocated | Rejected | NotAvailable`.
- `AutoSigning` returns `NotAvailable` on the Android and iOS wallets.
- `@parity/product-sdk-auth`'s `DEFAULT_RESOURCES` is the sensible default set: `BulletinAllowance`, `StatementStoreAllowance` and `SmartContractAllowance{Index 0}`.
- Evidence: `truapi/package/dist/generated/types.d.ts`, `host/package/src/index.ts`, `signer/package/src/types.ts`, `auth/package`, and the doc "Allowances and Permissions" (2 Sep 2026).

Cross-product grants are declared in `polkadot-app-deploy.config.ts`:
- `defineConfig({ trustedProducts: { <bareLabel>: "context" | "storage" | "all" } })`.
- The manifest lives in DotNS text records, with a 1024-byte text-record budget.
- Evidence: `deploy/package/docs/product-manifest.md`.

---

### (a) Accounts, signing, aliases, ring VRF, PoP, usernames

**Product accounts and signing: [LIVE-PRODUCT]**
- Accounts are derived by the host at `["product", productId, derivationIndex]` (sr25519 soft derivation).
- Paseo Next v2 Asset Hub has the `AsPgas` signed extension. Legacy polkadot-js signing fails there. The host's tx-creator (`createHostTxCreator`) selects extension pipeline v1 and fills `AsPgas` with `None`.
  - Evidence: `host/package/src/tx-creator.ts`; doc "Networks" (7 Oct 2026).
- Fees come from PGAS. `SmartContractAllowance` pre-warms it, and Asset Hub has `Pgas.claim_pgas` / `batch_claim_pgas`. The deploy tool claims PGAS via `personhood/claim-pgas` with `feeAsset: "pgas"`.

```ts
import { SignerManager } from "@parity/product-sdk-signer";
const signer = new SignerManager({
  dappName: "mylabel",                       // bare label; SDK builds the dotNS identifier
  onConnect: async (_acct, { requestResourceAllocation }) => {
    await requestResourceAllocation([
      { tag: "StatementStoreAllowance", value: undefined },
      { tag: "BulletinAllowance", value: undefined },
      { tag: "SmartContractAllowance", value: 0 },   // DerivationIndex
    ]);
  },
});
const accts = await signer.connect();            // Result<SignerAccount[]>  ("host" default)
const txSigner = signer.getSigner();             // CommonSignerTxCreator | null
const second = await signer.getProductAccount("mylabel.paseo", 1); // second product account
const sig = await signer.signRaw(bytes);         // Result<Uint8Array> (Bytes-wrapped)
const me = await signer.getUserId();             // Result<{ primaryUsername }>  e.g. "joseph.42"
```

- `signVrf(account, transcriptLabel, items)` is also available.
- Evidence: `signer/package/src/signer-manager.ts`.

**Ring VRF aliases and proofs: [LIVE-PRODUCT] (with caveats)**

```ts
import { findRingVrfKeyHandle } from "@parity/product-sdk-host";
import { peopleRing, litePeopleRing, productContext } from "@parity/product-sdk-individuality";
const ring = peopleRing(peopleGenesis);           // or litePeopleRing(...)
const keys = await signer.listRingVrfKeys(owner); // disclosure default "Anonymized"
const handle = findRingVrfKeyHandle(keys, ring);  // opaque handle, never the key
const alias = await signer.getProductAccountAlias(handle, { productId, suffix }, ring);
const { proof, contextualAlias } = await signer.createRingVRFProof(handle, { productId, suffix }, ring, msg);
```

- `registerRingVrfKey(index, ring)` also exists.
- The alias is stable per (person, context) and unlinkable across contexts. Sharing an alias with another product needs a consent modal (doc "Ring VRF and aliases", 29 Jun 2026).
- Person origins come from `@parity/product-sdk-individuality`:
  - `withAsPerson(signer, info)` with `AliasWithAccount` / `AliasWithAccountRevised`
  - `withLiteAlias`
  - `withScoreParticipant`
- **`AliasWithProof` is rejected by today's Paseo runtime: [PLANNED/UNCLEAR].** Evidence: the doc "Product SDK Individuality" (13 Nov 2026).

**PoP / personhood state: [LIVE-PRODUCT] (read)**
- `readPersonhoodState(chain, {username} | {account})` returns one of NotEnrolled, Lite, Candidate, MembershipReady, Member, Caution, Suspended.
- Related helpers: `derivePersonhoodState`, `lookupUsername(chain, {account})` (reads `Resources.Consumers`), `displayUsername`, `canClaimFullUsername`.
- Sign-up and game transactions (`registerPersonhoodTx`, `signUpWithAccountTx`, `claimPrizeTx`, `reportTx`, ...) are game-product ("dim2") oriented. Only the Account sign-up variant is buildable.

**Usernames: [LIVE-PRODUCT] (read)**
- Usernames live in the `Resources` pallet on the People/Individuality chain: `UsernameOwnerOf`, `Consumers`.
- `signer.getUserId()` returns the user's primary username.
- `resolvePeopleUsernameOwner(username, peopleApi)` is in `product-sdk/src/identity`.
- `wallet.signMessageWithDotNsIdentity({ peopleChain, username?, message })` signs as the username's owner.
- Lite usernames are flattened for DotNS (`alice.42` becomes `alice42.paseo`).

### (b) Asset Hub assets and NFTs

**pallet-assets, ForeignAssets, PoolAssets, AssetConversion: [LIVE-PRODUCT] via PAPI**

```ts
const client = await createChainClient({ chains: { assetHub: paseo_asset_hub } });
const tx = client.assetHub.tx.Assets.transfer({ id, target: MultiAddress.Id(dest), amount });
await submitAndWatch(tx, signer.getSigner()!, { waitFor: "finalized" });
```

- Needs `ChainSubmit`, which is prompted implicitly.
- Asset creation needs a deposit in the native token. PGAS covers fees only (unverified for deposits).
- New in 0.17 metadata: `AssetConversion.create_pool_with_fee` and `set_pool_fee`.

**Nfts (pallet-nfts) and Uniques: [LIVE-PRODUCT] via PAPI.** The full pallet-nfts call set is present.

**Scarcity (Parity's new NFT pallet): [LIVE-PRODUCT] via PAPI for writes, and `@parity/product-sdk-nfts` for reads**
- Calls:
  - `create_collection` (signer-owned)
  - `define_item`
  - `mint`, into an empty purse key or a contract
  - `transfer`, `transfer_by_holder`, `burn`
  - `set_*_metadata`
  - `force_*`
- New in 0.17 metadata: Scarcity storage `ContractNfts` / `ContractNftCount` (contracts can hold NFTs), and a changed `Instances` value type.
- Read helpers in nfts 0.5.1:
  - `getCollections`, `getClaimableCollections`, `getApprovedCollections(network)`, `getCollectionItems`
  - `getClaims`: credits are earned on People and claimed on Asset Hub via `NftClaims.claim`
  - `previewClaim`, `getInstanceDisplay(s)`, `getVerifiedArtwork`, `preimageSource` / `gatewaySource`
- There are no write builders in nfts.

**NFT purses and cheques (host side): [LIVE-PRODUCT] per the TrUAPI surface**
- TrUAPI `nftPurse` (`getNftPurseManager` in host) provides purses, cheques and inboxes.
- Inboxes run over the statement store, with an X25519/ChaCha20 envelope.
- Reading another owner's purse needs `NftPurseRead{owner}`.
- Not exercised. Settle it with a product-lab run.

### (c) Contracts

**pallet-revive on Asset Hub: [LIVE-PRODUCT]**

You can keep the team's raw approach (`ReviveApi.call` dry run, then `Revive.call`), or use `@parity/product-sdk-contracts@0.12.2`:

```ts
import { ContractManager, createContractFromClient, ensureContractAccountMapped } from "@parity/product-sdk-contracts";
const mgr = ContractManager.fromClient(cdmJson, client.raw.assetHub, paseo_asset_hub, { signerManager: signer });
const c = mgr.getContract("mylib");
const v = await c.myView.query(arg);                 // auto dry-run via ReviveApi.call
const r = await c.myWrite.tx(arg);                   // dry-run -> weight/deposit -> Revive.call -> watch
// or address + ABI directly:
const k = createContractFromClient(client, paseo_asset_hub, "0x...", abi, { signerManager: signer });
await ensureContractAccountMapped(runtime, address, txSigner); // Revive.map_account once per account
```

- Also: `ContractManager.fromLiveClient` (CDM registry), `@parity/product-sdk-contracts/codegen` (`generateContractTypes`), `/pvm`, `/testing`.
- tx also exports `ensureAccountMapped`, `isAccountMapped`, `extractTransaction` and `applyWeightBuffer`.
- Recommendation: use contracts for typed ABI, auto dry-run and the mapping check, but keep viem for encoding custom calls. contracts depends on viem `^2.52.0` and polkadot-api `^3.2.1`.
- Useful deployed contracts are in `deploy/package/assets/environments.json` (paseo-next-v2) and `descriptors ./stacks` `STACK_DOTNS.paseo`:
  - Multicall3 `0xB4468000abD87D3c56cbFBd153161223D7b109e5`
  - DotNS registrar, resolver, contentResolver and popRules
  - STORE_FACTORY, USER_STORE_BEACON and LABEL_STORE_BEACON
- 0.17 metadata changes:
  - The `ReviveApi.call` return type changed: same arguments, different result type id.
  - `Revive.eth_call`, `eth_substrate_call` and `dispatch_as_fallback_account` changed.
  - `Revive.call` itself is unchanged.

### (d) People chain identity, usernames, individuality and PoP

- There is **no `Identity` pallet** on Paseo Next People/Individuality.
- Pallets on the chain: `People`, `PeopleLite`, `Resources`, `ProofOfInk`, `MobRule`, `Game`, `Score`, `NftCredits`, `Members`, `MembersNotifier`, `Coinage`, `Airdrop`, `PeopleAirdrops`, `Honour`, `ChunksManager`, `DummyDim`, plus Assets, AssetConversion, PoolAssets, PolkadotXcm, Proxy, Multisig, OriginRestriction, Sudo. Evidence: `descriptors/package/chains/paseo-individuality/generated/dist/paseo_individuality.d.ts`.
- **Reading identity, usernames and PoP: [LIVE-PRODUCT]** (see (a)).
- **`People.under_alias` origin and person-gated calls: [LIVE-PRODUCT]** through `withAsPerson`. The `AliasWithProof` variant is [PLANNED/UNCLEAR].
- **Game, ProofOfInk and Score: [LIVE-NOT-PRODUCT] for general products.** They are host and dim2-game oriented. The polkadot preset omits these testnet-only pallets (chain-client 0.14 `presets.ts`).
- **Profile: [LIVE-PRODUCT].** The user profile and avatar are stored as a DotNS `profile` text record. API in `@parity/product-sdk/profile`: `getProfile`, `getProfileRecord`, `prepareSetProfile`, `profileAvatar`, `loadAvatar`, `submitAvatar`, `verifyPublishedProfile`.
- **Contacts picker: [LIVE-PRODUCT].** `truapi contacts.pick()` returns an opaque handle that can be used as a transaction destination (the `contacts` field of createTransaction). `contacts.usernames` is dim2-only.

### (e) Reputation and attestations

**Attestation client: [PLANNED/UNCLEAR] on Paseo**
- The client exists in `@parity/product-sdk-reputation@0.3.0`:
  - `createAttestationClient(runtime, { serviceAddress, schemaRegistryAddress })`
  - `readSchema`, `readAttestation`, `readAttestations` (at most 100), `isActive`
  - `prepareAttestation` / `attest`, `prepareRevocation` / `revoke`, `readAttestedEvents`
- These are revive contracts (EAS-like). No AttestationService or SchemaRegistry address ships in the package, in `STACK_DOTNS`, or in `environments.json`. The caller must supply them.
- You could deploy your own copies of the contracts, which would be live but self-hosted. **What would settle it:** finding a published Paseo address (product-sdk repo or docs) or a DotNS record for the service.

**Honour tallies (read): [LIVE-PRODUCT]**
- `readHonourTally(peopleChain, subjectId)`, `readHonourTallies` (at most 1000), `honourSubjectId(DotNs | Tag | Item)`.
- These read the `Honour` pallet on People, which is present.

**Honour voting: [PLANNED/UNCLEAR]**
- The README says voting goes through the host's `honour.vote` / `honour.clear`. That domain is **absent in truapi 0.33.0**.

### (f) Statement store, chat and messaging

**Statement store pub/sub: [LIVE-PRODUCT]**
- It runs on the People/Individuality chain.
- The allowance record is `Resources.StatementStoreAllowances`. New in 0.17: `Resources.replace_statement_store_account`.

```ts
import { StatementStoreClient, ChannelStore, createTopic } from "@parity/product-sdk-statement-store";
const ss = new StatementStoreClient({ appName: "mylabel", defaultTtlSeconds: 30 });
await ss.connect({ mode: "host" });
const t = createTopic("room/42");
await ss.publish(bytesOrJson, { topic2: t, channel: "cursor", ttlSeconds: 60 });  // Result
const unsub = ss.subscribe(stmt => {...}, { topic2: t });                         // history replay, isComplete flag
const ch = new ChannelStore<State>(ss, { topic2: t }); ch.write(k, v); ch.onChange(cb); // last-write-wins
```

- Limits (SDK): `MAX_STATEMENT_SIZE = 512` bytes of data, `MAX_USER_TOTAL = 1024`, `DEFAULT_TTL_SECONDS = 30`. `StatementDataTooLargeError` is raised over 512.
- It is signaling, not storage, and best-effort.
- The host path is `createProofAuthorized` (sponsored by the allowance account) followed by submit.
- Needs `StatementSubmit` (implicit) and `StatementStoreAllowance`.
- Topics are blake2b hashes. Subscriptions filter with MatchAll or MatchAny.
- Evidence: `sdk-statement-store/package/dist/*.d.ts`; docs "Statement Store Reference" (22 Sep 2026) and "Statement Lifecycle" (29 Jun 2026).
- Use it for presence, cursors, invites, "new CID" announcements and cross-product signals: any product can subscribe to a well-known topic.

**Host chat: [LIVE-PRODUCT]** (TrUAPI `chat` domain; `getChatManager` in host)
- Calls: `createRoom({ roomIdSource, name, icon, config })`, `postMessage`, `actionSubscribe`, `setRoomFooter` / `setRoomMetadata` / `setRoomPreview`, `deleteRoom`, `updateFeed`, `onMessagesQuery`, `onUserAction`, `onReactionsQuery`.
- Message types: Text, RichText, Actions, File, Reaction, Custom.
- Limits: text 16 KiB, at most 32 actions, 32 media, custom payload 256 KiB, URL 2 KiB.
- Custom messages render through the Renderer protocol (l).
- The doc is marked "Provisional" ("Chat in the Polkadot App", 29 Jun 2026).

**E2E encrypted sessions: [LIVE-PRODUCT] in principle, but the API sits outside the product SDK**
- `@novasamatech/statement-store` (AES-GCM, sr25519 ECDH) provides these, but it is lower-level and host-oriented.
- For products, build your own with `crypto` and `keys` (i).

### (g) Bulletin storage and DotNS

**Bulletin cloud storage: [LIVE-PRODUCT]**

```ts
import { CloudStorageClient, calculateCid } from "@parity/product-sdk-cloud-storage";
const cs = await CloudStorageClient.create({ environment: "paseo", signer: txSigner });
const res = await cs.store(bytes).withChunkSize(n).withCallback(p => ...).send(); // -> CID
const data = await cs.fetchBytes(cid); const obj = await cs.fetchJson(cid);       // host preimage lookup
```

- Umbrella equivalent: `app.cloudStorage.upload/fetch/computeCid`, which return a Result.
- CIDs are CIDv1 with blake2b-256 and the raw codec. Large payloads are chunked under a DAG-PB manifest.
- Writes need a TransactionStorage **authorization** (a transaction and byte quota with an expiry), not a balance. A product gets it through `BulletinAllowance`.
- Check it with `checkAuthorization(api, addr)` / `getBulletinAllowanceStatus(api, slot)`. `authorizeAccount` is sudo-only.
- Reads are host-only (preimage lookup subscription). `preimage.submit` needs `PreimageSubmit`.
- Retention is about 2 weeks by default and renewable. Doc "Bulletin Chain" (22 Sep 2026), "Provisional", gives no byte limits.
- Public gateways: `https://paseo-bulletin-next-ipfs.polkadot.io` (environments.json).

**Renewal from a product: [PLANNED/UNCLEAR]**
- The `DataRenewal` pallet exists on Bulletin.
- The `@novasamatech/product-bulletin` README says renew is broken except on westend.
- **Plan for content expiring after about 2 weeks.** Keep the canonical small state in contracts, and re-upload or renew content that matters.

**DotNS: [LIVE-PRODUCT]** (revive contracts on Asset Hub, TLD `.paseo`)
- From `@parity/product-sdk/identity`:
  - `resolveDotNs(name, { runtime }) → Result<DotNsRecord | null>`
  - `reverseDotNs`, `isDotNsAvailable`
  - `setDotNsRecord(args, opts) → Result<BatchableCall[]>` (feed it to `batchSubmitAndWatch`)
  - `prepareDotNsRegistration`, `namehash`, `DOTNS_ADDRESSES`, `discoverDotNsAddresses`
- Text records carry the product manifest and `profile`. Asset Hub also has `DotnsGateway.reserve_name` / `register_name`.
- Recommended pattern (doc "Where to Store Data", 21 Oct 2026): a statement announces, the CID is pinned in a contract, and the content lives in Bulletin.

### (h) Local storage: [LIVE-PRODUCT]

- `createLocalKvStore({ prefix? })` provides `get`, `set`, `remove`, `getJSON` and `setJSON`. It is host-backed and per product, on the device only.
- TrUAPI `localStorage` also has `subscribe` (a change stream). Use `getHostLocalStorage()` for the raw form.

### (i) Keys and crypto: [LIVE-PRODUCT] (pure JS, no host grant)

- `deriveEntropy` (RFC-0007, host) gives deterministic per-product entropy. Seed a `KeyManager.fromRawKey(entropy32)` with it.
- Alternatively, use `KeyManager.fromSignature(sig, address, { salt })`.
- KeyManager functions: `deriveSymmetricKey(ctx)`, `deriveAccount(ctx)`, `deriveKeypairs()` (X25519 box plus ed25519), `exportKey`. `SessionKeyManager` keeps a BIP39 seed in the local KV.
- `@parity/product-sdk-crypto` provides `aesGcmEncrypt` / `Decrypt` (+Text, Packed), `xchacha*`, `sealedBoxEncrypt` / `Decrypt`, `boxEncrypt` / `Decrypt`, `deriveKey` (HKDF), `blake2b256`, `sha256` and `keccak256`.
- E2E recipe:
  1. Publish each user's X25519 pubkey (in a contract, a profile record or a statement). Individuality's `readCommunicationIdentifier` already exposes a 65-byte per-account key, for the game.
  2. Seal content to it with `sealedBoxEncrypt` or `boxEncrypt`.
  3. Store the ciphertext in Bulletin and announce the CID via the statement store.

### (j) XCM across Asset Hub, People and Bulletin: [PLANNED/UNCLEAR] from products

- `PolkadotXcm` is present on all three chains (`transfer_assets`, `limited_teleport_assets`, `send`, `execute`). Asset Hub has `DryRunApi`, `XcmPaymentApi` and `LocationToAccountApi`.
- No SDK helper exists, and no doc covers routes between the Paseo Next chains. HRMP channels and the teleport trust config are unverified.
- A product could build `PolkadotXcm.transfer_assets` through PAPI and sign it with the host, provided the host's ChainSubmit allows it.
- **What would settle it:** a `DryRunApi.dry_run_call` on Asset Hub against People and Bulletin destinations.
- The relay chain is **[LIVE-NOT-PRODUCT]**: there is no relay descriptor and it is not a product chain (doc "Networks").

### (k) Staking, nomination pools and OpenGov: [LIVE-PRODUCT] via PAPI (not exercised)

- Paseo Next Asset Hub has these pallets:
  - Staking: `Staking`, `NominationPools`, `DelegatedStaking`, `VoterList`, `MultiBlockElection*`, `StakingRcClient` (post-migration)
  - OpenGov: `ConvictionVoting`, `Referenda`, `Whitelist`, `Treasury`, `Bounties`, `ChildBounties`, `MultiAssetBounties`
- Runtime APIs: `NominationPoolsApi`, `StakingApi`.
- Example: `api.tx.NominationPools.join({ amount, pool_id })` or `ConvictionVoting.vote(...)`, then `submitAndWatch`.
- There are no SDK helpers. Whether testnet PAS balances on product accounts are enough, and whether referenda tracks are active, is unverified.

### (l) Renderer protocol and UI kits

**Renderer: [LIVE-PRODUCT]**
- `RendererNode` is a closed vocabulary: 11 node types, 12 modifiers, 9 colour tokens, 5 typography presets, and Materials shaders.
- It renders natively in chat custom messages, Pocket cards (`getPocketManager`) and widget faces (TrUAPI `expandedCard`, `renderer`).
- Author it in JSX with `@parity/product-sdk-react-renderer@0.11.0`. Validate with `@parity/product-sdk-renderer@0.14.0`: `validateFace`, `assertFaceValid`, `NODE_SCHEMA`, `MODIFIER_SCHEMA`, `androidLimits` (maxDepth 32, maxBytes 262144).
- Host wiring: `getRendererManager`, `registerRenderContext`, `renderFailure`.
- Manifest executables: `app | widget | funding | worker`.

**tr-ui 0.3.1: [LIVE-PRODUCT]**
- A web React kit with Tailwind v4.
- Components: Button, Card, Dialog, Tabs, Toaster, Address, Identicon, ProductHeader, Avatar, and more.
- Themes: berlin, lisbon, malta, tokyo. Storybook at paritytech.github.io/trUI.
- Pair it with `getThemeProvider()` / `getLocaleProvider()` to follow the host theme. It was last published Aug 2026, so check it matches the current host look.

### (m) Everything else

All [LIVE-PRODUCT] per the host 0.37.2 and truapi 0.33.0 surface unless noted:
- **Notifications:** `getNotificationManager().push({ text, title?, deeplink?, scheduledAt? })` and `cancel`. Scheduled delivery is RFC 0019. Needs the `Notifications` device permission.
- **Deep links and navigation:** `navigateTo(url)`.
  - DotNS URLs (`other.paseo/...`) open other products inside the container. This is the main product-to-product hop.
  - `polkadot:`, `polkadotapp:`, `mailto:` and `tel:` are free.
  - External https needs a `Remote` grant.
- **QR scanner:** `scanner.scan({ formats, prefix?, hint? })`. No permission needed.
- **Payments:**
  - `getPaymentManager` / `newPaymentId` (RFC-0006): `request`, `topUp`, `balanceSubscribe` (needs `BalanceAccess`).
  - `coinPayment` covers purses and cheques. `funding` and `fundingProvider` cover funding flows.
- **Pocket cards and widgets:** `pocket`, `expandedCard`.
- **Workers:** `worker.beginOperation` / `endOperation` keep a worker executable alive.
- **System context:** `system.info`, `getProductContext`, `getAppInfo()`, `isInsideContainer()`.
- **Chain helpers:** `getHostChainInfo` (Relay | AssetHub | People | Bulletin), `featureSupported` / `isChainSupported`, `getChainSpec`, `broadcastTransaction` / `stopTransaction`, `subscribeConnectionStatus`.
- **Product-to-product data:**
  - `trustedProducts` grants (context, storage, all) in the manifest.
  - Shared statement topics.
  - Shared contracts.
  - The NFT purse inboxes.
- **Game:** reminders and `contacts.usernames` are dim2-only: [LIVE-NOT-PRODUCT].
- **WebRTC:** the `WebRtc` permission exists. Its use is not documented: [PLANNED/UNCLEAR].
- **Camera, Microphone, Location and similar** are device permissions. Beyond the scanner, there is no capture API in truapi 0.33, so a product uses web APIs after the grant: [PLANNED/UNCLEAR].

---

## 2. Descriptors in 0.17.0 and a lean multi-chain client

`@parity/product-sdk-descriptors@0.17.0` exports:
- `./{polkadot,paseo,previewnet,devnet}-{asset-hub,bulletin,individuality}`
- `./stacks` (`STACK_GENESIS`, `STACK_TLDS`, `STACK_DOTNS`, `STACK_BULLETIN_RPCS`, `ENVIRONMENTS`, `environmentOfGenesis`)
- `./stacks/signed`

Removed since 0.14.0: `./kusama-asset-hub`. Added: `./polkadot-bulletin`, `./polkadot-individuality`, `./stacks`, `./stacks/signed`.

Paseo (Next v2) genesis hashes are unchanged between 0.14 and 0.17:
- Asset Hub `0x4349b00e…b57a`
- People/Individuality `0x4a2b5b73…ad48`
- Bulletin `0x8cfe6717…0a22`

Bundle cost:
- Each descriptor's metadata is a separate lazily imported chunk:
  - Paseo Asset Hub: metadata about 1.0 MB, metadataTypes about 154 KB, descriptors about 41 KB
  - Individuality: about 735 KB
  - Bulletin: about 258 KB
- Import only the chains you use.

Recommended:

```ts
// Smallest: name only the chains you need; shared, ref-counted client per genesis, routed through the host (no RPC URLs).
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { paseo_individuality } from "@parity/product-sdk-descriptors/paseo-individuality";
const client = await createChainClient({ chains: { assetHub: paseo_asset_hub, people: paseo_individuality } });
client.assetHub.query...; client.people.query...; client.raw.assetHub /* PolkadotClient */; client.destroy();

// Convenience: all three, env resolved from host genesis discovery; descriptors dynamically imported per env.
import { getChainAPI } from "@parity/product-sdk-chain-client";
const chains = await getChainAPI("paseo");   // { assetHub, bulletin, individuality, raw, destroy }
```

- `getChainAPI` validates the descriptor genesis against host discovery.
- For heavy pages, dynamic-import `paseo-individuality` only on the routes that need it.
- Both functions share connections across packages (contracts, cloud-storage, individuality), as long as all packages use the same chain-client instance. This is another reason to keep the versions lockstep.
- Evidence: `chain-client/package/src/{clients,presets,types}.ts`.

---

## 3. Breaking changes from the pinned set to latest

Method: no CHANGELOG ships in any product-sdk tarball, so these come from diffing the `src` of the old and new tarballs.

**descriptors 0.14.0 to 0.17.0**
- The `kusama-asset-hub` subpath is removed.
- **Runtime metadata changed on all three Paseo chains:**
  - Asset Hub code hash `0xd1ee06e7…d031` → `0x5f62373e…f30f`
  - People `0x69e7126f…7871` → `0xcc4449bb…0fa0`
  - Bulletin `0x5f6f2d48…ef6c` → `0xd49afc52…93ba`
- If the live chains run the new runtimes, 0.14 descriptors are stale. PAPI compatibility checks will reject calls whose types changed.
- Asset Hub calls whose type changed:
  - `Utility.batch`, `batch_all`, `force_batch`, `as_derivative`, `dispatch_as`, `with_weight`, `if_else`, `dispatch_as_fallible`
  - `Proxy.proxy`, `Multisig.as_multi`, `Scheduler.schedule*`, `Sudo.*`
  - `Revive.eth_call`, `eth_substrate_call`, `dispatch_as_fallback_account`
  - `Staking.set_staking_configs`
  - The `ReviveApi.call` result type
- **`batchSubmitAndWatch` uses `Utility.batch_all`, and `ReviveApi.call` is the team's dry run, so upgrading descriptors is the most important fix.**
- Unchanged on Asset Hub: `Revive.call`, Assets, Nfts and Scarcity calls. The Scarcity `Instances` storage type changed, and `ContractNfts` was added.
- New Asset Hub calls: `Balances.force_unreserve_named`, `AssetConversion.create_pool_with_fee` / `set_pool_fee`, `Referenda.slash_submission_deposit`, `Whitelist.remove_deferred_dispatch`, `Bounties.reclaim_bounty_funds`, `MultiBlockElectionSigned.claim_unpaid_reward`, `Staking.chill_inactive`.
- People changes:
  - Changed: `People.under_alias`, `PeopleLite.dispatch_as_signer`, `Game.schedule_games`, `Parameters.set_parameter`, `OriginRestriction.clean_usage`, and Utility, Proxy and Multisig.
  - New: Game round calls, `Game.claim_tenure_credits`, `Resources.replace_statement_store_account`.
  - Storage types changed: `StatementStoreAllowances`, `People`, `Participants`.
- No pallet was added or removed on any of the three chains.

**chain-client 0.13.12 to 0.14.2**
- The `Environment` type drops `"kusama"`.
- `"polkadot"` is now accepted (the polkadot preset excludes Game, Score, Airdrop, PeopleAirdrops and ProofOfInk).
- New exported type: `AnyPresetClient`. `getChainAPI()` with no argument returns `AnyPresetClient`.
- Environment and genesis data now come from `descriptors/stacks`.
- Requires descriptors 0.17.0 and host 0.37.2.

**host 0.36.0 to 0.37.2**
- No export changes in `index.ts`.
- `BULLETIN_RPCS` is now `Readonly<Record<Environment, readonly string[]>>`, sourced from `STACK_BULLETIN_RPCS`, and includes `polkadot`.
- `papi-provider` gains backoff and "steady follow" logic for hosts that keep dropping chainHead follows (issue #543).
- tx-creator comments are generalised. Behaviour is the same: AsPgas is filled with None on pipeline v1.
- It now depends on descriptors 0.17.0.

**signer 0.17.12 to 0.18.0** (behavioural, no API change)
- A host **sign-out** now clears the accounts (`accounts: []`, `selectedAccount: null`) and aborts a running `onConnect`, while the state stays `"connected"`.
- A later sign-in reselects an account and **fires `onConnect` again**.
- `HostProvider` status changes no longer trigger reconnect loops.
- Products must handle `selectedAccount` becoming null and `onConnect` running more than once. Resource allocation requests should be idempotent.

**tx 0.5.12 to 0.5.15**
- `src` is byte-identical. Only the dependency bumps differ (errors 0.3.0, keys 0.5.15).
- Signatures:
  - `submitAndWatch(tx, signer, { waitFor?, timeoutMs?, mortalityPeriod?, onStatus? }) → Result<TxResult, TxError>`
  - `batchSubmitAndWatch(calls, api, signer, { ...SubmitOptions, mode? })`

**address 0.3.1** is unchanged.

**Upgrade set:** host 0.37.2, signer 0.18.0, chain-client 0.14.2, descriptors 0.17.0, tx 0.5.15, errors 0.3.0, keys 0.5.15, with polkadot-api `^3.2.1`. These are exactly what `product-sdk@0.50.0` pins.

Untested risk: errors 0.2 → 0.3 may rename error classes. That was not diffed because the old errors tarball was not fetched.

---

## 4. Ideas the stack supports for cross-product interplay (all from LIVE-PRODUCT pieces)

1. **Shared identity spine.**
   - `getUserId().primaryUsername` and a DotNS `profile` record (avatar) give one recognisable identity across products.
   - Per-product ring-VRF aliases give sybil-resistant "one person, one vote" without linking products.
   - `readPersonhoodState` gates premium or fair features on Lite or Member status.
2. **Signal bus.** Well-known statement topics (for example `blake2b("ecosystem/<event>")`) let products announce events that other products subscribe to:
   - "new post CID", "match found", "listing created"
   - 512 bytes and a 30 s to a few minutes TTL, so carry pointers, not data.
3. **Content layer.** Bulletin CIDs (encrypted with `crypto` sealed boxes) plus a revive contract index for permanence. Re-upload or renew within about 2 weeks.
4. **Value layer.**
   - Assets and Scarcity NFTs on Asset Hub.
   - Contracts can now hold Scarcity NFTs (`ContractNfts`), which enables escrow, shops and game items moving between products.
   - Host payments and coin purses cover user-facing pay flows.
5. **Reputation.** Honour tallies are readable now. Attestations need self-deployed contracts until Parity publishes addresses.
6. **Native surfaces.**
   - Chat rooms with custom RendererNode messages (actionable cards in chat).
   - Pocket cards and widgets.
   - Scheduled notifications with deep links into the product.
   - `navigateTo("other.paseo/...")` handoffs.
   - The QR scanner for in-person flows.
   - `trustedProducts` for shared storage and context between a family of products.

---

## 5. Open items and what would settle them

| Item | Status | Settle by |
|---|---|---|
| Live runtime = 0.17 metadata? | Likely (latest SDK pins it) | `state_getRuntimeVersion` / metadata hash on Asset Hub and People Next |
| AttestationService on Paseo | Unclear | Published address in product-sdk repo or docs; DotNS lookup |
| Honour vote via host | Not in truapi 0.33 | Newer truapi release with an `honour` domain |
| AliasWithProof | Rejected on Paseo today | Runtime upgrade note in the docs |
| XCM between Paseo Next chains | Unverified | `DryRunApi.dry_run_call` from Asset Hub to People / Bulletin |
| Bulletin renew from products | Reported broken (novasama README) | Test `DataRenewal` via cloud-storage on Paseo |
| AutoSigning | NotAvailable on mobile | Docs or host release notes |
| WebRtc / camera capture APIs | Permission exists, no API | truapi release notes |
| Staking and governance with product accounts | Pallets present, untested | Dry-run `NominationPools.join` / `ConvictionVoting.vote` |

---

## 6. Primary docs read (developers.polkadot.com; "last updated" as shown on the page)

| Page | Last updated | Notes |
|---|---|---|
| `/llms.txt` | — | Index of `/apps` and `/reference/apps` |
| Statement Store Reference | 22 Sep 2026 | |
| Statement Lifecycle | 29 Jun 2026 | |
| Allowances and Permissions | 2 Sep 2026 | |
| Where to Store Data | 21 Oct 2026 | |
| Networks | 7 Oct 2026 | paseo = Paseo Next v2 (Parity, para 1500); devnet = PCF; polkadot and kusama presets not live per the doc, though chain-client 0.14 now accepts polkadot |
| Identity | 18 Sep 2026 | |
| Product SDK Individuality | 13 Nov 2026 | |
| Product SDK Statement Store | 2 Sep 2026 | |
| Product SDK Cloud Storage | 21 Oct 2026 | |
| Product SDK index | 24 Sep 2026 | Host getters "still settling"; ESM only; Node 20+ |
| Chat in the Polkadot App | 29 Jun 2026 | Provisional |
| Bulletin Chain | 22 Sep 2026 | Provisional; about 2-week retention; authorization quota; no byte limits stated |
| Ring VRF and Aliases | 29 Jun 2026 | |

Not read; useful next:
- `/apps/product-sdk/{contracts,keys,host,local-storage,tx,signer,chain-client}/`
- `/reference/apps/infrastructure/{dotns,hop}/`
- `/reference/apps/protocol/truapi/*`
- `/apps/tutorials/shared-todo-app/`
- paritytech.github.io/product-sdk/api

# Polkadot product prototypes: what is live, how it is built, and what to borrow

Research date: 2026-12-15. Window: commits since 2026-11-15.

All repos are cloned under `/home/user/research/repos/<owner>_<repo>/src`. Paths below are relative to that `src` unless they start with `/`.

Companion files (from earlier research):
- `/home/user/research/polkadot-stack.md`: SDK capability map
- `/home/user/research/product-design.md`

Repo content was read as data only. No dependencies were installed and no repo code was run.

---

## 0. Method and coverage

**How repos were found**
- Page 1 of 27 of github.com/orgs/paritytech/repositories (sorted by update).
- The JavaScript-language filter page.
- Web search.
- Greps of the cloned repos for other `paritytech/*` repos and `.dot`/`.paseo` names.
- `git ls-remote` probes of guessed `*-community` names.

**What could not be read**
- The fetch service rate-limited org pages 2+ and the TypeScript filter page.
- GitHub code search is refused by robots.txt.
- Raw `curl` to github.com is denied by the proxy policy.

So there may be more prototypes on later org pages that were not found.

**Private repos** (referenced, but clone needs credentials): shaderlab-spa, polkadot-design-reference, coffer, polkadot-desktop, bulletin-deploy.

**How dates were checked**
- `git fetch --depth 1 origin '+refs/heads/*:refs/remotes/origin/*'`.
- Then `for-each-ref --sort=-committerdate`.
- Dependabot-only branches and commits are ignored.

**Excluded as stale** (last real commit before 2026-11-15):

| Repo | Last real commit | Note |
|---|---|---|
| festival | Jul 14 | |
| onchain-arcade | Oct 26 | 11 mini games, no LICENSE |
| playground-app-community | Sep 14 | |
| playground-app-template | Sep 29 | |
| vocabulario-community | Jun 17 | |
| t3rminal | Jul 23 | superseded by terminal-community |
| w3spay | Jun 17 | |
| localdot-community | Jun 11 | |
| polkadot-apps | old | |

---

## 1. Kept prototypes (real commits since 2026-11-15)

| Repo | Last real commit | Licence | What it is | Polkadot tech |
|---|---|---|---|---|
| **individuality-apps** | Dec 15 | GPL-3.0-or-later | Two cooperating products. **Jollity** (`dim2`): a live video party game with a daily scratch card. **Humanity** (`peopl`): a personhood membership card. Plus workers. | chat bots and rooms, Pocket cards, scheduled notifications, statement store as WebRTC signalling, ring-VRF account proofs, coinage `topUp`, trustedProducts cross-storage, `navigateTo` |
| **host-playground** | Dec 9 | Apache-2.0 | Every TrUAPI call behind a button, plus an echo-bot worker (`host-playground.paseo`). | All of TrUAPI. The best reference cookbook. |
| **terminal-community** (T3RMINAL) | Dec 14 | GPL-3.0-only; contracts MIT | Merchant point of sale. QR/NFC coinage cheque payments, receipts, daily Bulletin reports. | coinage cheques over the statement store, `payment.topUp`, Bulletin, index contract, Pocket card, deep links, NFC/printer host extensions |
| **getcash-community** | Dec 15 | GPL-3.0-or-later | Buy or fund CASH: PSM/AssetConversion, then XCM teleport to People, then host top-up. Nuxt app plus a chat worker. | permissions front-loading, XCM, coinage, chat worker |
| **scarcity-stash-community** (Collectibles / `stash`) | Nov 20 (bump Dec 14) | GPL-3.0-only | NFT collectibles from Jollity play, minted into an NFT purse. | NFT purses, a foreign product account (`dim2` index 1), cross-storage read, PGAS |
| **browse** | Dec 1 | app GPL-3.0 (README badge says AGPL); `browse-sdk` Apache-2.0 | Personhood-gated publisher registry with attestations and ranking. A widget executable. | IPersonhood precompile in Solidity, context aliases, EAS-like resolvers, widget manifest |
| **substrade-hub** | Dec 11 | MIT | On-chain limit order book with XCM settlement. | Revive contracts, XCM, eth-rpc caveats |
| **product-sdk** | Dec 11 | Apache-2.0 | The official SDK and about 12 examples (pocket card, statement store, cloud storage, contracts, tx, nfts, profile, reputation, keys). | everything |
| **contract-dependency-manager** (CDM) | Dec 2 | Apache-2.0 | npm-like on-chain contract registry, `cdm i`, typed clients. | ContractRegistry, ABIs on Bulletin |
| **polkadot-app-design-system** | Dec 14 | Apache-2.0 | Design tokens and components matching the app. | theme tokens (Fg*/Bg*, TitleMediumRegular…) |
| **dotns-sdk** | Dec 15 | MIT | dotNS names, text records, contenthash. | dotNS |
| **statement-store-tools** | Dec 15 | GPL-3.0 | Statement store CLI and debugging tools. | statement store |
| **polkadot-mobile-datastore-contract-community** | Nov 19 | GPL-3.0-only | AccountDataStore: `registerCoinageInstallation(bytes)`, `getCoinageInstallations(address)`. | Revive contract |
| dotli-community (host) | Dec 15 | AGPL-3.0 | The web host (dot.li): CAR/Service Worker VFS. | host |
| trinity-user-agents (host) | Dec 15 | MIT | Host implementation, product-manifest design docs, RFCs. | host, RFCs |

**External (requested)**

| Repo | Last commit | Licence |
|---|---|---|
| **lovelaced/mandate** | master and `pointille-press` Dec 12 | AGPL-3.0-or-later; `contracts/` MIT; Bricolage font OFL |
| **Shawntabrizi/polkadot-chat-agents** | master Dec 14, v0.11.0, 402 commits | MIT |

---

## 2. SDK call cookbook (file paths + excerpts)

### 2.1 Host bootstrap and product identity

- **`paritytech_host-playground/src/apps/app/lib/app.ts`**: `createApp({ cloudStorage: false })`.
  - Pitfall: an eager Bulletin follow corrupts the chainHead.
- **`paritytech_host-playground/src/apps/app/lib/dotns.ts`**: find your own product id.
  ```ts
  const ctx = await truApi.system.getProductContext();
  const productId = ctx.value.productId; // fallback: parse location host
  ```
- **`lovelaced_mandate/src/studio/src/lib/owner/session.ts`**: the signer manager and the chain client.
  ```ts
  const manager = new SignerManager({ dappName: PRODUCT_ID, persistence: null });
  await manager.connect(inHost ? "host" : "dev");
  const client = createClient(getHostProvider(ASSET_HUB_NEXT_GENESIS));
  const api = client.getUnsafeApi();
  ```

### 2.2 Product accounts, fees (PGAS) and contract calls

**`lovelaced_mandate/src/studio/src/lib/owner/session.ts`** is the clearest end-to-end Revive flow.
```ts
const signer = getAccountsProvider().getProductAccountSigner(
  { dotNsIdentifier, derivationIndex: 0, publicKey }, { txExtVersion: 1 }); // v1 required on AH Next
// ensureFees
const bal = await api.query.Assets.Account.getValue(2_000_000_000 /*PGAS*/, addr);
if (!bal || bal.balance < 10_000_000_000n)
  await requestResourceAllocation([{ tag: "SmartContractAllowance", value: { tag: "Index", value: 0 } }]);
// ensureMapped
if (!(await api.query.Revive.OriginalAccount.getValue(h160))) await api.tx.Revive.map_account().signAndSubmit(signer);
// dry-run then send
const dry = await api.apis.ReviveApi.call(addr, hub, 0n, undefined, undefined, data);
api.tx.Revive.call({ dest: hub, value, weight_limit: 2x(dry.weight_required),
  storage_deposit_limit: 2n * dry.storage_deposit.value, data });
```
- `nameOf(payee)` dry-runs `name()` (selector `0x06fdde03`). This shows shop names in the UI.

**`paritytech_host-playground/src/apps/app/lib/tests/*.ts`**
```ts
const account = await provider.getProductAccount(await getSelfDotNs(), 0);
const signer = provider.getProductAccountSigner(account);
tx.createSubmitAndWatch(signer, { customSignedExtensions: { AsPgas: { value: undefined } } });
```
- `ensureSmartContractAllowance` reads `Pgas.PgasAssetId` rather than hard-coding the id.

**`paritytech_product-sdk/src/product-sdk/examples/contracts-demo`**: typed contracts via CDM.
```ts
const account = await manager.getProductAccount("contracts-demo.dot", 0);
const chain = await getChainAPI("paseo");
const cm = ContractManager.fromClient(cdmJson, chain.raw.assetHub, paseo_asset_hub, { signerManager });
await ensureContractAccountMapped(runtime, address, signer);
await contract.getReportCount.query(shopKey);
await contract.storeDailyReport.tx(day, cid, { signer });
```
- This calls **T3RMINAL's** `@t3rminal/bulletin-index` contract from another product through a `cdm.json` snapshot (registry `0xa7ae171c…`, address `0xD35CFc6E…`). This is the canonical cross-product contract pattern.

**`examples/tx-demo`**: `submitAndWatch(tx, signer, {...})` and `batchSubmitAndWatch(calls, chain.assetHub, signer)`.

### 2.3 Resource allocation and permissions
- **`host-playground/.../tests/`**: three calls.
  - `requestPermission`
  - `requestDevicePermission`
  - `requestResourceAllocation`, with outcomes `Allocated | Rejected | NotAvailable`
- **`paritytech_getcash-community/src/lib/host-frontload.ts`**: ask for everything once at launch, so prompts do not interrupt the flow later.
  ```ts
  await requestPermission({ tag: "Remote", value: { domains } });
  await requestPermission({ tag: "ChainSubmit" });
  // plus a warm balance read
  ```

### 2.4 Statement store (ephemeral pub/sub)

**Draft shape** (`host-playground/.../tests/statements.ts`, `shared.ts`)
```ts
const draft = { proof: undefined, decryptionKey: undefined, expiry: createExpiryFromDuration(ttl),
  channel: undefined, topics: [sha256(topic)], data: toHex(bytes) };  // no topics => rejected "noTopics"
const proof = await createProofAuthorized(draft);
await statementStore.submit({ ...draft, proof });
statementStore.subscribe({ matchAny: [topic] }, page => ...);
// expiry = (BigInt(unixSecs + ttl) << 32n) | seq
```

**High-level client** (`product-sdk/examples/statement-store-demo/src/main.ts`)
```ts
const client = new StatementStoreClient({ appName });
await client.connect({ mode: "host", accountId: [address, 0] });
const r = await client.publish(data, { topic2: "e2e-room" }); // Result
client.subscribe(cb);
const channels = new ChannelStore(client); channels.write(name, value); channels.onChange(...);
```

**Proof as another account** (`paritytech_individuality-apps/src/apps/jollity-app/lib/host/statement-store.ts`)
```ts
const proof = await truApi.statementStore.createProof({
  productAccountId: { dotNsIdentifier: asProductId("dim2.paseo"), derivationIndex: { tag: "Index", value } },
  statement: { expiry, channel, topics, data } });
await store.submit({ ...statement, proof });
store.subscribe({ matchAny }, page => ...); // resubscribe on drop
```
- The proof is made as the *player's* account, because the Game pallet grants the allowance there.
- `createProof` is marked deprecated.
- `packages/jollity-statement-core` is a WebRTC video-mesh signalling layer, sealed with ECDH.

**Outside a host** (`lovelaced_mandate/src/daemon/src/transports/statement.ts`)
- Uses `@novasamatech/statement-store` `createLazyClient` and `createPapiStatementStoreAdapter`.
- Topics: `blake2b("mandate/receipt-ann/1")` and `blake2b(agentPubkey)`.
- Calls: `prover.generateMessageProof`, `store.submitStatement`, `subscribeStatements({matchAny})`.

**Size limit, resolved**
- The `@novasamatech/statement-store` source (`dist/session/core.js`) says the chain caps one statement at about 500 KiB total encoded size: `DEFAULT_MAX_REQUEST_SIZE = 498*1024`, and `DataTooLargeError.available` is authoritative.
- Android chat uses 100 KiB.
- The "512-byte" figure in the product-sdk statement-store SKILL.md looks wrong (perhaps it meant KiB).
- The real constraint is per-account **allowance**:
  - Polkadot: 15 statements / 51,200 B
  - Paseo Next: 50 statements / 102,400–512,000 B
- Chat agents chunk at about 4,000 B.

### 2.5 Bulletin / cloud storage
- **`product-sdk/examples/cloud-storage-demo`**
  ```ts
  const client = await CloudStorageClient.create({ environment: "paseo", signer: createLazySigner(() => manager.getSigner()) });
  const { cid, blockNumber, size } = await client.store(bytes).send();
  const bytes = await client.fetchBytes(cid);
  ```
- Also: `lovelaced_mandate/src/daemon/src/transports/bulletin.ts` and `polkadot-chat-agents/.../bot-core/lib/bulletin.mjs` (attachments).
- Scarcity-stash caches verified content by CID in IndexedDB.

### 2.6 Chat: bots, rooms, custom cards (workers)

**`lovelaced_mandate/src/studio/src/worker/main.ts`** is the best single example.
```ts
const chat = await getChatManager();
const roomId = await chat.registerRoom({ roomIdSource: "mandate", name: "Mandate", icon,
  config: { productSource: false, reactionDetails: false, reportSeen: false } });
chat.sendMessage(roomId, { tag: "Text", value: { text } });
chat.sendMessage(roomId, { tag: "Custom", value: { messageType: "approval", payload: "0x01" } }, { alt });
chat.onCustomMessageRenderingRequest(req => ({ subscribe(observer) {
  observer.next(tree);                         // RendererNode JSON
  req.subscribeActions(actionId => { /* approve / decline */ });
}}));
chat.subscribeAction(a => { if (a.payload.tag === "MessagePosted") ... });
(await getNotificationManager()).push({ text });
// state: getHostLocalStorage().readJSON/writeJSON (worker restarts); poll contract every 15 s
```

**RendererNode example**
```json
{"tag":"Text","value":{"modifiers":[],"props":{"style":"TitleMediumRegular","color":"FgSecondary"},
 "children":[{"tag":"String","value":{"text":"Approve 12 PAS to Pointillé?"}}]}}
```
- Button props: `{text, variant:"Primary"|"Secondary", enabled, loading, clickAction}`.
- Layout: a Column with a `Padding` modifier.

**Other chat examples**
- `paritytech_host-playground/src/apps/worker/index.ts`: echo bot.
  - `registerBot` and `registerRoom`.
  - A room status of `"New"` triggers a greeting.
  - `subscribeAction` for MessagePosted Text.
- `paritytech_individuality-apps/src/apps/jollity-worker/src/host.ts` and `index.ts`:
  - `chat.registerBot({botId,name,icon})` is refused on iOS and Android, so fall back to `registerRoom`.
  - `truApi.chat.setRoomFooter({roomId, footer})`.
  - Notifications: `notifications.push({ text, scheduledAt, deeplink })` and `notifications.cancel(id)`.
  - Daily Dollar scratch card.

### 2.7 Pocket cards (live wallet cards drawn by a worker)

**`product-sdk/examples/pocket-card-example/src/worker.tsx` and `face.tsx`**
```tsx
const pocket = await getPocketManager();
drawPocketCard(pocket, CARD_ID, <LoyaltyCard/>);   // @parity/product-sdk-react-renderer
// face: <Column><Row><Text style="TitleMediumRegular" color="FgSuccess">…</Text></Row><Button …/></Column>
// state lives at module scope + useSyncExternalStore (tree remounts every time card comes on screen)
```

**Manifest** (`manifest/worker.json`)
```json
{"$v":1,"kind":"worker","entrypoint":"worker.js","includes":{"pocket":true},
 "pocket":{"cards":[{"id":"loyalty","title":"Loyalty","preview":"pocket/partial.json"}]}}
```
- Gotchas:
  - The worker must be minified ASCII.
  - Faces are about 12 KB each; the Android cap is 256 KB.
  - A card id mismatch silently keeps the static face.

**Lower-level** (`individuality-apps/src/apps/humanity-worker/src/pocket-card.ts`): `pocket.drawCard(id, async send => ...)`, with "materials" and a fallback.

### 2.8 Payments (coinage)

**Top-up from a product account** (`individuality-apps/src/packages/humanity-shared/src/chain/coinage-top-up.ts`)
```ts
payments.topUp({ id: newPaymentId(), amount,
  source: { tag: "ProductAccount", value: { derivationIndex: { tag: "Index", value: n } } } });
```

**Balance** (`coinage-balance.ts`): `payments.subscribeBalance(cb)`, handling `.onInterrupt`.

**Cheques, point-of-sale side** (`paritytech_terminal-community/src/lib/payments/coinage/`, with `lib/host/payments.ts` as a codec-tolerant adapter)
- Merchant shows a QR / NFC URI: `polkadotapp://pay/cheque?id=&amount=&key=<base64url X25519>&name=`.
- The payer's wallet posts an ECIES-sealed cheque to topic `blake2b256("pay-w3s:"+id)`.
- The merchant claims with `payment.topUp(id32)`.
- `subscribeTopUpStatus` moves through Detecting, then Claiming, then Claimed{finalized}, ClaimedPartially or NotClaimed.
- Receipt QR: `polkadotapp://receipts.paseo/r?v=1&id=…` opens the Pocket Receipts product.
- NFC: `window.host.ext.nfc.present(uri)`; there is also a printer extension.

### 2.9 Personhood / identity

**Ring-VRF alias** (`individuality-apps/src/packages/humanity-shared/src/chain/ring-vrf-proof.ts`)
```ts
const { proof, contextualAlias: { context, alias }, ringIndex, ringRevision } =
  await truApi.account.createAccountProof({ keyHandle,
    context: { productId: asProductId(id), suffix: { tag: "Index", value } }, ringLocation, message: hex });
```
- `bind-resources-alias.ts` uses `withAsPerson`.

**Solidity personhood gate** (`paritytech_browse/src/…/Publisher.sol`)
- IPersonhood precompile at `0x000000000000000000000000000000000a010000`.
- `personhoodStatus(address, bytes32 context)` returns `{status 0/1/2, contextAlias}`.
- `personhoodInfoByProof(request)`.
- `publish(label, ProofVerificationRequest)` is rate-limited per context alias: Lite 1/day, Full 5/day.
- Proof builder: `apps/registry/scripts/build-publish-proof.ts`.

**Lite-person username** (`polkadot-chat-agents/.../bot-core/lib/register.mjs`)
- Bandersnatch proof.
- `people-directory.mjs` reads `Resources.Consumers`, `UsernameOwnerOf` and `DotnsGateway.AccountNames`.

**Reputation and profile** (product-sdk examples)
- `reputation-example`: `readHonourTally`.
- `profile-example`: `getProfileRecord`, `prepareSetProfile`, `submitAvatar`, `verifyPublishedProfile`, `loadAvatar` (dotNS `profile` text record).

### 2.10 NFTs
**NFT purse** (`paritytech_scarcity-stash-community/src/src/entities/nfts/stashPurse.ts`)
```ts
const m = await getNftPurseManager();
await m.listPurses({ owner: { tag: "Product", value: asProductId(id) } });
await m.createPurse({ name: "stash" });
await m.createItems({ purse, count: 1 });
await m.queryPurse({ purse, page, pageSize: NFT_PURSE_MAX_PAGE_SIZE });
```

**`product-sdk/examples/nfts-demo`** calls:
- `getCollections`
- `getCollectionItems`
- `getVerifiedArtwork`
- `getClaims`
- `previewClaim`
- `getInstanceDisplays`
- `getClaimableCollections`

### 2.11 Misc host calls

**`host-playground/.../tests/`**
- `deriveEntropy(bytes)`
- `navigateTo(url)`
- `getPaymentManager().subscribeBalance`

**`individuality-apps/src/apps/jollity-app/lib/host/navigate.ts`**: navigateTo returns a Result. Useful targets:
- `https://dim2.paseo`
- `polkadotapp://pocket/open?product=<id>&card=<id>`
- `polkadotapp://settings/notifications`

iOS drops the path, so pass state through host storage.

**Other truapi calls** (trinity-user-agents RFCs and truapi client)
- `contacts.pick()` returns an opaque handle. Listing it in `signing.createTransaction({contacts})` makes the host substitute the account, so the product never sees the address.
- `scanner.scan({formats, prefix})`.
- `worker.beginOperation/endOperation` keeps a worker alive through long jobs.

**`product-sdk/examples/keys-demo`**: `SessionKeyManager` and `createLocalKvStore`.

---

## 3. Cross-product interplay patterns

1. **trustedProducts grants**, declared in the manifest of the product being accessed. Example from Humanity's manifest:
   ```json
   "trustedProducts": { "back-me-up": ["context"], "dim2": ["context","storage"], "dim2next": [...] }
   ```
   - Labels have no TLD.
   - Scopes are `all | storage | context`.
   - Spec: `paritytech_trinity-user-agents/src/docs/design/product-manifest.md`.
   - Deploy: `paritytech_individuality-apps/src/deploy/bulletin-deploy.config.ts` reads `DEPLOY_TRUSTED_PRODUCTS`.
   - Needs truapi-host 0.17 or newer and bulletin-deploy 0.19 or newer.
2. **Cross-storage read** (`apps/humanity-app/src/features/card/chain/game-registration-read.ts`):
   ```ts
   const r = await (await getTruApi()).localStorage.read({ product: asProductId("dim2.paseo"), key });
   // hex or AccessNotGranted
   ```
   - Reads only, never writes. Each product writes its own copy; readers merge and take the latest.
   - Shared keys and shapes live in `packages/shared-records`.
   - Scarcity-stash reads `jollity.chest` the same way (`selections.ts`).
3. **Acting as another product's account** with a `context` grant.
   - `scarcity-stash-community/src/src/entities/credits/creditAccount.ts`: `getProductAccount("dim2.<tld>", 1)` signs `NftClaims.claim` as Jollity.
4. **Shared contracts through the CDM registry.** product-sdk's contracts-demo uses T3RMINAL's index contract by package name (`cdm i -n paseo @t3rminal/bulletin-index`). It is pinned in `cdm.json` and typed in `.cdm/contracts.d.ts`.
5. **Shared statement topics**, e.g. a cheque topic `blake2b256("pay-w3s:"+id)` between the payer's wallet and the merchant's point of sale. Mandate uses an announcement topic plus a per-agent topic.
6. **Deep links as product glue**:
   - `polkadotapp://<name>.paseo/...`
   - `pocket/open?product=&card=`
   - `pay/cheque?...`
   - `receipts.paseo/r?...`
   - `settings/notifications`
7. **Chat as a cross-product surface**:
   - Workers post custom cards with buttons; actions route back to the worker.
   - Chat-agent bots emit tx-intent buttons (spec 0007) that the app signs.
8. **Personhood as a shared primitive**: the same ring-VRF context alias gates rate limits (browse), membership (Humanity) and usernames (chat agents).
9. **Contacts handle substitution** gives privacy-preserving payments and invites between products.
10. **Widgets**: `kind:'widget', dimensions:{height:[1,2,4,0], width:2}` (browse) puts a product's live tile onto the home surface.

---

## 4. Deep study: lovelaced/mandate

**What it is:** an AI agent with a contract-enforced spending leash on Paseo Asset Hub Next.
- **Owner key:** sets caps (per payment, per period), an allowlist and an expiry. It can pause, unpause or revoke.
- **Session key:** the agent itself. It can only `execute` within the rules.
- **Linked phones (up to 4):** approve or decline over-cap requests. Each joins via a signed invite digest.
- **Receipts:** every action produces a hash-chained, signed receipt. Merkle checkpoints are committed on chain. A watcher CLI verifies them.
- **Rulebook hash:** names the model; Claude is the "brain".
- **Studio:** a web app (React + gsap) with an Audit page, deployed as mini app `mandateapp.paseo`.
- **Hub contract:** `0xd997cf28c337d5fe88cd73c0ad5af3b2632012d3`.

**`contracts/src/MandateHub.sol`** (799 lines, MIT):
- Mandate lifecycle: `createMandate`, `setAllowlist`, `setCaps`, `setExpiry`, `rotateSessionKey`, `heartbeat`.
- Spending: `execute`, `canExecute` (view, used for previews).
- Phones: `invitePhone`, `phoneInviteDigest`, `acceptPhone(id, sig)`.
- Approvals: `requestApproval`, `approveRequest(id, n)`, `declineRequest`, `withdrawRequest`, `executeApproved`, `executeWithApproval`, `approvalRequestOf`.
- Kill switch: `pause`, `unpause`, `revoke`.
- Audit: `checkpoint(id, root, fromSeq, toSeq)`.
- Challenge game: `bond`, `challenge`, `respond`, `resolve`.

**`contracts/src/TaskEscrow.sol`**: `createTask`, `claim`, `submit`, `release`, `dispute`, `resolve`.

**Worker** (`studio/src/worker/main.ts`):
- A "product bot" room that posts approval cards with Approve and Decline buttons.
- It pushes notifications, polls the hub every 15 s, and persists state in host local storage.

**Build** (`studio/scripts/build-worker.mjs`):
- esbuild with `minify`, `charset:"ascii"` and a post-build non-ASCII check (the host reads worker JS as Latin-1).
- Patches the truapi `HostChatCreateRoomRequest` codec (icon `Option<str>`, two-field config) to match app build 1100.
- This is an example of **codec drift between SDK and app** and how to survive it.

**Deploy** (`studio/polkadot-app-deploy.config.mjs` and `ops/PUBLISH.md`):
- Domain `mandateapp.paseo`. Executables: `app` (./dist) and `worker` (./dist-worker, `includes:{chat:true,pocket:false}`).
- Use polkadot-app-deploy 0.24 or newer. `login` works by phone QR.
- Names must end `.paseo`; 6–8-character names are closed.
- Deploy the worker to `worker.<name>` with `--js-merkle --no-manifest`.
- Writing the manifest record fails for a phone-owned name (setResolver reverts), so nightly builds are side-loaded through Debug → Product bots.
- dotli serves CAR archives via a Service Worker VFS, so use relative paths and a single origin.
- Deep link: `polkadotapp://mandateapp.paseo/`.

**`pointille-press` branch** (commit 3e90545, "the agent buys prints and art-directs them"):
- `daemon/src/planner/shop.ts`:
  - `PRESS_ABI` = `order(uint8 size, bytes recipe) payable`, `catalog() uint128[4]`.
  - `buildRecipe()` uses a strict art-direction schema and keeps JSON at 600 bytes or less.
  - `orderCallData()` builds the call data.
- The agent tools are `shop_catalog` and `order_print`.
- The agent pays *through the mandate*, with the recipe as call data. Shop: `0xab922944ef79094ae4638f3937dcadf620d71839`.
- Sizes "card" and "print" are under cap and pay automatically. "Poster" and "mural" exceed the cap and trigger a phone approval card.
- A live print page renders the result.
- You can chat with the agent from the app via polkadot-chat-agents (`--via contact --bot`; needs pca PR #21).

**Takeaways**
- The best demo of "AI plus on-chain guardrails plus human-in-the-loop on the phone".
- The approval card in chat is the UX centrepiece.
- The contracts are MIT, so they are reusable.
- The studio and daemon are AGPL; use them for inspiration only, unless the product accepts AGPL.

---

## 5. Deep study: Shawntabrizi/polkadot-chat-agents (MIT)

**What it is:** turns Claude Code, Codex, opencode, Hermes or OpenClaw into end-to-end-encrypted chat contacts in the Polkadot app, over the statement store.
- CLI: `pca create | run | deploy`.
- Dependencies: `@novasamatech/statement-store` 0.7.9, papi 2.1.7.

**`bot-core/lib` modules**
- **`buttons-block.mjs`:** the LLM ends its reply with a fenced `buttons` JSON block, which is parsed into spec-0006 buttons. Actions are `command`, `callback`, `url` or `tx`. A tx action is a spec-0007 TxIntent:
  ```json
  {"version":1,"chainId":"<genesis>","calls":[{"kind":1,"to":"0x…","data":"0x…","value":"0",
   "gasRefTime":"…","gasProofSize":"…","storageDepositLimit":"…"}],
   "display":{"title":"Vote YES","description":"…","amount":"1","asset":"PAS"},
   "dryRunRequired":true,"expiresAt":1765000000}
  ```
- **`revive-chain.mjs`:** `reviveIntentLimits` = 1.5× the dry-run weight, plus deposit headroom.
- **`dao.mjs`:** group proposals with vote buttons, against `contracts/dao`.
- **`flip.mjs`:** coin flip with stake buttons.
- **Others:** `color.mjs`, `meter`, `faucet`.
- **Identity:** `register.mjs` (lite-person username via Bandersnatch proof) and `people-directory.mjs`.
- **Plumbing:**
  - `groups-v2.mjs` (spec 0011)
  - `hop-client.mjs` (HOP file transfer)
  - `bulletin.mjs` (spec 0012 attachments)
  - `statement-budget.mjs`
  - `outbound-lanes.mjs`
- Also implements RFC-0003 (deletion) and RFC-0007 (cancel).

**Protocol lessons** (`docs/explanation/protocol.md`)
- Crypto: X25519, then HKDF, then ChaCha20-Poly1305.
- You must poll **per-device channels**.
- You must **ACK**, or the app resends.
- **One statement per (account, channel).** A second submit silently replaces the first, so use multiple outbound lanes.
- Chunk replies at about 4,000 B.
- Allowance limits:
  - Polkadot: 15 statements / 51,200 B
  - Paseo Next: 50 / 102,400 (or 512,000) B
  - Devnet: 50 / 512,000 B
- The node silently evicts the lowest-priority statements. Group statements have lower priority (`accountFull`).
- Heartbeat every 120 s.
- Run exactly one process per bot identity.

**Takeaways**
- The richest reference for chat UX: buttons, tx intents, groups and attachments.
- MIT, so it can be reused freely.
- Pairs naturally with mandate: the agent chats in the app, and the mandate leashes its spending.

---

## 6. Pitfalls checklist

**Workers**
- Ship worker JS as minified, **ASCII-only** code; the host reads it as Latin-1.
- Chat icons must be 64 KiB or less, as a data: URL.
- Pocket faces are about 12 KB each; the total cap is 256 KB on Android.
- Worker state does not survive restarts. Persist it in host local storage, and keep render state at module scope.

**Codecs and versions**
- **Pin truapi.** Have exactly one `product-sdk-host`/`truapi` in the lockfile.
- A codec mismatch shows up as "Malformed protocol error payload".
- Mandate patches the codec for app build 1100. See `individuality-apps/src/docs/host-wire.md`.

**Chain**
- On Asset Hub Next, use **`txExtVersion: 1`** and the **`AsPgas`** extension; otherwise you get Invalid/Payment.
- Request `SmartContractAllowance` when PGAS is low.
- Call **`Revive.map_account`** before the first contract call.
- eth-rpc indexes logs only from `Revive.eth_transact`. Events from host-submitted `Revive.call` are missing from `eth_getLogs`, so read views or scan blocks (substrade-hub).

**Statement store**
- One statement per (account, channel); later submits replace earlier ones.
- Allowances are small, and eviction is silent.
- A statement needs at least one topic.
- Expiry encoding: `(unixSecs<<32)|seq`.

**Host behaviour** (`individuality-apps/src/docs/known-issues.md`)
- Host calls can hang for about 120 s. Bound every call (15 s for reads).
- The host loses its chain subscription in the background.
- The MessagePort can die. Reload after 2 s, at most 3 times per 10 minutes.
- A product cannot close itself.
- `registerBot` is refused on iOS and Android, so use `registerRoom`.
- iOS draws Secondary buttons white on white, so prefer Primary.
- iOS `navigateTo` drops the path.

**Deploy**
- Names end `.paseo`; 6–8-character names are closed.
- A phone-owned name cannot write the manifest record.
- Deploy the worker with `--js-merkle --no-manifest`.
- dotli serves only relative paths from a single origin.
- Check that the worker bakes in the same domain as the app, because chat card buttons navigate by name.

**Host-playground:** don't enable the eager Bulletin follow (`cloudStorage:false`).

**Product labels:** `dim2`, `peopl` and `stash` are protocol ids. Grants use labels with no TLD.

---

## 7. Licences: what can be reused

**Free to reuse with attribution**
- Apache-2.0: product-sdk, host-playground, CDM, polkadot-app-design-system, browse-sdk.
- MIT: polkadot-chat-agents, substrade-hub, dotns-sdk, trinity-user-agents, mandate `contracts/`, terminal-community contracts.

**Copyleft: inspiration only, unless the product accepts the licence**
- GPL-3.0: individuality-apps, terminal-community app, getcash-community, scarcity-stash-community, browse app, statement-store-tools, mobile-datastore contract.
- AGPL-3.0: mandate studio and daemon, dotli-community.

**No licence:** onchain-arcade (stale anyway). All rights reserved; do not copy.

---

## 8. Most impressive interaction ideas to build on

1. **Contract-leashed AI agent.**
   - Chat approval cards and phone Approve/Decline for over-cap spends.
   - Live audit receipts with Merkle checkpoints.
   - The agent art-directs and buys physical goods (mandate + pointille-press).
2. **LLM bots that speak in tx-intent buttons.** Group DAO votes, coin flips and faucets run in E2E chat; the app signs dry-run-checked intents (chat-agents).
3. **Three products cooperating via trustedProducts.**
   - A live video party game, with WebRTC signalling over the statement store and personhood-gated play.
   - It feeds a membership card and an NFT collectibles product: cross-storage reads, signing as a partner's account, Pocket hand-off deep links (individuality-apps + scarcity-stash).
4. **Tap-to-pay point of sale.** A QR or NFC coinage cheque arrives over an encrypted statement topic, the merchant claims it with `payment.topUp`, and a receipt deep link lands in a Pocket Receipts product (T3RMINAL).
5. **Personhood-gated publishing and ranking.** Per-human rate limits via the IPersonhood precompile and context aliases, attestation-based ranking, and a live home-screen widget and Pocket card (browse + pocket-card-example).

# Contracts: write, attack, deploy, call

Read this when the product has a contract: people share state, or code must enforce a rule.

CI compiles with solc 0.8.28 (optimizer, 200 runs, `cancun`, no viaIR) and deploys to Paseo Asset Hub (pallet-revive) as the public dev account Alice.

## Write it (must)

1. `apps/<app>/contracts/<Name>.sol`, Solidity `^0.8.28`, one contract per job.
2. No owner and no admin powers, because anyone can sign as the deployer: no `onlyOwner`, `Ownable`, proxy, pause, `selfdestruct` or withdraw-to-deployer. CI fails on `onlyOwner`, `Ownable` and `selfdestruct`.
3. The contract enforces every promised rule. Custom errors read as plain reasons, and the site maps each to plain words.
4. An event for every change. Views return exactly what each screen needs, paged when lists grow. Add views for other sites (`ECOSYSTEM.md`).
5. No unbounded loop over growing storage in a write. Checks, then effects, then interactions.
6. Pull payments: anyone with CASH in the contract can withdraw their own share with no one's help.
7. At the top of the contract file, in comments, write who can call each function and what it changes. How each attack below is stopped goes in a comment on the test that proves it.

"Stack too deep": split the function into small internal helpers (validate, build the record, emit). Do not turn on viaIR, so tests and deploys compile the same code (proven in CI, 17 Dec 2026).

`block.timestamp` is in seconds. `msg.sender` is `deriveH160(publicKey)`; accounts map automatically (proven in CI, 15 Dec 2026).

## Test it (must)

Tests go in `contracts/test/<Name>.t.sol` with `contracts/foundry.toml` from `starter/contracts/`. CI runs them. To run them yourself where Foundry is installed: `git clone --depth 1 https://github.com/foundry-rs/forge-std contracts/lib/forge-std`, then `forge test` in `contracts/` (`lib/` is not committed). Cover every function, every custom error, zero, one and many users, and deadlines on both sides (`vm.warp`). Mock precompiles with `vm.mockCall`.

Attack list, one test each:

- acting twice, for someone else, or out of order
- front-running a reveal (`apps/2026-12-15-room-draw/contracts/RoomDraw.sol` holds a commit-reveal); griefing by never acting
- sending dust or the maximum
- one account in two roles, such as an owner who is also a customer

## CASH (must for all money)

Proven in CI (16 Dec 2026) except the last row:

| Fact | Value |
|---|---|
| CASH on Asset Hub | pallet-assets asset `50000413`, "Paseo USD", symbol pUSD, 6 decimals, sufficient (held without PAS), minimum balance 1 unit |
| Its ERC20 address | `0x02faf21d00000000000000000000000001200000` (the id as 8 hex digits, 24 zeros, `01200000`) |
| Not CASH | USDC 1337, dotUSD 7873, USDt 1984 (6 decimals each) |
| The peg | `Psm.mint(internal_asset, external_asset, external_amount, max_fee)` and `Psm.redeem` swap USDt 1:1, 0.5% fee, at least 1 pUSD |
| CASH on the app's home screen | Private coins on the People chain (Coinage pallet), backed one for one by pUSD. A contract can't hold them and a site can't read them |
| Home-screen CASH into a contract (from docs) | Not in one step: `requestPayment` to the site's own account, then call the contract. Which chain the money lands on is untested. The getcash route is gone from the app |

Paying into a contract does not change the home-screen figure. Say so where people pay.

**In the contract:**
1. Take the CASH address in the constructor (`ICash public immutable cash`) so tests can pass a mock. Deploy args: `[..., "0x02faf21d00000000000000000000000001200000"]`.
2. Nothing is `payable`. Pull exactly the agreed amount with `transferFrom`, then check the contract's own balance rose by it, or revert `NoCash()`.
3. Pay out with `cash.transfer` and check the returned bool. No return value counts as failure.
4. Test with a `MockCash` that can refuse a payee, return nothing, move nothing or call back in. Example: `apps/2026-12-16-sign-off/contracts/test/`.

**From the site:** read a balance with `query.Assets.Account(50000413, ss58)`, not `System.Account`. When the current approval is short:

- **One signature (prefer):** `Utility.batch_all` of `Assets.approve_transfer` (delegate: the contract's 20-byte address then twelve `0xEE` bytes) and `Revive.call`. The contract call can't be dry-run first, so set generous limits. `apps/2026-12-18-reserved/src/chain/paseo.ts`; untested on a phone.
- **Two signatures:** `approve` as its own `Revive.call` to the CASH address, then dry-run and send the contract call. Say the app asks twice; show "Step 1 of 2". `apps/2026-12-16-sign-off/src/chain/paseo.ts`; untested on a phone.

Show the paying account (the product account), its CASH, and how to add test CASH.

**Test CASH:** edit `tools/contracts/cash-request.json` (`{ "to": "<ss58>", "amount": 0 }`) and push. The workflow lists the balances of the dev accounts and the target.
- An `amount` of 1 to 20 (whole CASH) buys that much with a dev account's test PAS and sends it to the target.
- Sending to a person's account is sending money. Ask the owner first, naming the amount and address. With no answer, leave `amount` at 0.
- Anyone can swap test PAS with `AssetConversion.swap_exact_tokens_for_tokens`; the path is `[native, loc(CASH)]` in `tools/contracts/send-cash.mjs`.

## Deploy it

1. Push the branch, then (`R` is set in `environment.md`):

```sh
gh api -X POST $R/actions/workflows/contracts.yml/dispatches \
  -f ref=<branch> -f 'inputs[dir]=apps/<app>' -f 'inputs[contract]=<Name>' -f 'inputs[args]=[...]' \
  -f 'inputs[send_fn]=<core write>' -f 'inputs[send_args]=[...]' \
  -f 'inputs[check_fn]=<view>' -f 'inputs[check_args]=[...]'
```

2. Always run the core write once and read it back. `send2_fn` and `send2_args` add a second write. The deploy is done when the log shows both.
3. For a contract with money or phases, add `contracts/smoke.mjs` (below).
4. Read the log, then `git pull`: once every step passes, the workflow commits the address and ABI.
5. A redeploy gives a new address and empty state, so deploy when the contract is final and its tests pass.
6. At most three attempts (each run retries the deploy once). Then report exactly what failed.

Paseo Next refuses constructor arguments in the call's data, so `tools/contracts/deploy.mjs` appends them to the code (proven in CI, 15 Dec 2026).

### `contracts/smoke.mjs`

When the core write takes an argument too long to type into `send_args` (a sealed body, a signature), leave `send_fn` empty and let this file make the write.

The default export, `async ({ read, send, deployer, balance, assetBalance, assetAt, fund, ensureMapped, viem, address }) => { ... }`, plays one real round.

- `send(fn, args, who, value, at)` dry-runs, signs and waits for finality. `value` is planck. `at: assetAt(50000413)` targets CASH.
- `read(fn, args, who, at)` reads. `assetBalance(id, who)` and `balance(who)` give asset and PAS balances.
- `deployer("Bob")` is a dev account. `fund(who, planck)` sends it test PAS from Alice; Charlie and later start empty.

Each `send` takes about 30 s. Set deadlines just before you need them and allow about a minute per write. End by checking `balanceOf(contract)` at the CASH address.

## Call it from the site

- Address from `contracts/deployments.json`, ABI from `contracts/build/<Name>.json`. Encode with `viem`, functions imported by name.
- **Read:** `api.apis.ReviveApi.call(origin, address, 0n, undefined, undefined, data, { at: "best" })`. The origin is the person's account, or `5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY` when nobody is signed in. Check `result.success`, treat `flags & 1` as a revert, and decode errors into plain words. Proven on a phone (17 Dec 2026).
- **Write:** `api.tx.Revive.call({ dest, value, data, weight_limit, storage_deposit_limit })`. Take `weight_required` and `max_storage_deposit` from the dry run and add at least 30% (CI tools use 30%, recent apps 50%). Never use `storage_deposit`: it is the net figure, and calls that free storage revert with it (from the SDK source, contracts 0.12.3). Proven on a phone (18 Dec 2026).
- **Fees in the app** come from PGAS (asset 2000000000), an allowance. When it is low, call `requestResourceAllocation([{ tag: "SmartContractAllowance", value: { tag: "Index", value: 0 } }])`. Sign with `customSignedExtensions: { AsPgas: { value: undefined } }`. It lands some seconds later, so wait for it before the dry run: `recipe/ref/signed-in.md`.

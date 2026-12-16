// Run an app's own end-to-end smoke test against its freshly deployed contract.
// Usage: node tools/contracts/smoke.mjs apps/<dir> <Contract>
// Imports apps/<dir>/contracts/smoke.mjs and calls its default export with helpers, so the
// app's script needs no packages of its own: it gets viem, read, send and the dev accounts.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as viem from "viem";
import * as viemAccounts from "viem/accounts";
import { connect, deployer, submitAndWatch, formatDispatchError, fromHex, toHex, json, ensureMapped } from "./lib.mjs";

const [appDir, name] = process.argv.slice(2);
const script = path.resolve(appDir, "contracts", "smoke.mjs");
if (!fs.existsSync(script)) { console.log(`No ${script}, nothing to run`); process.exit(0); }
const artifact = JSON.parse(fs.readFileSync(path.join(appDir, "contracts", "build", `${name}.json`), "utf8"));
const { address } = JSON.parse(fs.readFileSync(path.join(appDir, "contracts", "deployments.json"), "utf8")).contracts[name];
const { client, api } = connect();
const abi = artifact.abi;

// `value` is planck sent with the call (for payable functions); it defaults to nothing.
// `at` points the call at another contract or precompile ({ to, abi }), such as an asset's ERC20.
async function dry(fn, args, who, value = 0n, at = { to: address, abi }) {
  const data = viem.encodeFunctionData({ abi: at.abi, functionName: fn, args });
  const r = await api.apis.ReviveApi.call(who.ss58, at.to, value, undefined, undefined, fromHex(data));
  if (!r.result.success) throw new Error(`${fn}: dry run failed ${json(r.result.value)}`);
  const out = toHex(r.result.value.data);
  if (r.result.value.flags & 1) {
    let why = out;
    try { why = viem.decodeErrorResult({ abi: at.abi, data: out }).errorName; } catch { /* raw */ }
    throw new Error(`${fn} reverted: ${why}`);
  }
  return { r, data, out };
}
async function read(fn, args = [], who = deployer("Alice"), at = { to: address, abi }) {
  const { out } = await dry(fn, args, who, 0n, at);
  return viem.decodeFunctionResult({ abi: at.abi, functionName: fn, data: out });
}
async function send(fn, args = [], who = deployer("Alice"), value = 0n, at = { to: address, abi }) {
  const { r, data } = await dry(fn, args, who, value, at);
  const pad = (n) => (n * 13n) / 10n + 1n;
  const deposit = r.max_storage_deposit.type === "Charge" ? r.max_storage_deposit.value : 0n;
  const tx = api.tx.Revive.call({
    dest: at.to, value, data: fromHex(data), storage_deposit_limit: pad(deposit),
    weight_limit: { ref_time: pad(r.weight_required.ref_time), proof_size: pad(r.weight_required.proof_size) },
  });
  const res = await submitAndWatch(tx, who.signer, { waitFor: "finalized" }); // dry runs read finalized state
  if (!res.ok) throw new Error(`${fn}: submit failed ${json(res.error)}`);
  if (!res.value.ok) throw new Error(`${fn}: dispatch failed ${formatDispatchError(res.value.dispatchError)}`);
  console.log(`  ${who.name} sent ${fn}${value ? ` with ${value} planck` : ""} (block ${res.value.block.number})`);
  return res.value;
}
// Send `planck` of PAS from one dev account to another, so a test can have more players than
// the funded dev accounts (Paseo testnet PAS only).
async function fund(to, planck, from = deployer("Alice")) {
  const tx = api.tx.Balances.transfer_keep_alive({ dest: { type: "Id", value: to.ss58 }, value: planck });
  const res = await submitAndWatch(tx, from.signer, { waitFor: "finalized" });
  if (!res.ok || !res.value.ok) throw new Error(`fund ${to.name}: failed ${json(res.ok ? res.value.dispatchError : res.error)}`);
  console.log(`  ${from.name} sent ${planck} planck to ${to.name}`);
}
// The ERC20 face of a pallet-assets asset (CASH is asset 50000413): the asset id in the first
// four bytes, then zeros, then 0x0120 0000.
const ERC20 = viem.parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address who) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
]);
const assetAt = (id) => ({ to: `0x${id.toString(16).padStart(8, "0")}${"0".repeat(24)}01200000`, abi: ERC20 });
async function assetBalance(id, who) {
  const a = await api.query.Assets.Account.getValue(id, who.ss58);
  return a?.balance ?? 0n;
}
async function balance(who) {
  const a = await api.query.System.Account.getValue(who.ss58);
  return a.data.free;
}

try {
  const mod = await import(pathToFileURL(script).href);
  await mod.default({ viem, viemAccounts, read, send, deployer, balance, assetBalance, assetAt, fund, ensureMapped: (w) => ensureMapped(api, w), address, json });
  console.log("Smoke test passed");
} catch (e) {
  console.error(`Smoke test failed: ${e?.stack || e}`);
  client.destroy();
  process.exit(1);
}
client.destroy();
process.exit(0);

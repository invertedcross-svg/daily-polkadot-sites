// Deploy one compiled contract to Paseo (Next) Asset Hub and record its address.
// Usage: node tools/contracts/deploy.mjs apps/<dir> <Contract> ['[constructor, args]']
// Reads apps/<dir>/contracts/build/<Contract>.json (from compile.mjs) and writes
// apps/<dir>/contracts/deployments.json, which the site imports for the address.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { encodeDeployData } from "viem";
import { connect, deployer, ensureMapped, submitAndWatch, formatDispatchError, fromHex, json, RPC } from "./lib.mjs";

const [appDir, name, argsJson = "[]"] = process.argv.slice(2);
if (!appDir || !name) { console.error("Usage: node deploy.mjs <app-dir> <Contract> [args-json]"); process.exit(2); }
const artifact = JSON.parse(fs.readFileSync(path.join(appDir, "contracts", "build", `${name}.json`), "utf8"));
const args = JSON.parse(argsJson);
const initcode = encodeDeployData({ abi: artifact.abi, bytecode: artifact.bytecode, args });
// Paseo Next refuses EVM constructor arguments in `data` (EvmConstructorNonEmptyData):
// they go on the end of the code, the way an EVM deploy sends them, and `data` stays empty.
const code = fromHex(initcode);
const data = new Uint8Array(0);
const salt = "0x" + crypto.randomBytes(32).toString("hex");

const { client, api } = connect();
const who = deployer();
const fail = (msg) => { console.error(msg); client.destroy(); process.exit(1); };
try {
  console.log(`Chain: ${RPC}`);
  console.log(`Deployer: ${who.name} ${who.ss58} (${who.h160})`);
  console.log(`Account mapping: ${await ensureMapped(api, who)}`);

  const dry = await api.apis.ReviveApi.instantiate(who.ss58, 0n, undefined, undefined, { type: "Upload", value: code }, data, salt);
  if (!dry.result.success) fail(`Dry run failed: ${json(dry.result.value)}`);
  if (dry.result.value.result.flags & 1) fail(`Constructor reverted: 0x${Buffer.from(dry.result.value.result.data).toString("hex")}`);
  const address = dry.result.value.addr;
  const pad = (n) => (n * 13n) / 10n + 1n; // 30% headroom over the dry run
  const deposit = dry.max_storage_deposit.type === "Charge" ? dry.max_storage_deposit.value : 0n;
  console.log(`Dry run: address ${address}, storage deposit ${deposit}`);

  const tx = api.tx.Revive.instantiate_with_code({
    value: 0n,
    weight_limit: { ref_time: pad(dry.weight_required.ref_time), proof_size: pad(dry.weight_required.proof_size) },
    storage_deposit_limit: pad(deposit),
    code,
    data,
    salt,
  });
  const res = await submitAndWatch(tx, who.signer, { waitFor: "finalized", onStatus: (s) => console.log(`  ${typeof s === "string" ? s : json(s)}`) });
  if (!res.ok) fail(`Submit failed: ${json(res.error)}`);
  if (!res.value.ok) fail(`Dispatch failed: ${formatDispatchError(res.value.dispatchError)}`);

  const info = await api.query.Revive.AccountInfoOf.getValue(address);
  if (!info) fail(`No contract found at ${address} after deploy`);

  const file = path.join(appDir, "contracts", "deployments.json");
  const book = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { network: "paseo-next-v2", rpc: RPC, contracts: {} };
  book.contracts[name] = {
    address,
    block: res.value.block.number,
    blockHash: res.value.block.hash,
    txHash: res.value.txHash,
    deployer: who.h160,
    salt,
    solc: artifact.solc,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync(file, JSON.stringify(book, null, 2) + "\n");
  const line = `Deployed ${name} at ${address} in block ${res.value.block.number}`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${line}\n`);
} catch (e) {
  fail(`Deploy failed: ${e?.stack || e}`);
}
client.destroy();
process.exit(0);

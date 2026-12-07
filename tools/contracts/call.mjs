// Read from (or, with --send, write to) a deployed contract. Used to smoke-test a deploy.
// Usage: node tools/contracts/call.mjs apps/<dir> <Contract> <function> ['[args]'] [--send]
import fs from "node:fs";
import path from "node:path";
import { encodeFunctionData, decodeFunctionResult } from "viem";
import { connect, deployer, submitAndWatch, formatDispatchError, fromHex, toHex, json } from "./lib.mjs";

const argv = process.argv.slice(2);
const send = argv.includes("--send");
const [appDir, name, fn, argsJson = "[]"] = argv.filter((a) => a !== "--send");
const artifact = JSON.parse(fs.readFileSync(path.join(appDir, "contracts", "build", `${name}.json`), "utf8"));
const { address } = JSON.parse(fs.readFileSync(path.join(appDir, "contracts", "deployments.json"), "utf8")).contracts[name];
const data = encodeFunctionData({ abi: artifact.abi, functionName: fn, args: JSON.parse(argsJson) });

const { client, api } = connect();
const who = deployer();
const fail = (msg) => { console.error(msg); client.destroy(); process.exit(1); };
try {
  const dry = await api.apis.ReviveApi.call(who.ss58, address, 0n, undefined, undefined, fromHex(data));
  if (!dry.result.success) fail(`Dry run failed: ${json(dry.result.value)}`);
  if (dry.result.value.flags & 1) fail(`Reverted: ${toHex(dry.result.value.data)}`);
  const out = decodeFunctionResult({ abi: artifact.abi, functionName: fn, data: toHex(dry.result.value.data) });
  console.log(`${name}.${fn} at ${address} returns ${json(out)}`);
  if (send) {
    const pad = (n) => (n * 13n) / 10n + 1n;
    const deposit = dry.max_storage_deposit.type === "Charge" ? dry.max_storage_deposit.value : 0n;
    const tx = api.tx.Revive.call({
      dest: address, value: 0n, data: fromHex(data), storage_deposit_limit: pad(deposit),
      weight_limit: { ref_time: pad(dry.weight_required.ref_time), proof_size: pad(dry.weight_required.proof_size) },
    });
    const res = await submitAndWatch(tx, who.signer, { waitFor: "finalized" });
    if (!res.ok) fail(`Submit failed: ${json(res.error)}`);
    if (!res.value.ok) fail(`Dispatch failed: ${formatDispatchError(res.value.dispatchError)}`);
    console.log(`Sent ${name}.${fn} in block ${res.value.block.number}`);
  }
} catch (e) {
  fail(`Call failed: ${e?.stack || e}`);
}
client.destroy();
process.exit(0);

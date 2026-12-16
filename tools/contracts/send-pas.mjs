// Resolve a Polkadot app username to its account on Paseo (Next), and optionally send it
// test PAS on Paseo Asset Hub from the best-funded public dev account. Testnet only: the
// dev keys are public and PAS has no value. Reads tools/contracts/send-request.json:
//   { "username": "name.01", "amount": 0, "expect": "<ss58>" }   amount 0 only resolves and
//   shows the balance; with "expect", nothing is sent unless the name still resolves there.
// The send goes only to the one account the People chain names as the username's owner.
import { readFileSync } from "node:fs";
import { createClient, Binary } from "polkadot-api";
import { getWsProvider } from "polkadot-api/ws";
import { ss58Encode } from "@parity/product-sdk-address";
import { connect, deployer, submitAndWatch, formatDispatchError, json } from "./lib.mjs";

const PEOPLE_RPC = process.env.PEOPLE_RPC || "wss://paseo-people-next-system-rpc.polkadot.io";
const NAMES = ["Alice", "Bob", "Charlie", "Dave", "Eve", "Ferdie"];
const PLANCK = 10n ** 10n;
const MAX = 100n;
const pas = (v) => `${v / PLANCK}.${String(v % PLANCK).padStart(10, "0").slice(0, 4)} PAS`;

const req = JSON.parse(readFileSync(new URL("./send-request.json", import.meta.url), "utf8"));
const username = String(req.username ?? "").trim();
const amount = BigInt(req.amount ?? 0);
if (!/^[a-z0-9]+(\.[0-9]+)?$/.test(username)) throw new Error("Bad username: " + username);
if (amount < 0n || amount > MAX) throw new Error(`Amount must be 0 to ${MAX} PAS.`);

// Turn whatever UsernameOwnerOf stores into a 32-byte public key.
function toKey(v) {
  if (v == null) return null;
  if (typeof v === "string") return v;
  if (v instanceof Uint8Array) return v;
  if (v.asBytes) return v.asBytes();
  if (v.type && v.value) return toKey(v.value);
  if (v.owner) return toKey(v.owner);
  if (v.account) return toKey(v.account);
  return null;
}

const people = createClient(getWsProvider(PEOPLE_RPC));
const pu = people.getUnsafeApi();
let owner = null;
try {
  const store = pu.query.Resources?.UsernameOwnerOf;
  if (!store) throw new Error("Resources.UsernameOwnerOf is not on the People chain.");
  const tries = [username, username.split(".")[0]].filter((x, i, a) => a.indexOf(x) === i);
  for (const t of tries) {
    for (const key of [Binary.fromText(t), t]) {
      let v;
      try { v = await store.getValue(key); } catch (e) { console.log(`lookup "${t}" (${typeof key}) failed: ${e?.message ?? e}`); continue; }
      console.log(`UsernameOwnerOf("${t}") = ${json(v)}`);
      if (v != null) { owner = toKey(v); break; }
    }
    if (owner) break;
  }
  if (!owner) throw new Error(`No account owns "${username}" on the People chain.`);
  // Cross-check: the owner's Consumers record should carry the same username.
  try {
    const c = await pu.query.Resources.Consumers.getValue(owner);
    console.log(`Consumers(owner) = ${json(c)}`);
  } catch (e) { console.log(`Consumers lookup failed: ${e?.message ?? e}`); }
} finally {
  people.destroy();
}

const ss58 = typeof owner === "string" ? owner : ss58Encode(owner, 42);
console.log(`RESOLVED ${username} -> ${ss58}`);
if (req.expect && req.expect !== ss58) throw new Error(`"${username}" now resolves to ${ss58}, not ${req.expect}; nothing sent.`);

const { client, api } = connect();
const free = async (a) => (await api.query.System.Account.getValue(a)).data.free;
try {
  console.log(`Balance on Asset Hub: ${pas(await free(ss58))}`);
  if (amount > 0n) {
    const devs = [];
    for (const n of NAMES) { const d = deployer(n); devs.push({ ...d, free: await free(d.ss58) }); }
    const from = devs.filter((d) => d.free > (amount + 5n) * PLANCK).sort((a, b) => (b.free > a.free ? 1 : -1))[0];
    if (!from) throw new Error("No dev account has enough PAS to spare.");
    console.log(`Sending ${amount} PAS from ${from.name} (${from.ss58}) to ${ss58}…`);
    const tx = api.tx.Balances.transfer_keep_alive({ dest: { type: "Id", value: ss58 }, value: amount * PLANCK });
    const res = await submitAndWatch(tx, from.signer, { waitFor: "finalized" });
    if (!res.ok) throw new Error("Submit failed: " + json(res.error));
    if (!res.value.ok) throw new Error("Dispatch failed: " + formatDispatchError(res.value.dispatchError));
    console.log(`SENT tx ${res.value.txHash ?? json(res.value)} in block ${res.value.block?.number} (${res.value.block?.hash}).`);
    console.log(`Balance now: ${pas(await free(ss58))}`);
  }
} catch (e) {
  console.error(e?.message || e);
  client.destroy();
  process.exit(1);
}
client.destroy();
process.exit(0);

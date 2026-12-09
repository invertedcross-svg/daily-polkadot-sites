// Show the PAS balances of the public testnet dev accounts and the deploy tool's DotNS
// signer on Paseo (Next) Asset Hub, and optionally move test PAS from the best-funded dev
// account to the DotNS signer (what polkadot-app-deploy's own auto top-up does with Alice
// and Bob). Testnet only: these keys are public and the tokens have no value.
// Usage: node tools/contracts/dev-funds.mjs [<to-ss58> <amount-pas>]
import { connect, deployer, submitAndWatch, formatDispatchError, json } from "./lib.mjs";

const DOTNS_SIGNER = "5DfhGyQdFobKM8NsWvEeAKk5EQQgYe9AydgJ7rMB6E1EqRzV";
const NAMES = ["Alice", "Bob", "Charlie", "Dave", "Eve", "Ferdie"];
const PLANCK = 10n ** 10n;
const pas = (v) => `${v / PLANCK}.${String(v % PLANCK).padStart(10, "0").slice(0, 4)} PAS`;
const [to, amountArg] = process.argv.slice(2);
const MAX = 40n;

const { client, api } = connect();
const free = async (ss58) => (await api.query.System.Account.getValue(ss58)).data.free;
try {
  const devs = [];
  for (const n of NAMES) {
    const d = deployer(n);
    const f = await free(d.ss58);
    devs.push({ ...d, free: f });
    console.log(`${n.padEnd(8)} ${d.ss58} ${pas(f)}`);
  }
  console.log(`DotNS    ${DOTNS_SIGNER} ${pas(await free(DOTNS_SIGNER))}`);
  if (to) {
    if (to !== DOTNS_SIGNER) throw new Error("Only the DotNS signer can be topped up with this script.");
    const amount = BigInt(amountArg ?? "0");
    if (amount <= 0n || amount > MAX) throw new Error(`Amount must be 1 to ${MAX} PAS.`);
    const from = devs.filter((d) => d.free > (amount + 5n) * PLANCK).sort((a, b) => (b.free > a.free ? 1 : -1))[0];
    if (!from) throw new Error("No dev account has enough PAS to spare.");
    console.log(`Sending ${amount} PAS from ${from.name} to the DotNS signer…`);
    const tx = api.tx.Balances.transfer_keep_alive({ dest: { type: "Id", value: to }, value: amount * PLANCK });
    const res = await submitAndWatch(tx, from.signer, { waitFor: "finalized" });
    if (!res.ok) throw new Error("Submit failed: " + json(res.error));
    if (!res.value.ok) throw new Error("Dispatch failed: " + formatDispatchError(res.value.dispatchError));
    console.log(`Done in block ${res.value.block.number}. DotNS signer now has ${pas(await free(to))}.`);
  }
} catch (e) {
  console.error(e?.message || e);
  client.destroy();
  process.exit(1);
}
client.destroy();
process.exit(0);

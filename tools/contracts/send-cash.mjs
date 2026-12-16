// Show test CASH balances on Paseo (Next) Asset Hub and, optionally, send test CASH to one
// account from a public dev account. CASH is the coin the Polkadot app shows; on Asset Hub it is
// the pUSD asset (id 50000413, 6 decimals), which is what contracts hold. Testnet only: the dev
// keys are public and test CASH has no value. Reads tools/contracts/cash-request.json:
//   { "to": "<ss58>", "amount": 0 }   amount is whole CASH, 0 to 20; 0 only shows balances.
// It buys the CASH with test PAS from the best-funded dev account through Asset Hub's PAS/pUSD
// pool (AssetConversion; 10 PAS bought about 18 CASH on 16 Dec 2026), sending it straight to the
// target, so the dev accounts' own CASH stays for smoke tests. If that fails, it falls back to a
// dev account's CASH, then to minting from USDt through the Psm pallet.
import { readFileSync } from "node:fs";
import { connect, deployer, submitAndWatch, formatDispatchError, json } from "./lib.mjs";

const CASH = 50_000_413; // pUSD
const USDT = 1_984;
const UNIT = 1_000_000n;
const MAX = 20n;
const NAMES = ["Alice", "Bob", "Charlie", "Dave", "Eve", "Ferdie"];
const fmt = (v, sym) => `${v / UNIT}.${String(v % UNIT).padStart(6, "0")} ${sym}`;
const pas = (v) => `${v / 10n ** 10n}.${String(v % 10n ** 10n).padStart(10, "0").slice(0, 4)} PAS`;

const req = JSON.parse(readFileSync(new URL("./cash-request.json", import.meta.url), "utf8"));
const to = String(req.to ?? "").trim();
const amount = BigInt(req.amount ?? 0);
if (to && !/^[1-9A-HJ-NP-Za-km-z]{46,50}$/.test(to)) throw new Error("Bad address: " + to);
if (amount < 0n || amount > MAX) throw new Error(`Amount must be 0 to ${MAX} CASH.`);
if (amount > 0n && !to) throw new Error("Say who gets it: set \"to\".");

const { client, api } = connect();
const unsafe = client.getUnsafeApi();
const asset = async (id, who) => BigInt((await unsafe.query.Assets.Account.getValue(id, who))?.balance ?? 0n);
const free = async (who) => (await api.query.System.Account.getValue(who)).data.free;
const loc = (id) => ({ parents: 0, interior: { type: "X2", value: [{ type: "PalletInstance", value: 50 }, { type: "GeneralIndex", value: BigInt(id) }] } });

async function submit(tx, who, what) {
  const res = await submitAndWatch(tx, who.signer, { waitFor: "finalized" });
  if (!res.ok) throw new Error(`${what}: submit failed ${json(res.error)}`);
  if (!res.value.ok) throw new Error(`${what}: dispatch failed ${formatDispatchError(res.value.dispatchError)}`);
  console.log(`${what}: tx ${res.value.txHash} in block ${res.value.block?.number}`);
}

try {
  const devs = [];
  for (const n of NAMES) {
    const d = deployer(n);
    devs.push({ ...d, cash: await asset(CASH, d.ss58), usdt: await asset(USDT, d.ss58), pas: await free(d.ss58) });
  }
  for (const d of devs) console.log(`${d.name.padEnd(8)} ${d.ss58}  ${fmt(d.cash, "CASH")}  ${fmt(d.usdt, "USDt")}  ${pas(d.pas)}`);
  // Is there a pool that would turn test PAS into test CASH? (read only)
  try {
    const pools = await unsafe.query.AssetConversion.Pools.getEntries();
    const hits = pools.filter((p) => json(p.keyArgs).includes("50000413") || json(p.keyArgs).includes("50,000,413"));
    console.log(`AssetConversion pools: ${pools.length}; with CASH: ${hits.length}`);
    for (const p of hits) console.log(`  pool ${json(p.keyArgs).replace(/\s+/g, "")}`);
    const native = { parents: 1, interior: { type: "Here", value: undefined } };
    const q = await unsafe.apis.AssetConversionApi.quote_price_exact_tokens_for_tokens(native, loc(CASH), 10n * 10n ** 10n, true);
    console.log(`Quote: 10 PAS -> ${q == null ? "no pool" : fmt(BigInt(q), "CASH")}`);
  } catch (e) { console.log(`Pool check failed: ${e?.message ?? e}`); }
  if (to) console.log(`TARGET   ${to}  ${fmt(await asset(CASH, to), "CASH")}  ${pas(await free(to))}`);
  if (amount > 0n) {
    const need = amount * UNIT;
    const native = { parents: 1, interior: { type: "Here", value: undefined } };
    try {
      const inPas = BigInt(await unsafe.apis.AssetConversionApi.quote_price_tokens_for_exact_tokens(native, loc(CASH), need, true) ?? 0n);
      const max = (inPas * 11n) / 10n + 1n;
      const payer = devs.filter((d) => d.pas > max + 20n * 10n ** 10n).sort((a, b) => (b.pas > a.pas ? 1 : -1))[0];
      if (!inPas || !payer) throw new Error("no pool quote or no dev account with the PAS");
      console.log(`Buying ${amount} CASH for at most ${pas(max)} from ${payer.name}, sent straight to ${to}…`);
      const tx = unsafe.tx.AssetConversion.swap_tokens_for_exact_tokens({ path: [native, loc(CASH)], amount_out: need, amount_in_max: max, send_to: to, keep_alive: true });
      await submit(tx, payer, "AssetConversion.swap_tokens_for_exact_tokens");
      console.log(`SENT. ${to} now holds ${fmt(await asset(CASH, to), "CASH")}`);
      client.destroy();
      process.exit(0);
    } catch (e) { console.log(`Swap didn't work (${e?.message ?? e}); trying the dev accounts' CASH.`); }
    let from = devs.filter((d) => d.cash >= need && d.pas > 10n ** 10n).sort((a, b) => (b.cash > a.cash ? 1 : -1))[0];
    if (!from) {
      // Mint pUSD from USDt through the peg, with 1 USDt to spare for the fee.
      const minter = devs.filter((d) => d.usdt >= need + UNIT && d.pas > 10n ** 10n)[0];
      if (!minter) throw new Error("No dev account holds enough test CASH or USDt to spare.");
      console.log(`Minting ${amount} CASH from USDt as ${minter.name}…`);
      const tx = unsafe.tx.Psm.mint({ internal_asset: loc(CASH), external_asset: loc(USDT), external_amount: need + UNIT, max_fee: 50_000 });
      await submit(tx, minter, "Psm.mint");
      from = { ...minter, cash: await asset(CASH, minter.ss58) };
      if (from.cash < need) throw new Error(`The mint left ${fmt(from.cash, "CASH")}, less than ${amount}.`);
    }
    console.log(`Sending ${amount} CASH from ${from.name} (${from.ss58}) to ${to}…`);
    const tx = unsafe.tx.Assets.transfer_keep_alive({ id: CASH, target: { type: "Id", value: to }, amount: need });
    await submit(tx, from, "Assets.transfer_keep_alive");
    console.log(`SENT. ${to} now holds ${fmt(await asset(CASH, to), "CASH")}`);
  }
} catch (e) {
  console.error(e?.message || e);
  client.destroy();
  process.exit(1);
}
client.destroy();
process.exit(0);

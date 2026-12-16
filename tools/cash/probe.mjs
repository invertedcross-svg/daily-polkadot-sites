// Read-only: how CASH works on Paseo Next, for contracts and the Polkadot app.
import { ApiPromise, WsProvider } from "@polkadot/api";
import { Keyring } from "@polkadot/keyring";
import { cryptoWaitReady } from "@polkadot/util-crypto";
import { u8aToHex } from "@polkadot/util";

const AH = "wss://paseo-asset-hub-next-rpc.polkadot.io";
const PEOPLE = "wss://paseo-people-next-system-rpc.polkadot.io";
const CASH = 50000413;
const DEVS = ["Alice", "Bob", "Charlie", "Dave", "Eve", "Ferdie"];
const EXTRA = (process.env.EXTRA_ACCOUNTS || "").split(",").filter(Boolean);
const out = (...a) => console.log(...a);
const safe = async (label, f) => { try { out(label, await f()); } catch (e) { out(label, "ERROR", e?.message ?? String(e)); } };
const j = (x) => JSON.stringify(x?.toHuman ? x.toHuman() : x, null, 0);

function pallet(api, name) {
  const lc = name[0].toLowerCase() + name.slice(1);
  const tx = api.tx[lc], q = api.query[lc], c = api.consts[lc];
  out(`\n## ${name}: ${tx || q ? "present" : "absent"}`);
  if (tx) for (const [k, f] of Object.entries(tx)) out(`  call ${k}(${f.meta.args.map((a) => `${a.name}: ${a.typeName ?? a.type}`).join(", ")})  ${f.meta.docs.map(String).join(" ").slice(0, 220)}`);
  if (q) for (const [k, f] of Object.entries(q)) out(`  storage ${k}  ${f.creator.meta.docs.map(String).join(" ").slice(0, 160)}`);
  if (c) for (const [k, v] of Object.entries(c)) out(`  const ${k} = ${j(v)}`);
}

await cryptoWaitReady();
const kr = new Keyring({ type: "sr25519", ss58Format: 42 });
const devs = DEVS.map((n) => ({ n, a: kr.addFromUri(`//${n}`).address }));

const ah = await ApiPromise.create({ provider: new WsProvider(AH), noInitWarn: true });
out(`# Asset Hub ${ah.runtimeVersion.specName} v${ah.runtimeVersion.specVersion}`);
await safe("Assets.Asset(CASH)", async () => j(await ah.query.assets.asset(CASH)));
await safe("Assets.Metadata(CASH)", async () => j(await ah.query.assets.metadata(CASH)));
for (const d of [...devs, ...EXTRA.map((a) => ({ n: a, a }))]) {
  await safe(`CASH balance ${d.n}`, async () => j(await ah.query.assets.account(CASH, d.a)));
  await safe(`PAS balance ${d.n}`, async () => j((await ah.query.system.account(d.a)).data.free));
}
await safe("Asset ids with metadata", async () => {
  const all = await ah.query.assets.metadata.entries();
  return all.map(([k, v]) => `${k.args[0].toString()}=${v.toHuman().symbol}/${v.toHuman().decimals}`).join(" ");
});
for (const p of ["Psm", "AssetConversion", "Revive", "Coinage"]) pallet(ah, p);
await safe("Psm storage dump", async () => {
  const q = ah.query.psm; if (!q) return "no Psm";
  const r = {};
  for (const [k, f] of Object.entries(q)) { try { r[k] = f.entries ? (await f.entries()).slice(0, 10).map(([kk, v]) => [kk.toHuman(), v.toHuman()]) : (await f()).toHuman(); } catch (e) { r[k] = "ERR " + e.message; } }
  return JSON.stringify(r);
});

// The ERC20 precompile pallet-revive puts in front of each trust-backed asset.
const hexId = CASH.toString(16).padStart(8, "0");
const pre = `0x${hexId}${"0".repeat(24)}01200000`;
out(`\nERC20 precompile guess for CASH: ${pre}`);
const sel = { totalSupply: "0x18160ddd", decimals: "0x313ce567", symbol: "0x95d89b41", name: "0x06fdde03" };
const balSel = (addr20) => "0x70a08231" + addr20.replace(/^0x/, "").padStart(64, "0");
for (const [k, s] of Object.entries(sel)) {
  await safe(`precompile ${k}`, async () => {
    const r = await ah.call.reviveApi.call(devs[0].a, pre, 0, null, null, s);
    return j(r.result);
  });
}
await safe("Revive.OriginalAccount / address mapping of Alice", async () => j(await ah.query.revive?.originalAccount?.entries?.().then((e) => e.length)));
await ah.disconnect();

const pe = await ApiPromise.create({ provider: new WsProvider(PEOPLE), noInitWarn: true });
out(`\n# People ${pe.runtimeVersion.specName} v${pe.runtimeVersion.specVersion}`);
for (const p of ["Coinage", "Assets"]) pallet(pe, p);
await safe("People Assets.Metadata entries", async () => {
  const all = await pe.query.assets.metadata.entries();
  return all.map(([k, v]) => `${k.args[0].toString()}=${v.toHuman().symbol}/${v.toHuman().decimals}`).join(" ");
});
await safe("Coinage storage sizes", async () => {
  const q = pe.query.coinage; if (!q) return "no Coinage";
  const r = {};
  for (const [k, f] of Object.entries(q)) { try { if (f.creator.meta.type.isMap) { const e = await f.entries(); r[k] = `${e.length} entries; first: ${e[0] ? JSON.stringify([e[0][0].toHuman(), e[0][1].toHuman()]).slice(0, 300) : "-"}`; } else r[k] = JSON.stringify((await f()).toHuman()).slice(0, 300); } catch (e) { r[k] = "ERR " + e.message; } }
  return JSON.stringify(r, null, 1);
});
await pe.disconnect();
process.exit(0);

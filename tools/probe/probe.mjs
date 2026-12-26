// Probe the live Paseo Next chains the Polkadot app products run on.
// Usage (in CI): node tools/probe/probe.mjs > probe-report.md
// Prints runtime versions, pallet lists, statement-store RPCs, key constants and whether the
// newest @parity/product-sdk-descriptors match the live metadata for calls the sites use.
import { createClient } from "polkadot-api";
import { getWsProvider } from "polkadot-api/ws";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { paseo_individuality } from "@parity/product-sdk-descriptors/paseo-individuality";
import { paseo_bulletin } from "@parity/product-sdk-descriptors/paseo-bulletin";

const CHAINS = [
  { name: "Asset Hub", url: "wss://paseo-asset-hub-next-rpc.polkadot.io", d: paseo_asset_hub },
  { name: "People (individuality)", url: "wss://paseo-people-next-system-rpc.polkadot.io", d: paseo_individuality },
  { name: "Bulletin", url: "wss://paseo-bulletin-next-rpc.polkadot.io", d: paseo_bulletin },
];
const out = (s = "") => process.stdout.write(s + "\n");
const j = (x) => JSON.stringify(x, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 0);
const timeout = (p, ms, what) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error(`timeout: ${what}`)), ms))]);

async function check(label, fn) {
  try { out(`- ${label}: ${await timeout(Promise.resolve().then(fn), 30000, label)}`); }
  catch (e) { out(`- ${label}: ERROR ${String(e?.message ?? e).slice(0, 240)}`); }
}

out(`# Paseo Next probe, ${new Date().toISOString()}`);
for (const c of CHAINS) {
  out(`\n## ${c.name} (${c.url})`);
  const client = createClient(getWsProvider(c.url));
  try {
    const api = client.getTypedApi(c.d);
    const un = client.getUnsafeApi();
    await check("runtime", async () => j(await un.constants.System.Version()));
    await check("finalized block", async () => (await client.getFinalizedBlock()).number);
    await check("rpc methods (statement/transaction storage)", async () => {
      const r = await client._request("rpc_methods", []);
      return (r.methods ?? []).filter((m) => /statement|storage|bulletin|transaction_v1|chainHead_v1_follow/i.test(m)).join(", ");
    });
    await check("pallets", async () => {
      const md = await un.constants.System.Version(); // touch to ensure runtime loaded
      void md;
      const token = await api.compatibilityToken;
      void token;
      const rt = await client.getUnsafeApi().runtimeToken;
      void rt;
      // polkadot-api has no public pallet list; read raw metadata names via the unsafe api's lookup
      const meta = await client._request("state_getMetadata", []);
      return `metadata ${Math.round((meta.length - 2) / 2 / 1024)} KiB (names checked below)`;
    });
    if (c.name === "Asset Hub") {
      await check("Revive.NativeToEthRatio", async () => String(await un.constants.Revive.NativeToEthRatio()));
      await check("Revive.AutoMap", async () => String(await un.constants.Revive.AutoMap?.()));
      await check("Pgas.PgasAssetId", async () => j(await un.query.Pgas.PgasAssetId.getValue()));
      await check("descriptor 0.17 Revive.call compatible", async () => String(await api.tx.Revive.call.isCompatible?.("Partial") ?? "n/a"));
      for (const [p, k] of [["Revive", "call"], ["Utility", "batch_all"], ["Assets", "transfer"], ["Nfts", "mint"], ["Scarcity", "mint"], ["NominationPools", "join"], ["ConvictionVoting", "vote"], ["PolkadotXcm", "transfer_assets"]]) {
        await check(`tx ${p}.${k} present`, async () => {
          const tx = un.tx[p]?.[k];
          if (!tx) return "no";
          const level = await api.tx[p]?.[k]?.getCompatibilityLevel?.().catch((e) => `err ${e.message}`);
          return `yes; descriptor 0.17 compatibility ${level ?? "n/a"}`;
        });
      }
      await check("ReviveApi.call dry run (empty)", async () => {
        const r = await un.apis.ReviveApi.call("5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY", "0xB4468000abD87D3c56cbFBd153161223D7b109e5", 0n, undefined, undefined, new Uint8Array([0x82, 0xad, 0x56, 0xcb]));
        return `success=${r.result.success}`;
      });
    }
    if (c.name === "Asset Hub") {
      // OpenGov on Asset Hub: are referenda and treasury spends really happening here?
      // Does the personhood precompile answer a contract-style call? personhoodStatus(address, bytes32)
      await check("personhood precompile dry run", async () => {
        const { keccak_256 } = await import("@noble/hashes/sha3.js");
        const sel = keccak_256(new TextEncoder().encode("personhoodStatus(address,bytes32)")).slice(0, 4);
        const who = new Uint8Array(32); who.set(Array.from({ length: 20 }, (_, i) => i + 1), 12);
        const ctx = keccak_256(new TextEncoder().encode("open-books-probe"));
        const data = new Uint8Array(4 + 64); data.set(sel, 0); data.set(who, 4); data.set(ctx, 36);
        const r = await un.apis.ReviveApi.call("5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY", "0x000000000000000000000000000000000a010000", 0n, undefined, undefined, data);
        const ok = r.result.success;
        const v = ok ? r.result.value : r.result.value;
        return `selector 0x${Buffer.from(sel).toString("hex")} success=${ok} ${j(v).slice(0, 400)}`;
      });
      await check("Referenda.ReferendumCount", async () => String(await un.query.Referenda.ReferendumCount.getValue()));
      await check("Referenda tracks", async () => (await un.constants.Referenda.Tracks()).map(([id, t]) => `${id}:${t.name}`).join(", "));
      await check("latest referenda", async () => {
        const n = Number(await un.query.Referenda.ReferendumCount.getValue());
        const rows = [];
        for (let i = Math.max(0, n - 6); i < n; i++) {
          const r = await un.query.Referenda.ReferendumInfoFor.getValue(i);
          const v = r?.value;
          const head = Array.isArray(v) ? `ended@${v[0]}` : v ? `track ${v.track} submitted@${v.submitted} deciding=${j(v.deciding)} tally=${j(v.tally)} proposal=${j(v.proposal).slice(0, 120)}` : "none";
          rows.push(`#${i} ${r?.type} ${head}`);
        }
        return "\n  - " + rows.join("\n  - ");
      });
      await check("Treasury.SpendCount", async () => String(await un.query.Treasury.SpendCount.getValue()));
      await check("latest treasury spends", async () => {
        const all = await un.query.Treasury.Spends.getEntries();
        return `${all.length} live; ` + all.slice(-4).map((e) => j({ i: e.keyArgs, v: e.value }).slice(0, 400)).join(" | ");
      });
      await check("Treasury constants", async () => j({ period: await un.constants.Treasury.SpendPeriod(), payoutPeriod: await un.constants.Treasury.PayoutPeriod() }));
      await check("ChildBounties count", async () => String(await un.query.ChildBounties.ChildBountyCount?.getValue?.() ?? "n/a"));
      await check("MultiAssetBounties pallet", async () => (un.query.MultiAssetBounties ? Object.keys(un.query.MultiAssetBounties).join(", ") : "no"));
      await check("tx Treasury.spend present", async () => (un.tx.Treasury?.spend ? "yes" : "no"));
      await check("tx Referenda.submit present", async () => (un.tx.Referenda?.submit ? "yes" : "no"));
    }
    if (c.name.startsWith("People")) {
      for (const [p, k] of [["Resources", "UsernameOwnerOf"], ["Resources", "Consumers"], ["Resources", "StatementStoreAllowances"], ["Honour", null], ["People", null], ["Identity", null]]) {
        await check(`pallet ${p}${k ? "." + k : ""}`, async () => (k ? (un.query[p]?.[k] ? "storage present" : "no") : (un.query[p] || un.tx[p] ? "present" : "no")));
      }
    }
    if (c.name === "Bulletin") {
      for (const p of ["TransactionStorage", "DataRenewal"]) await check(`pallet ${p}`, async () => (un.query[p] || un.tx[p] ? "present" : "no"));
      // How long a file lasts, and how to read when one goes: TransactionByContentHash gives its newest
      // (block, index), and block + RetentionPeriod is when it is let go.
      const Q = un.query.TransactionStorage;
      await check("RetentionPeriod in blocks", async () => String(await Q.RetentionPeriod.getValue()));
      await check("seconds a block, over the last 1000", async () => {
        const head = await client.getFinalizedBlock(), old = await client._request("chain_getBlockHash", [head.number - 1000]);
        const [now, then] = await Promise.all([un.query.Timestamp.Now.getValue({ at: head.hash }), un.query.Timestamp.Now.getValue({ at: old })]);
        return String(Number(now - then) / 1e6);
      });
      await check("a file by its hash", async () => { const l = await Q.TransactionByContentHash.getEntries(); return `${l.length} files, for example ${j(l[0])}`; });
      await check("transactions of that file's block", async () => { const l = await Q.TransactionByContentHash.getEntries(); return j(await Q.Transactions.getValue(l[0].value[0])).slice(0, 300); });
      await check("authorizations", async () => { const l = await Q.Authorizations.getEntries(); const perm = l.filter((e) => /"bytes_permanent":"[1-9]/.test(j(e.value))); return `${l.length}, with room for permanent bytes: ${perm.length}. ${j(l.slice(0, 3))}`.slice(0, 900); });
      await check("renewals", async () => { const l = await un.query.DataRenewal.Renewals.getEntries(); return `${l.length}: ${j(l.slice(0, 3))}`.slice(0, 600); });
      await check("permanent storage used of", async () => `${await un.query.DataRenewal.PermanentStorageUsed.getValue()} of ${await un.constants.DataRenewal.MaxPermanentStorageSize()}`);
    }
  } catch (e) {
    out(`- connect failed: ${e?.message ?? e}`);
  } finally {
    client.destroy();
  }
}
process.exit(0);

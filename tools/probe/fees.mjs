// Who pays when an account with only the free fee allowance (PGAS) writes to a contract?
// Read only: dry runs of BestOffer.list() from four kinds of account.
import { createClient } from "polkadot-api";
import { getWsProvider } from "polkadot-api/ws";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { encodeFunctionData, parseAbi, hexToBytes } from "viem";

const PGAS = 2_000_000_000;
const ALICE = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const CONTRACT = process.env.CONTRACT || "0xb0cd2131a35e28d6f43a51e900ccfbf6bb98c337";
const client = createClient(getWsProvider("wss://paseo-asset-hub-next-rpc.polkadot.io"));
const un = client.getTypedApi(paseo_asset_hub);
const j = (x) => JSON.stringify(x, (_k, v) => (typeof v === "bigint" ? v.toString() : v instanceof Uint8Array ? `0x${Buffer.from(v).toString("hex").slice(0, 80)}` : v)) ?? "undefined";
const say = async (label, f) => { try { console.log(`- ${label}: ${await f()}`); } catch (e) { console.log(`- ${label}: ERROR ${String(e?.message ?? e).slice(0, 300)}`); } };

const now = Math.floor(Date.now() / 1000), opens = BigInt(now + 2 * 86400);
const data = encodeFunctionData({
  abi: parseAbi(["function list(string name, bytes32 poster, uint128 floor, uint128 hold, uint64 opensAt, uint64 collectBy) returns (uint256)"]),
  functionName: "list", args: ["Probe", `0x${"11".repeat(32)}`, 1_000_000n, 3_000_000n, opens, opens + 2n * 86400n],
});

console.log("# Fees for an account that holds only PGAS\n");
for (const k of ["DepositPerByte", "DepositPerItem", "DepositPerChildTrieItem", "AutoMap"]) await say(`Revive.${k}`, async () => j(await un.constants.Revive[k]?.()));
await say("ExistentialDeposit", async () => j(await un.constants.Balances.ExistentialDeposit()));
const holders = [];
await say("PGAS holders", async () => {
  const all = await un.query.Assets.Account.getEntries(PGAS);
  for (const { keyArgs, value } of all.slice(0, 400)) holders.push({ who: keyArgs[1], pgas: value.balance });
  return all.length;
});
const some = holders.sort((a, b) => (b.pgas > a.pgas ? 1 : -1)).slice(0, 60);
for (const h of some) { const a = await un.query.System.Account.getValue(h.who); h.free = a.data.free; h.reserved = a.data.reserved; h.nonce = a.nonce; }
const none = some.filter((h) => h.free === 0n), rich = some.filter((h) => h.free > 10n ** 10n);
console.log(`- of ${some.length} looked at, ${none.length} hold no PAS; ${none.filter((h) => h.nonce > 0).length} of those have sent something; ${none.filter((h) => h.reserved > 0n).length} have PAS held`);
const kinds = { Alice: ALICE, "an account with nothing": "5C4hrfjw9DjXZTzV3MwzrrAr9P1MJhSrvWGWqi1eSuyUpnhM" };
if (none[0]) kinds[`PGAS only (${none[0].pgas} units, nonce ${none[0].nonce})`] = none[0].who;
const used = none.find((h) => h.nonce > 0); if (used) kinds[`PGAS only, has sent before (${used.pgas} units)`] = used.who;
if (rich[0]) kinds[`PGAS and PAS (${rich[0].pgas} / ${rich[0].free})`] = rich[0].who;
for (const [label, who] of Object.entries(kinds)) await say(`list() from ${label}`, async () => {
  const r = await un.apis.ReviveApi.call(who, CONTRACT, 0n, undefined, undefined, hexToBytes(data), { at: "best" });
  return j({ ok: r.result.success, value: r.result.success ? { flags: r.result.value.flags } : r.result.value, weight: r.weight_required, deposit: r.storage_deposit, max: r.max_storage_deposit });
});
// Is the free credit being handed out at all? Claims in the last blocks, and what one person may take a day.
console.log("\n# Free credit handed out\n");
for (const k of ["PgasClaimAmount", "MaxClaimsPerPeriodPerPerson", "MaxClaimsPerPeriodPerLitePerson"]) await say(`Pgas.${k}`, async () => j(await un.constants.Pgas[k]()));
await say("claims in the last 240 blocks", async () => {
  const head = await client.getFinalizedBlock();
  const now = Number(await un.query.Timestamp.Now.getValue({ at: head.hash }));
  const numbers = Array.from({ length: 240 }, (_, i) => head.number - i);
  const seen = [];
  let hash = head.hash, last = now, looked = 0;
  for (const _ of numbers) {
    const h = await client.getBlockHeader(hash).catch(() => null);
    if (!h) break;
    const ev = await un.query.System.Events.getValue({ at: hash }).catch(() => null);
    if (!ev) break;
    looked++;
    for (const e of ev) if (e.event.type === "Pgas" && e.event.value.type === "PgasClaimed") seen.push({ block: h.number, amount: e.event.value.value.amount, kind: e.event.value.value.collection });
    hash = h.parentHash;
  }
  last = Number(await un.query.Timestamp.Now.getValue({ at: hash }).catch(() => now));
  return `${seen.length} in ${looked} blocks (${Math.round((now - last) / 60000)} minutes). Latest: ${j(seen.slice(0, 4))}`;
});
client.destroy();

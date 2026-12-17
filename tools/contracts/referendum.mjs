// Submit a test OpenGov referendum on Paseo (Next) Asset Hub that proposes a Treasury spend of
// test CASH to a deployed fund contract, then (optionally) note its index on the fund as a curator.
// Testnet only: it signs as the public dev account Alice, and the deposit is test PAS.
// Reads tools/contracts/referendum-request.json:
//   { "dir": "apps/<app>", "contract": "OpenBooks", "cash": 2000, "note": true }
// Re-running is safe: if a live referendum already names the fund, it submits nothing new.
import fs from "node:fs";
import path from "node:path";
import { connect, deployer, submitAndWatch, formatDispatchError, json, fromHex, toHex } from "./lib.mjs";
import { execFileSync } from "node:child_process";

const CASH_ID = 50000413n; // pUSD, 6 decimals, in pallet-assets
const req = JSON.parse(fs.readFileSync(new URL("./referendum-request.json", import.meta.url), "utf8"));
if (!/^apps\/[a-z0-9-]+$/.test(req.dir)) throw new Error("Bad dir: " + req.dir);
if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(req.contract)) throw new Error("Bad contract: " + req.contract);
const cash = BigInt(req.cash ?? 0);
if (cash <= 0n || cash > 100000n) throw new Error("cash must be 1 to 100000");
const amount = cash * 10n ** 6n;
const { address } = JSON.parse(fs.readFileSync(path.join(req.dir, "contracts", "deployments.json"), "utf8")).contracts[req.contract];

// A revive contract's Substrate account: its H160 then twelve 0xEE bytes.
const acc = new Uint8Array(32).fill(0xee);
acc.set(fromHex(address), 0);
console.log(`Fund ${req.contract} at ${address}, account ${toHex(acc)}; proposing ${cash} CASH.`);

const { client } = connect();
const un = client.getUnsafeApi();
const alice = deployer("Alice");
const fail = (m) => { console.error(m); client.destroy(); process.exit(1); };


let _builder = null;
async function runtimeCodec(pallet, name) {
  if (!_builder) {
    const { decAnyMetadata, unifyMetadata } = await import("@polkadot-api/substrate-bindings");
    const { getLookupFn, getDynamicBuilder } = await import("@polkadot-api/metadata-builders");
    const md = unifyMetadata(decAnyMetadata(fromHex(await client._request("state_getMetadata", []))));
    const lookup = getLookupFn(md);
    _builder = { md, lookup, b: getDynamicBuilder(lookup) };
  }
  const built = _builder.b.buildCall(pallet, name);
  const p = _builder.md.pallets.find((x) => x.name === pallet);
  const fields = _builder.lookup(p.calls.type ?? p.calls).value[name].value ?? {};
  return { ...built, fields };
}
const shape = (e, d = 0) => {
  if (!e || d > 3) return "…";
  if (e.type === "lookupEntry") return shape(e.value, d);
  if (e.type === "struct") return `{ ${Object.entries(e.value).map(([k, v]) => `${k}: ${shape(v, d + 1)}`).join(", ")} }`;
  if (e.type === "enum") return `enum{ ${Object.entries(e.value).map(([k, v]) => k + (v.type === "void" ? "" : `(${shape(v, d + 1)})`)).join(" | ").slice(0, 900)} }`;
  if (e.type === "array") return `[${shape(e.value, d + 1)}; ${e.len}]`;
  if (e.type === "sequence") return `Vec<${shape(e.value, d + 1)}>`;
  if (e.type === "option") return `Option<${shape(e.value, d + 1)}>`;
  if (e.type === "tuple") return `(${e.value.map((x) => shape(x, d + 1)).join(", ")})`;
  return e.value ?? e.type;
};

const has = (hay, needle) => {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
};
const bytesOf = (v) => (v instanceof Uint8Array ? v : v?.asBytes ? v.asBytes() : typeof v === "string" && /^0x/.test(v) ? fromHex(v) : null);
const enc = async (tx) => bytesOf(await tx.getEncodedData());

async function proposalBytes(p) {
  if (p.type === "Inline") return bytesOf(p.value);
  if (p.type === "Lookup") {
    try { return bytesOf(await un.query.Preimage.PreimageFor.getValue([p.value.hash, p.value.len])); } catch { return null; }
  }
  return null;
}

async function findExisting() {
  const n = Number(await un.query.Referenda.ReferendumCount.getValue());
  for (let i = n - 1; i >= Math.max(0, n - 30); i--) {
    const r = await un.query.Referenda.ReferendumInfoFor.getValue(i);
    if (r?.type !== "Ongoing") continue;
    const b = await proposalBytes(r.value.proposal);
    if (b && has(b, acc)) return { index: i, info: r };
  }
  return null;
}

try {
  console.log(`Alice ${alice.ss58}: free ${json((await un.query.System.Account.getValue(alice.ss58)).data.free)} planck PAS`);
  console.log(`Referenda.SubmissionDeposit ${json(await un.constants.Referenda.SubmissionDeposit())}`);
  const tracks = await un.constants.Referenda.Tracks();
  console.log("Tracks: " + tracks.map(([id, t]) => `${id}:${String(t.name).replace(/[\0\s]+$/, "")}`).join(", "));

  // Where pallet-assets sits in this runtime, from the first byte of an encoded Assets call.
  const assetsIndex = (await enc(un.tx.Assets.transfer_keep_alive({ id: Number(CASH_ID), target: { type: "Id", value: alice.ss58 }, amount: 1n })))[0];
  console.log(`pallet-assets index ${assetsIndex}`);

  {
    const n = Number(await un.query.Referenda.ReferendumCount.getValue());
    for (let i = Math.max(0, n - 4); i < n; i++) {
      const r = await un.query.Referenda.ReferendumInfoFor.getValue(i);
      const b = r?.type === "Ongoing" ? await proposalBytes(r.value.proposal) : null;
      console.log(`#${i} ${r?.type} ${r?.type === "Ongoing" ? `track ${r.value.track} submitted@${r.value.submitted} proposal ${b ? toHex(b).slice(0, 140) : json(r.value.proposal).slice(0, 140)}` : ""}`);
    }
  }
  let found = await findExisting();
  if (found) {
    console.log(`A live referendum already names the fund: #${found.index}. Submitting nothing new.`);
  } else {
    // Build Treasury.spend(asset_kind, amount, beneficiary, valid_from) in the first XCM version that encodes.
    const here = { parents: 0, interior: { type: "Here", value: undefined } };
    const assetLoc = { parents: 0, interior: { type: "X2", value: [{ type: "PalletInstance", value: assetsIndex }, { type: "GeneralIndex", value: CASH_ID }] } };
    const junction = { type: "AccountId32", value: { network: undefined, id: toHex(acc) } };
    const x1 = (j, arr) => ({ type: "X1", value: arr ? [j] : j });
    const shapes = [];
    for (const v of ["V5", "V4"]) for (const arr of [false, true]) {
      const accLoc = { parents: 0, interior: x1(junction, arr) };
      shapes.push([`${v}${arr ? " X1-array" : ""}`, v, { location: here, asset_id: assetLoc }, { location: here, account_id: accLoc }]);
      shapes.push([`${v}${arr ? " X1-array" : ""} plain beneficiary`, v, { location: here, asset_id: assetLoc }, accLoc]);
    }
    let call = null;
    for (const [label, v, asset, ben] of shapes) {
      try {
        const tx = un.tx.Treasury.spend({ asset_kind: { type: v, value: asset }, amount, beneficiary: { type: v, value: ben }, valid_from: undefined });
        call = { tx, bytes: await enc(tx), v: label };
        break;
      } catch (e) { console.log(`Treasury.spend in XCM ${label}: ${String(e?.message ?? e).slice(0, 200)}`); }
    }
    if (!call) {
      // Encode it with the runtime's own codec instead, which also says exactly what it rejects.
      const { decAnyMetadata, unifyMetadata } = await import("@polkadot-api/substrate-bindings");
      const { getLookupFn, getDynamicBuilder } = await import("@polkadot-api/metadata-builders");
      const raw = await client._request("state_getMetadata", []);
      const md = unifyMetadata(decAnyMetadata(fromHex(raw)));
      const lookup = getLookupFn(md);
      const builder = getDynamicBuilder(lookup);
      const built = builder.buildCall("Treasury", "spend");
      const names = (e, d) => {
        if (!e || d > 5) return "…";
        if (e.type === "lookupEntry") return names(e.value, d);
        if (e.type === "struct") return `{ ${Object.entries(e.value).map(([k, v]) => `${k}: ${names(v, d + 1)}`).join(", ")} }`;
        if (e.type === "enum") return `enum{ ${Object.entries(e.value).map(([k, v]) => k + (v.type === "void" ? "" : `(${names(v, d + 1)})`)).join(" | ").slice(0, 400)} }`;
        if (e.type === "array") return `[${names(e.value, d + 1)}; ${e.len}]`;
        if (e.type === "sequence") return `Vec<${names(e.value, d + 1)}>`;
        if (e.type === "option") return `Option<${names(e.value, d + 1)}>`;
        if (e.type === "tuple") return `(${e.value.map((x) => names(x, d + 1)).join(", ")})`;
        return e.value ?? e.type;
      };
      console.log(`Treasury.spend at [${built.location}]`);
      const pallet = md.pallets.find((p) => p.name === "Treasury");
      const spendEntry = lookup(pallet.calls.type ?? pallet.calls).value.spend;
      for (const [k, t] of Object.entries(spendEntry.value ?? {})) console.log(`  ${k}: ${names(t, 0).slice(0, 1500)}`);
      for (const [label, v, asset, ben] of shapes) {
        try {
          const args = built.codec.enc({ asset_kind: { type: v, value: asset }, amount, beneficiary: { type: v, value: ben }, valid_from: undefined });
          const bytes = new Uint8Array([...built.location, ...args]);
          call = { tx: null, bytes, v: label + " (runtime codec)" };
          break;
        } catch (e) { console.log(`codec ${label}: ${String(e?.message ?? e).slice(0, 300)}`); }
      }
      if (!call) fail("Could not encode Treasury.spend in any XCM version.");
    }
    console.log(`Treasury.spend (XCM ${call.v}) is ${call.bytes.length} bytes: ${toHex(call.bytes)}`);
    if (!has(call.bytes, acc)) fail("The encoded call does not carry the fund's account; stopping.");

    // Proposal: inline when it fits, otherwise note a preimage first.
    let proposal;
    if (call.bytes.length <= 128) {
      proposal = { type: "Inline", value: call.bytes };
    } else {
      const note = await submitAndWatch(un.tx.Preimage.note_preimage({ bytes: toHex(call.bytes) }), alice.signer, { waitFor: "finalized" });
      if (!note.ok) fail("note_preimage submit failed: " + json(note.error));
      if (!note.value.ok) fail("note_preimage failed: " + formatDispatchError(note.value.dispatchError));
      const { blake2b } = await import("@noble/hashes/blake2.js");
      proposal = { type: "Lookup", value: { hash: toHex(blake2b(call.bytes, { dkLen: 32 })), len: call.bytes.length } };
    }

    // Origin: the smallest spender track this runtime has.
    const names = tracks.map(([, t]) => String(t.name).replace(/[\0\s]+$/, ""));
    const order = ["small_spender", "medium_spender", "big_spender", "treasurer"].filter((n) => names.includes(n));
    if (!order.length) fail("No spender track on this chain.");
    let sent = false;
    for (const name of order) {
      const variant = name.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join("");
      const args = { proposal_origin: { type: "Origins", value: { type: variant, value: undefined } }, proposal, enactment_moment: { type: "After", value: 10 } };
      let tx;
      try {
        tx = un.tx.Referenda.submit(args);
        if (!has(await enc(tx), call.bytes)) throw new Error("the encoded submit does not carry the spend's bytes");
      } catch (e) {
        console.log(`origin ${variant} (unsafe api): ${String(e?.message ?? e).slice(0, 160)}`);
        try {
          const c = await runtimeCodec("Referenda", "submit");
          const bytes = new Uint8Array([...c.location, ...c.codec.enc(args)]);
          console.log(`Referenda.submit built with the runtime codec: ${toHex(bytes)}`);
          // Never send a proposal that isn't the spend: the encoded submit must carry the spend's exact bytes.
          if (!has(bytes, call.bytes)) { console.log("The encoded submit does not carry the spend's bytes; not sending."); try { console.log(json(c.codec.dec(bytes.slice(2)))); } catch {} continue; }
          tx = await un.txFromCallData(toHex(bytes));
        } catch (e2) {
          console.log(`origin ${variant} (runtime codec): ${String(e2?.message ?? e2).slice(0, 300)}`);
          try { const c = await runtimeCodec("Referenda", "submit"); for (const [k, t] of Object.entries(c.fields)) console.log(`  ${k}: ${shape(t).slice(0, 1200)}`); } catch (e3) { console.log("shape: " + e3?.message); }
          continue;
        }
      }
      console.log(`Submitting on track ${name} (origin ${variant})…`);
      const res = await submitAndWatch(tx, alice.signer, { waitFor: "finalized" });
      if (!res.ok) fail("Referenda.submit failed: " + json(res.error));
      if (!res.value.ok) fail("Referenda.submit dispatch failed: " + formatDispatchError(res.value.dispatchError));
      console.log(`Submitted in block ${res.value.block?.number} (${res.value.block?.hash}).`);
      sent = true;
      break;
    }
    if (!sent) fail("Referenda.submit could not be sent on any spender track.");
    found = await findExisting();
    if (!found) fail("Submitted, but no live referendum names the fund yet.");
  }

  const v = found.info.value;
  console.log(`REFERENDUM #${found.index} track ${v.track} submitted@${v.submitted} deciding=${json(v.deciding)} decision_deposit=${json(v.decision_deposit)}`);
  console.log(`REFERENDUM_INDEX=${found.index}`);
  client.destroy();

  if (req.note) {
    const run = (args) => execFileSync("node", ["tools/contracts/call.mjs", req.dir, req.contract, ...args], { stdio: "pipe" }).toString();
    const noted = run(["referendumNoted", "[]"]);
    console.log(noted.trim());
    if (/returns true/.test(noted)) console.log("The fund already has a referendum noted; leaving it.");
    else console.log(run(["noteReferendum", `[${found.index}]`, "--send"]).trim());
    console.log(run(["referendum", "[]"]).trim());
  }
} catch (e) {
  fail(`Failed: ${e?.stack || e}`);
}
process.exit(0);

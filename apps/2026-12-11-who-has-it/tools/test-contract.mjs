// Runs the compiled WhoHasIt bytecode in a local EVM (Cancun) and checks every rule.
// Needs @ethereumjs/vm@8, @ethereumjs/common@4, @ethereumjs/block@5, @ethereumjs/util@9 and viem in /tmp/evmtest.
// Usage: node apps/2026-12-11-who-has-it/tools/test-contract.mjs apps/2026-12-11-who-has-it/contracts/build/WhoHasIt.json
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/tmp/evmtest/");
const { VM } = require("@ethereumjs/vm");
const { Address, hexToBytes, bytesToHex } = require("@ethereumjs/util");
const { Block } = require("@ethereumjs/block");
const { Common, Hardfork, Chain } = require("@ethereumjs/common");
const { encodeFunctionData, decodeFunctionResult, decodeErrorResult } = require("viem");

const art = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const abi = art.abi;
const common = new Common({ chain: Chain.Mainnet, hardfork: Hardfork.Cancun });
const vm = await VM.create({ common });
const who = (b) => new Address(hexToBytes("0x" + b.repeat(20)));
const A = who("11"), B = who("22"), C = who("33");
let now = 1765440000n;
const block = () => Block.fromBlockData({ header: { timestamp: now, gasLimit: 30_000_000n } }, { common });
const dep = await vm.evm.runCall({ caller: A, data: hexToBytes(art.bytecode), gasLimit: 15_000_000n, block: block() });
if (dep.execResult.exceptionError) throw new Error("deploy failed");
const addr = dep.createdAddress;
async function call(from, fn, args = []) {
  const r = await vm.evm.runCall({ caller: from, to: addr, data: hexToBytes(encodeFunctionData({ abi, functionName: fn, args })), gasLimit: 25_000_000n, block: block() });
  const out = bytesToHex(r.execResult.returnValue);
  if (r.execResult.exceptionError) {
    let name = "revert"; try { name = decodeErrorResult({ abi, data: out }).errorName; } catch {}
    return { err: name, gas: r.execResult.executionGasUsed };
  }
  return { ok: decodeFunctionResult({ abi, functionName: fn, data: out }), gas: r.execResult.executionGasUsed };
}
let fails = 0;
const expect = (label, cond) => { if (!cond) { fails++; console.log("FAIL", label); } else console.log("ok  ", label); };
const err = async (label, from, fn, args, name) => { const r = await call(from, fn, args); expect(`${label} -> ${name}`, r.err === name); if (r.err !== name) console.log("   got", r.err ?? "success"); };

await err("empty shelf name", A, "startShelf", ["", "Ana"], "NameEmpty");
await err("long shelf name", A, "startShelf", ["x".repeat(49), "Ana"], "NameTooLong");
await err("no name", A, "startShelf", ["Elm Street", ""], "YourNameNeeded");
await err("long person", A, "startShelf", ["Elm Street", "x".repeat(25)], "YourNameTooLong");
const s1 = await call(A, "startShelf", ["Elm Street", "Ana"]);
expect("start shelf id 1", s1.ok === 1n); console.log("   gas", s1.gas);
await err("no shelf", A, "addThing", [9n, "Ladder", "", ""], "NoSuchShelf");
await err("shelf 0", A, "getShelf", [0n, A.toString()], "NoSuchShelf");
await err("empty thing", A, "addThing", [1n, "", "", ""], "NameEmpty");
await err("long note", A, "addThing", [1n, "Ladder", "n".repeat(121), ""], "NoteTooLong");
const t1 = await call(A, "addThing", [1n, "Ladder", "3 m, in the shed", ""]);
expect("add thing 1 keeps name", t1.ok === 1);
console.log("   gas", t1.gas);
await err("stranger adds without name", B, "addThing", [1n, "Drill", "", ""], "YourNameNeeded");
expect("B adds drill", (await call(B, "addThing", [1n, "Drill", "Bits in the case", "Ben"])).ok === 2);
await err("own thing", A, "checkOut", [1n, 1, 7, ""], "YourOwnThing");
await err("no such thing", B, "checkOut", [1n, 9, 7, ""], "NoSuchThing");
await err("days 0", B, "checkOut", [1n, 1, 0, ""], "BadDays");
await err("days 61", B, "checkOut", [1n, 1, 61, ""], "BadDays");
await err("C needs name", C, "checkOut", [1n, 1, 7, ""], "YourNameNeeded");
const co = await call(B, "checkOut", [1n, 1, 7, ""]);
expect("B checks out ladder", !co.err); console.log("   gas", co.gas);
await err("already out", C, "checkOut", [1n, 1, 3, "Cleo"], "AlreadyOut");
await err("owner removes while out", A, "removeThing", [1n, 1], "StillOut");
await err("stranger checks in", C, "checkIn", [1n, 1], "NotYourLoan");
let th = (await call(C, "getThings", [1n, 1, 10])).ok;
expect("two things", th.length === 2);
expect("ladder with Ben", th[0].holder.toLowerCase() === B.toString() && th[0].holderName === "Ben" && th[0].ownerName === "Ana");
expect("due 7 days", th[0].due === now + 7n * 86400n && th[0].since === now && th[0].loans === 1);
// time passes: overdue
now += 8n * 86400n;
let rows = (await call(B, "shelvesOf", [B.toString()])).ok;
expect("B's shelf row", rows[0].length === 1 && rows[0][0].id === 1n && rows[0][0].things === 2 && rows[0][0].out === 1 && rows[0][0].overdue === 1 && rows[0][0].withMe === 1 && rows[0][0].mineOut === 0);
rows = (await call(A, "shelvesOf", [A.toString()])).ok;
expect("A's shelf row mineOut", rows[0][0].mineOut === 1 && rows[0][0].withMe === 0);
expect("C not a member", (await call(C, "shelvesOf", [C.toString()])).ok[0].length === 0);
// owner checks in
expect("owner checks in", !(await call(A, "checkIn", [1n, 1])).err);
await err("check in again", B, "checkIn", [1n, 1], "NotOut");
th = (await call(C, "getThings", [1n, 1, 10])).ok;
expect("back on shelf, last holder Ben", th[0].holder === "0x0000000000000000000000000000000000000000" && th[0].lastHolderName === "Ben" && th[0].lastBack === now && th[0].due === 0n);
// borrower checks in
expect("C checks out ladder", !(await call(C, "checkOut", [1n, 1, 60, "Cleo"])).err);
expect("borrower checks in", !(await call(C, "checkIn", [1n, 1])).err);
th = (await call(C, "getThings", [1n, 1, 10])).ok;
expect("loans 2", th[0].loans === 2 && th[0].lastHolderName === "Cleo");
// remove
await err("not owner removes", B, "removeThing", [1n, 1], "NotYourThing");
expect("owner removes", !(await call(A, "removeThing", [1n, 1])).err);
await err("remove twice", A, "removeThing", [1n, 1], "ThingRemoved");
await err("check out removed", B, "checkOut", [1n, 1, 3, ""], "ThingRemoved");
th = (await call(C, "getThings", [1n, 1, 10])).ok;
expect("removed flagged, still listed", th.length === 2 && th[0].removed === true);
expect("row counts skip removed", (await call(A, "shelvesOf", [A.toString()])).ok[0][0].things === 1);
// rename
await err("setName empty", B, "setName", [1n, ""], "YourNameNeeded");
expect("rename Ben", !(await call(B, "setName", [1n, "Benny"])).err);
const sh = (await call(B, "getShelf", [1n, B.toString()])).ok;
expect("getShelf", sh[0] === "Elm Street" && sh[1] === "Ana" && sh[3] === 2 && sh[4] === now && sh[5] === "Benny");
// paging and fill
for (let i = 3; i <= 200; i++) { const r = await call(C, "addThing", [1n, `Thing ${i}`, "", ""]); if (r.err) { expect(`fill ${i}`, false); break; } }
await err("shelf full", C, "addThing", [1n, "One more", "", ""], "ShelfFull");
const p1 = (await call(C, "getThings", [1n, 1, 500])); expect("page capped at 50", p1.ok.length === 50); console.log("   page gas", p1.gas);
const p4 = (await call(C, "getThings", [1n, 151, 50])).ok; expect("last page", p4.length === 50 && p4[49].id === 200);
expect("past the end empty", (await call(C, "getThings", [1n, 201, 50])).ok.length === 0);
expect("from 0 means 1", (await call(C, "getThings", [1n, 0, 2])).ok[0].id === 1);
// many shelves for one account
for (let i = 2; i <= 25; i++) await call(B, "startShelf", [`Shelf ${i}`, "Ben"]);
const many = await call(B, "shelvesOf", [B.toString()]);
expect("shelvesOf capped at 20, newest first", many.ok[0].length === 20 && many.ok[0][0].id === 25n); console.log("   shelvesOf gas", many.gas);
const full = await call(C, "shelvesOf", [C.toString()]);
console.log("   shelvesOf with a 200-thing shelf gas", full.gas);
expect("shelf count", (await call(A, "shelfCount")).ok === 25n);
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);

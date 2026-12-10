// Runs the compiled SquareOff bytecode in a local EVM (Cancun) and checks every rule.
// Needs @ethereumjs/vm@8, @ethereumjs/common@4, @ethereumjs/block and viem installed in /tmp/evmtest.
// Usage: node apps/2026-12-10-square-off/tools/test-contract.mjs apps/2026-12-10-square-off/contracts/build/SquareOff.json
import { createRequire } from "node:module";
const require = createRequire("/tmp/evmtest/");
const { VM } = require("@ethereumjs/vm");
const { Address, hexToBytes, bytesToHex } = require("@ethereumjs/util");
const { Block } = require("@ethereumjs/block");
const { encodeFunctionData, decodeFunctionResult, decodeErrorResult } = require("viem");
import fs from "node:fs";
const art = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const abi = art.abi;
const { Common, Hardfork, Chain } = require("@ethereumjs/common");
const common = new Common({ chain: Chain.Mainnet, hardfork: Hardfork.Cancun });
const vm = await VM.create({ common });
const A = new Address(hexToBytes("0x" + "11".repeat(20)));
const B = new Address(hexToBytes("0x" + "22".repeat(20)));
const C = new Address(hexToBytes("0x" + "33".repeat(20)));
let now = 1765350000n;
const block = () => Block.fromBlockData({ header: { timestamp: now, gasLimit: 30_000_000n } }, { common });
const dep = await vm.evm.runCall({ caller: A, data: hexToBytes(art.bytecode), gasLimit: 10_000_000n, block: block() });
const addr = dep.createdAddress;
async function call(who, fn, args = []) {
  const r = await vm.evm.runCall({ caller: who, to: addr, data: hexToBytes(encodeFunctionData({ abi, functionName: fn, args })), gasLimit: 5_000_000n, block: block() });
  const out = bytesToHex(r.execResult.returnValue);
  if (r.execResult.exceptionError) {
    let name = "revert"; try { name = decodeErrorResult({ abi, data: out }).errorName; } catch {}
    return { err: name, gas: r.execResult.executionGasUsed };
  }
  return { ok: decodeFunctionResult({ abi, functionName: fn, data: out }), gas: r.execResult.executionGasUsed };
}
let fails = 0;
const expect = (label, cond) => { if (!cond) { fails++; console.log("FAIL", label); } else console.log("ok  ", label); };
expect("bad size", (await call(A, "createGame", [2, 2, 3600, "Ann"])).err === "BadSize");
expect("bad seats", (await call(A, "createGame", [3, 5, 3600, "Ann"])).err === "BadSeats");
expect("bad time", (await call(A, "createGame", [3, 2, 60, "Ann"])).err === "BadTurnTime");
expect("empty name", (await call(A, "createGame", [3, 2, 3600, ""])).err === "NameEmpty");
expect("long name", (await call(A, "createGame", [3, 2, 3600, "x".repeat(21)])).err === "NameTooLong");
const cr = await call(A, "createGame", [3, 2, 3600, "Ann"]); console.log("create gas", cr.gas);
expect("create id 1", cr.ok === 1n);
expect("move before start", (await call(A, "move", [1n, 0])).err === "NotPlaying");
expect("join twice", (await call(A, "join", [1n, "Ann"])).err === "AlreadyIn");
expect("no game", (await call(B, "join", [9n, "Bo"])).err === "NoSuchGame");
const j = await call(B, "join", [1n, "Bo"]); expect("join ok", !j.err);
expect("join full", (await call(C, "join", [1n, "Cy"])).err === "GameStarted");
expect("not your turn", (await call(B, "move", [1n, 0])).err === "NotYourTurn");
expect("no such line", (await call(A, "move", [1n, 24])).err === "NoSuchLine");
// 3x3: H = 12 lines (r 0..3, c 0..2), V = 12 (r 0..2, c 0..3). Box(0,0): top 0, bottom 3, left 12, right 13.
let g;
const st = async () => { const r = await call(A, "getGame", [1n]); if (r.err) console.log("getGame", r); g = r.ok; };
await call(A, "move", [1n, 0]); await st(); expect("turn passes to B", g[3] === 1);
expect("line taken", (await call(B, "move", [1n, 0])).err === "LineTaken");
await call(B, "move", [1n, 3]); await call(A, "move", [1n, 12]); await st(); expect("turn to B", g[3] === 1);
const m = await call(B, "move", [1n, 13]); console.log("move gas", m.gas); await st();
expect("B claimed box 0 and keeps turn", g[3] === 1 && (g[9] & 7n) === 2n);
// double box: box(0,1): top 1, bottom 4, left 13, right 14. box(1,1): top 4 bottom 7 left 17 right 18
// draw 1, 14, 7, 17, 18 then 4 closes both
await call(B, "move", [1n, 1]); // turn -> A
await call(A, "move", [1n, 14]); // -> B
await call(B, "move", [1n, 7]); // -> A
await call(A, "move", [1n, 17]); // -> B
await call(B, "move", [1n, 18]); // -> A
await call(A, "move", [1n, 4]); await st();
expect("A double claim", ((g[9] >> 3n) & 7n) === 1n && ((g[9] >> 12n) & 7n) === 1n && g[3] === 0);
// pass turn
expect("pass by mover", (await call(A, "passTurn", [1n])).err === "MoveInstead");
expect("pass too early", (await call(B, "passTurn", [1n])).err === "TurnNotLate");
expect("pass by stranger", (await call(C, "passTurn", [1n])).err === "NotAPlayer");
now += 3601n;
expect("pass late ok", !(await call(B, "passTurn", [1n])).err); await st(); expect("turn now B", g[3] === 1);
// finish the game: play all remaining lines in order with whoever's turn it is
for (let i = 0; i < 24; i++) {
  await st(); if (g[2] === 2) break;
  const lines = g[8]; let line = -1; for (let k = 0; k < 24; k++) if (((lines >> BigInt(k)) & 1n) === 0n) { line = k; break; }
  const who = g[10][g[3]].toLowerCase() === A.toString() ? A : B;
  const r = await call(who, "move", [1n, line]); if (r.err) { console.log("err", r.err); break; }
}
await st(); expect("game over", g[2] === 2 && g[6] === 24);
let total = 0; for (let b = 0; b < 9; b++) if (((g[9] >> BigInt(3 * b)) & 7n) !== 0n) total++;
expect("all 9 boxes owned", total === 9);
expect("move after over", (await call(A, "move", [1n, 0])).err === "NotPlaying");
// 6x6, 4 seats
await call(A, "createGame", [6, 4, 86400, "Ann"]);
await call(B, "join", [2n, "Bo"]); await call(C, "join", [2n, "Cy"]);
const D = new Address(hexToBytes("0x" + "44".repeat(20)));
await call(D, "join", [2n, "Di"]);
const g2 = (await call(A, "getGame", [2n])).ok; expect("6x6 playing with 4", g2[1] === 4 && g2[2] === 1);
const last = await call(A, "move", [2n, 83]); expect("line 83 ok", !last.err);
const rows = (await call(B, "gamesOf", [B.toString(), 0n, 10n])).ok;
expect("gamesOf newest first", rows[1] === 2n && rows[0][0].id === 2n && rows[0][0].me === 1 && rows[0][1].id === 1n);
expect("gamesOf offset", (await call(B, "gamesOf", [B.toString(), 5n, 10n])).ok[0].length === 0);
console.log(fails ? `${fails} FAILED` : "all passed");

import * as G from "../src/game.ts";
let fails = 0;
const ok = (label: string, c: boolean) => { if (!c) { fails++; console.log("FAIL", label); } };
ok("3x3 lines", G.lineCount(3) === 24 && G.lineCount(6) === 84);
ok("line names", G.lineName(3, 0) === "A1 to B1" && G.lineName(3, 12) === "A1 to A2" && G.lineName(3, 23) === "D3 to D4");
ok("box sides", JSON.stringify(G.sides(3, 0, 0)) === "[0,3,12,13]");
ok("boxesOf edge", G.boxesOf(3, 0).length === 1 && G.boxesOf(3, 3).length === 2 && G.boxesOf(3, 12).length === 1);
let threw = ""; try { G.applyLine(3, 1n, 0n, 0, 0); } catch (e) { threw = (e as Error).message; } ok("taken", threw === "LineTaken");
threw = ""; try { G.applyLine(3, 0n, 0n, 24, 0); } catch (e) { threw = (e as Error).message; } ok("no line", threw === "NoSuchLine");
// same double-claim sequence as the contract test
let g = G.practiceGame(3, "A", 0);
for (const l of [0, 3, 12, 13]) g = G.playLine(g, l, 0);
ok("B claimed (0,0)", G.ownerOf(g.boxes, 3, 0, 0) === 1 && g.turn === 1);
for (const l of [1, 14, 7, 17, 18, 4]) g = G.playLine(g, l, 0);
ok("A double", G.ownerOf(g.boxes, 3, 0, 1) === 0 && G.ownerOf(g.boxes, 3, 1, 1) === 0 && g.turn === 0);
// full games with the house on both sides, every size, many seeds
let houseWins = 0, games = 0;
for (const n of G.SIZES) for (let s = 0; s < 40; s++) {
  let x = G.practiceGame(n, "R", 0);
  let seed = s + 1; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let guard = 0;
  while (x.status !== G.OVER && guard++ < 200) {
    const l = x.turn === 1 ? G.houseMove(n, x.lines, rand) : (() => { const free = []; for (let i = 0; i < G.lineCount(n); i++) if (!G.has(x.lines, i)) free.push(i); return free[Math.floor(rand() * free.length)]; })();
    x = G.playLine(x, l, 0);
  }
  games++;
  const sc = G.scores(x);
  ok(`game ${n}/${s} ends`, x.status === G.OVER && x.moves === G.lineCount(n) && sc[0] + sc[1] === n * n && G.boxesLeft(x) === 0);
  if (sc[1] > sc[0]) houseWins++;
}
console.log(`house beat a random player in ${houseWins} of ${games} games`);
ok("house strong vs random", houseWins / games > 0.85);
ok("fmtSpan", G.fmtSpan(30) === "under a minute" && G.fmtSpan(3700) === "1 h 1 min" && G.fmtSpan(90000) === "1 day 1 h" && G.fmtSpan(86400 * 3) === "3 days");
ok("names", G.checkName("  ") !== undefined && G.checkName("x".repeat(21)) !== undefined && G.checkName("Ana") === undefined && G.checkName("ééééééééééé") !== undefined);
ok("hash", G.gameIdFromHash("#g=12") === 12 && G.gameIdFromHash("#g=0") === null && G.gameIdFromHash("#g=x") === null);
const v = { ...G.practiceGame(3, "A", 0), status: G.OVER, boxes: 0n };
let b = 0n; for (let i = 0; i < 9; i++) b |= BigInt(i < 5 ? 1 : 2) << BigInt(3 * i);
ok("verdict win", G.verdict({ ...v, boxes: b }, 0) === "You won with 5 of 9 boxes.");
ok("verdict other", G.verdict({ ...v, boxes: b }, 1) === "A won with 5 of 9 boxes.");
console.log(fails ? `${fails} FAILED` : "all passed");

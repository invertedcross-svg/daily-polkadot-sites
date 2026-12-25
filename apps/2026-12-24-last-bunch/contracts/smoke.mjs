// One tiny real sale on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// A contract that fails this never gets its address saved. Bob opens a stall with 2 bunches, from
// 3 units (0.000003 CASH) down to 1, losing a unit a minute. Alice says yes at 3 or 2. Bob sells the
// other bunch by hand once the price has dropped, which stops it. Alice collects: Bob gets the last
// price and she gets the difference back. The contract must hold nothing of theirs afterwards.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function smoke({ read, send, deployer, assetAt, assetBalance, ensureMapped, address }) {
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const who of [alice, bob]) await ensureMapped(who);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the contract's CASH address is wrong");
  const [aliceStart, bobStart] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, bob)];
  if (aliceStart < 3n) throw new Error("Alice holds no test CASH");

  await send("approve", [address, 3n], alice, 0n, cash);
  const now = Math.floor(Date.now() / 1000);
  await send("open", [{ stall: "Smoke test", place: "Paseo", what: "Two bunches", count: 2, from: 3n, floor: 1n, step: 1n, every: 60, closesAt: now + 1200, collectBy: now + 1800 }], bob);
  const id = await read("saleCount");
  await send("yes", [id, 3n, "Alice"], alice);
  const [mine] = await read("yeses", [id, 0n, 1n]);
  console.log(`  sale ${id}: Alice said yes at ${mine.paid} units`);

  const refused = async (what, fn, args, who, why) => {
    try { await read(fn, args, who); } catch (e) { if (why.test(String(e))) { console.log(`  refused: ${what}`); return; } throw e; }
    throw new Error(`not refused: ${what}`);
  };
  await refused("a second yes", "yes", [id, 3n, "Alice"], alice, /OneEach/);
  await refused("a yes at your own stall", "yes", [id, 3n, "Bob"], bob, /OwnStall/);
  await refused("collecting while it falls", "collect", [id], alice, /StillFalling/);

  for (let i = 0; i < 20; i++) {
    const [price] = await read("priceNow", [id]);
    if (price < mine.paid) break;
    await sleep(15_000);
  }
  await send("soldByHand", [id, 1], bob);
  const s = await read("sale", [id]);
  if (s.left !== 0 || s.stoppedAt === 0 || s.lastPrice >= mine.paid) throw new Error("the last bunch did not stop the price under Alice's yes");
  await send("collect", [id], alice);
  const [aliceEnd, bobEnd] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, bob)];
  if (aliceEnd !== aliceStart - s.lastPrice || bobEnd !== bobStart + s.lastPrice) throw new Error("the last price or the change went wrong");
  console.log(`  stopped at ${s.lastPrice}: Bob was paid it, and Alice got ${mine.paid - s.lastPrice} back`);
}

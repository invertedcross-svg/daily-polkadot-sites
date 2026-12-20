// End-to-end check of TheUsual on Paseo, run by the "Deploy contract to Paseo" workflow right after
// deploying: one tiny real week with real (testnet) CASH, the pUSD asset 50000413 on Asset Hub.
// Bob writes a bakery with one thing at 1 unit (0.000001 CASH), orders closing 5 minutes before a
// 3 minute pickup. Alice (the dev account that holds test CASH) allows the contract 2 units, starts
// a standing order for one, and buys one spare. At the cutoff Bob runs the standing orders: Alice's
// buys its loaf and leaves its receipt. Bob marks the bake out of the oven, hands it over, and after
// the pickup window collects the week's 2 units. CASH balances are checked at the end.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function smoke({ viem, read, send, deployer, assetAt, assetBalance, ensureMapped, address }) {
  const { stringToHex } = viem;
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const who of [alice, bob]) await ensureMapped(who);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("TheUsual's CASH address is wrong");

  const aliceStart = await assetBalance(CASH_ID, alice);
  const bobStart = await assetBalance(CASH_ID, bob);
  if (aliceStart < 2n) throw new Error(`Alice needs at least 2 units of test CASH (has ${aliceStart})`);
  console.log(`  CASH before: Alice ${aliceStart}, Bob ${bobStart} (6 decimals)`);

  const CUTOFF = 300; // seconds before pickup
  const PICKUP = 180;
  const firstPickup = BigInt(Math.floor(Date.now() / 1000) + CUTOFF + 240); // orders close in about 4 minutes
  await send("openBakery", [stringToHex("Smoke Test Bakery", { size: 32 }), [stringToHex("Smoke loaf", { size: 32 })], [1n], [2], firstPickup, PICKUP, CUTOFF], bob);
  const bakery = await read("bakeryCount");
  const bk = await read("getBakery", [bakery]);
  if (bk.baker.toLowerCase() !== bob.h160.toLowerCase() || bk.firstPickup !== firstPickup) throw new Error(`bakery ${bakery} isn't Bob's (another opened at the same time?)`);
  console.log(`  bakery ${bakery} opened by Bob; orders close at ${new Date(Number(firstPickup - BigInt(CUTOFF)) * 1000).toISOString()}`);

  await send("approve", [address, 2n], alice, 0n, cash);
  await send("join", [bakery, [1], 1, 1n], alice);
  const usual = await read("usualCount");
  const u = await read("getUsual", [usual]);
  if (u.regular.toLowerCase() !== alice.h160.toLowerCase() || u.weeklyCap !== 1n || !u.active) throw new Error("the standing order reads back wrong");
  let refused = false;
  try { await read("join", [bakery, [1], 1, 0n], alice); } catch (e) { refused = /OverCap/.test(String(e)); }
  if (!refused) throw new Error("a standing order over its cap was accepted");
  console.log(`  standing order ${usual} started; one over its cap is refused`);

  await send("buySpares", [bakery, 0, [1]], alice);
  refused = false;
  try { await read("buyUsuals", [bakery, 0, [usual]], bob); } catch (e) { refused = /TooEarly/.test(String(e)); }
  if (!refused) throw new Error("standing orders could run before the cutoff");
  console.log("  a spare bought; running the orders before the cutoff is refused");

  // Paseo's block clock can run behind the wall clock, so wait until the chain itself says the time has come.
  const untilChain = async (what, fn, args, who, early) => {
    const giveUp = Date.now() + 8 * 60_000;
    for (;;) {
      try { await read(fn, args, who); return; } catch (e) {
        if (!early.test(String(e)) || Date.now() > giveUp) throw e;
      }
      console.log(`  waiting for ${what} on Paseo's clock`);
      await sleep(20_000);
    }
  };
  const cutoffAt = Number(firstPickup) - CUTOFF;
  const wait = cutoffAt * 1000 - Date.now() + 15_000;
  if (wait > 0) { console.log(`  waiting ${Math.round(wait / 1000)} s for the cutoff`); await sleep(wait); }
  await untilChain("the cutoff", "buyUsuals", [bakery, 0, [usual]], bob, /TooEarly/);
  await send("buyUsuals", [bakery, 0, [usual]], bob);
  if (Number(await read("results", [usual, 0])) !== 1) throw new Error("Alice's standing order didn't buy");
  let w = await read("getWeek", [bakery, 0]);
  if (w.held !== 2n || w.bought !== 1) throw new Error(`expected 2 units held and 1 bought, got ${w.held} and ${w.bought}`);
  await send("buyUsuals", [bakery, 0, [usual]], bob);
  w = await read("getWeek", [bakery, 0]);
  if (w.held !== 2n) throw new Error("running the orders twice charged twice");
  console.log(`  at the cutoff Alice's order bought its loaf (receipt stored); running again charges nothing`);

  await send("markBaked", [bakery, 0], bob);
  await send("handOver", [bakery, 0, [alice.h160]], bob);
  if (!(await read("handedOver", [bakery, 0, alice.h160]))) throw new Error("hand-over didn't record");
  const endAt = Number(firstPickup) + PICKUP;
  const wait2 = endAt * 1000 - Date.now() + 15_000;
  if (wait2 > 0) { console.log(`  waiting ${Math.round(wait2 / 1000)} s for the pickup window to end`); await sleep(wait2); }
  await untilChain("the end of pickup", "collect", [bakery, 0], bob, /NotYet/);
  await send("collect", [bakery, 0], bob);
  const aliceEnd = await assetBalance(CASH_ID, alice);
  const bobEnd = await assetBalance(CASH_ID, bob);
  if (aliceEnd !== aliceStart - 2n || bobEnd !== bobStart + 2n) throw new Error(`balances after: Alice ${aliceEnd}, Bob ${bobEnd}; expected ${aliceStart - 2n} and ${bobStart + 2n}`);
  console.log(`  CASH after: Alice ${aliceEnd}, Bob ${bobEnd}: the week's 2 units reached the baker`);
}

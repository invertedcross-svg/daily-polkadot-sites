// One tiny real night on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// A contract that fails this never gets its address saved. Bob opens a night with 3 songs. Alice puts
// 3 units (0.000003 CASH) on one and 2 on another, takes the 2 off again, and puts 1 there. Bob starts
// the first and is paid after the 10 minutes. He closes, and the call that
// pays him sends Alice's 1 unit back. The
// contract must hold nothing of theirs afterwards. It takes about 12 minutes.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function smoke({ read, send, deployer, assetAt, assetBalance, ensureMapped, address }) {
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const who of [alice, bob]) await ensureMapped(who);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the contract's CASH address is wrong");
  const [aliceStart, bobStart] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, bob)];
  if (aliceStart < 6n) throw new Error("Alice holds no test CASH");

  const refused = async (what, fn, args, who, why) => {
    try { await read(fn, args, who); } catch (e) { if (why.test(String(e))) { console.log(`  refused: ${what}`); return; } throw e; }
    throw new Error(`not refused: ${what}`);
  };
  const now = Math.floor(Date.now() / 1000);
  await send("open", ["Bob", "Smoke test", now + 3600, "Moon River\nAt Last\nPiano Man"], bob);
  const id = await read("nightCount");
  await send("approve", [address, 6n], alice, 0n, cash);
  await send("back", [id, 1, 3n, "Alice"], alice);
  await send("back", [id, 2, 2n, "Alice"], alice);
  await refused("money on your own night", "back", [id, 1, 1n, "Bob"], bob, /OwnNight/);
  await refused("a song that is not on the list", "back", [id, 9, 1n, "Alice"], alice, /NoSong/);
  await refused("starting someone else's night", "start", [id, 0n], alice, /NotYours/);
  await send("takeOff", [id, 1n], alice);
  await send("back", [id, 2, 1n, "Alice"], alice);

  await send("start", [id, 0n], bob);
  await refused("taking money off a started song", "takeOff", [id, 0n], alice, /AlreadyStarted/);
  await refused("collecting in the first 10 minutes", "settle", [id, [0], []], bob, /TooEarly/);
  await send("close", [id], bob);

  const [started] = await read("piles", [id, 0n, 1n]);
  console.log(`  night ${id}: started at ${started.startedAt}, waiting for the 10 minutes`);
  for (let i = 0; ; i++) {
    try { await read("settle", [id, [0], []], alice); break; } catch (e) { if (!/TooEarly/.test(String(e)) || i > 50) throw e; }
    await sleep(15_000);
  }
  await send("settle", [id, [0], [1]], alice); // anyone may
  const [aliceEnd, bobEnd] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, bob)];
  if (aliceEnd !== aliceStart - 3n || bobEnd !== bobStart + 3n) throw new Error(`the money went wrong: Alice ${aliceEnd - aliceStart}, Bob ${bobEnd - bobStart}`);
  console.log("  Bob was paid 3 units for the song he played, and Alice's other 3 units came back");
}

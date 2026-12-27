// Two tiny real calls on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// A contract that fails this never gets its address saved. Bob opens a page at 1 unit (0.000001 CASH)
// a minute. Alice asks with 5 units, Bob is ready, Alice starts, and she stops after two whole minutes
// or more: Bob gets one unit a minute and the rest comes back. Then she asks again and takes it back.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function smoke({ read, send, deployer, assetAt, assetBalance, ensureMapped, address }) {
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const who of [alice, bob]) await ensureMapped(who);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the contract's CASH address is wrong");
  const [aliceStart, bobStart] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, bob)];
  if (aliceStart < 10n) throw new Error("Alice holds no test CASH");

  const refused = async (what, fn, args, who, why) => {
    try { await read(fn, args, who); } catch (e) { if (why.test(String(e))) { console.log(`  refused: ${what}`); return; } throw e; }
    throw new Error(`not refused: ${what}`);
  };
  const see = async (id) => (await read("asks", [[id]]))[0];
  await send("openPage", [{ name: "Smoke test", about: "A tiny call", rate: 1n, free: 0, every: 5, walkIn: false }, "Bob", `0x${"01".repeat(32)}`], bob);
  const page = await read("pageCount");
  await send("approve", [address, 10n], alice, 0n, cash);
  await refused("asking on your own page", "ask", [page, 1, 5n, "0x"], bob, /OwnPage/);
  await refused("a price that changed", "ask", [page, 7, 5n, "0x"], alice, /Changed/);
  await send("ask", [page, 1, 5n, "0x0102"], alice);
  const id = await read("askCount");
  await refused("starting before anyone is ready", "start", [id], alice, /NotReady/);
  await send("ready", [id], bob);
  await refused("the seller starting the clock", "start", [id], bob, /NotYours/);
  await send("start", [id], alice);
  for (let i = 0; (await read("clock", [id]))[0] < 2; i++) { if (i > 20) throw new Error("the clock does not count"); await sleep(10_000); }
  await send("stop", [id], alice);
  const over = await see(id);
  const [aliceEnd, bobEnd] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, bob)];
  if (over.paid !== BigInt(over.mins) || bobEnd !== bobStart + over.paid || aliceEnd !== aliceStart - over.paid) throw new Error(`the money went wrong: ${over.mins} minutes, Bob ${bobEnd - bobStart}, Alice ${aliceEnd - aliceStart}`);
  console.log(`  ${over.mins} whole minutes: Bob was paid ${over.paid} units and ${5n - over.paid} came back to Alice`);

  await send("ask", [page, 1, 5n, "0x"], alice);
  await send("stop", [id + 1n], alice);
  if ((await assetBalance(CASH_ID, alice)) !== aliceEnd) throw new Error("the second ask did not come back whole");
  if ((await read("balanceOf", [address], alice, cash)) !== 0n) throw new Error("the contract still holds something");
  console.log("  asked again, taken back whole, and the contract is empty");
}

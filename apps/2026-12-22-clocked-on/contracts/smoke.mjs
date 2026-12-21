// One tiny real round on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// A contract that fails this never gets its address saved. EXAMPLE, rewrite it with the contract:
// Alice puts 1 unit (0.000001 CASH) in, Bob cannot take it, and she takes it out again.
export default async function smoke({ read, send, deployer, assetAt, assetBalance, ensureMapped, address }) {
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const who of [alice, bob]) await ensureMapped(who);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the contract's CASH address is wrong");

  const start = await assetBalance(CASH_ID, alice);
  if (start < 1n) throw new Error("Alice holds no test CASH");
  const before = await read("held", [alice.h160]);
  await send("approve", [address, 1n], alice, 0n, cash);
  await send("put", [1n], alice);
  if ((await read("held", [alice.h160])) !== before + 1n) throw new Error("the put reads back wrong");

  let refused = false;
  try { await read("take", [], bob); } catch (e) { refused = /NothingToTake/.test(String(e)); }
  if (!refused) throw new Error("Bob could take CASH he never put in");

  await send("take", [], alice);
  if ((await assetBalance(CASH_ID, alice)) !== start + before) throw new Error("Alice did not get her CASH back");
  console.log("  put in, refused to a stranger, taken out");
}

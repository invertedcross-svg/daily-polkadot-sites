// One small loan of each kind on Paseo, run by the "Deploy contract to Paseo" workflow right after
// deploying. Alice lends, Bob borrows. One deposit goes back early, one pays for damage in part.
export default async function smoke({ read, send, deployer, assetAt, assetBalance, ensureMapped, address }) {
  const CASH_ID = 50000413, ZERO = "0x0000000000000000000000000000000000000000";
  const cash = assetAt(CASH_ID);
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const who of [alice, bob]) await ensureMapped(who);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the contract's CASH address is wrong");
  const [a0, b0] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, bob)];
  if (b0 < 20n) throw new Error("Bob holds no test CASH");
  const terms = (n) => `0x${n.toString(16).padStart(64, "0")}`;
  const day = BigInt(Math.floor(Date.now() / 1000) + 86400);

  await send("approve", [address, 20n], bob, 0n, cash);
  await send("lock", [alice.h160, ZERO, 10n, day, terms(1)], bob);
  await send("lock", [alice.h160, ZERO, 10n, day, terms(2)], bob);
  let early = false;
  try { await read("back", [1n], bob); } catch (e) { early = /TooEarly/.test(String(e)); }
  if (!early) throw new Error("the deposit could be taken before its day");
  await send("fine", [1n], alice);
  await send("claim", [2n, 4n, terms(9)], alice);
  await send("answer", [2n, 3n], bob);
  await send("accept", [2n, 3n], alice);
  if ((await assetBalance(CASH_ID, alice)) !== a0 + 3n) throw new Error("Alice did not get the 3 units agreed");
  if ((await assetBalance(CASH_ID, bob)) !== b0 - 3n) throw new Error("Bob did not get the rest back");
  const [ids] = await read("loansOf", [bob.h160, 0n, 5n]);
  if (ids.length !== 2) throw new Error("the list reads back wrong");
  console.log("  one deposit back early, one settled for part of the claim");
}

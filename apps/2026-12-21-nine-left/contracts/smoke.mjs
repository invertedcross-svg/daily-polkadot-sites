// One small real class on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// Bob teaches. Alice buys a pack of three for 30 units (0.00003 CASH), says "I'm here" at a class that
// is about to begin, and Bob is paid 10. Then he stops, and the other 20 go back to her.
export default async function smoke({ read, send, deployer, assetAt, assetBalance, ensureMapped, address }) {
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const who of [alice, bob]) await ensureMapped(who);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the contract's CASH address is wrong");
  if ((await assetBalance(CASH_ID, alice)) < 30n) throw new Error("Alice holds no test CASH");

  await send("start", ["Bob", "Yoga", "Test hall", "Europe/London", { count: 3, mats: 4, price: 30n, single: 12n }], bob);
  const teacher = Number(await read("teacherOf", [bob.h160]));
  await send("add", [[BigInt(Math.floor(Date.now() / 1000) + 900)], 60], bob);
  const [ids] = await read("classesOf", [teacher, 0n, 5n]);
  const lesson = Number(ids[ids.length - 1]);

  const [a0, b0] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, bob)];
  await send("approve", [address, 30n], alice, 0n, cash);
  await send("buy", [teacher, "Alice", 3, 30n], alice);
  const pack = Number(await read("openPack", [teacher, alice.h160]));
  let refused = false;
  try { await read("here", [lesson], bob); } catch (e) { refused = /NoPack/.test(String(e)); }
  if (!refused) throw new Error("Bob could spend a class that is not his");
  await send("here", [lesson], alice);
  if ((await assetBalance(CASH_ID, bob)) !== b0 + 10n) throw new Error("Bob was not paid for the class");
  if ((await read("guests", [lesson])).length !== 1) throw new Error("the class has no guest");

  await send("stop", [], bob);
  await send("takeBack", [pack], alice);
  if ((await assetBalance(CASH_ID, alice)) !== a0 - 10n) throw new Error("Alice did not get the rest back");
  console.log("  a pack bought, one class taken and paid, the rest back when the teacher stopped");
}

// One small real split on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// Bob posts something that cost $1, covered by one person. Alice pays the $1. Charlie joins for 50
// cents, which goes back to Alice, and at that share it is free.
export default async function smoke({ read, send, deployer, assetAt, assetBalance, ensureMapped, fund, viem, address }) {
  const CASH_ID = 50000413, cash = assetAt(CASH_ID), DOLLAR = 1_000_000n;
  const alice = deployer("Alice"), bob = deployer("Bob"), charlie = deployer("Charlie");
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the contract's CASH address is wrong");
  for (const who of [alice, bob]) await ensureMapped(who);
  await fund(charlie, 200_000_000_000n);
  await ensureMapped(charlie);
  if ((await assetBalance(CASH_ID, alice)) < 2n * DOLLAR) throw new Error("Alice holds too little test CASH");
  if ((await assetBalance(CASH_ID, charlie)) < DOLLAR / 2n) await send("transfer", [charlie.h160, DOLLAR / 2n], alice, 0n, cash);

  const one = (n) => viem.toHex(n, { size: 32 });
  await send("post", [{ title: "Smoke test", by: "Bob", what: "Nothing much", bill: "Test $1", ask: DOLLAR, first: 1, file: one(1), key: one(7) }], bob);
  const id = Number(await read("postCount"));
  const held = () => read("balanceOf", [address], alice, cash);
  const [a0, b0, c0] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, bob), await held()];
  await send("approve", [address, DOLLAR], alice, 0n, cash);
  await send("join", [id, "Alice", DOLLAR], alice);
  if ((await assetBalance(CASH_ID, bob)) !== b0 + DOLLAR) throw new Error("Bob did not get his cost back");
  let refused = false;
  try { await read("keyOf", [id, charlie.h160]); } catch (e) { refused = /NotIn/.test(String(e)); }
  if (!refused) throw new Error("the key was given to someone who is not in");
  await send("approve", [address, DOLLAR / 2n], charlie, 0n, cash);
  await send("join", [id, "Charlie", DOLLAR / 2n], charlie);
  await send("collect", [[id]], alice);
  if ((await assetBalance(CASH_ID, alice)) !== a0 - DOLLAR / 2n) throw new Error("Alice did not end at 50 cents");
  if ((await held()) !== c0) throw new Error("money was left behind");
  const [, , free] = await read("get", [id]);
  if (!free) throw new Error("it is not free at 50 cents");
  console.log("  a dollar split in two, the first one paid back, and then free for everyone");
}

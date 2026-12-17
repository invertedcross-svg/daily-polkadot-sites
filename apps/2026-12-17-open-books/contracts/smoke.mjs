// End-to-end check of OpenBooks on Paseo, run by the "Deploy contract to Paseo" workflow right after
// deploying, with real (testnet) CASH, the pUSD asset 50000413 on Asset Hub. The fund's curators are
// the dev accounts Alice, Bob and Charlie, 2 of 3 to sign, with "Curators" as their pay line.
//   1. Alice tops the fund up with 2 CASH (approve, then topUp).
//   2. Dave, who isn't verified as a person, asks for 1 CASH from Guides: all three curators must
//      sign, and the third signature pays him.
//   3. Bob, a curator, can't ask from Guides (CuratorPayWrongLine); he asks 0.5 CASH from Curators,
//      can't sign it himself (SelfSign), and Alice and Charlie's two signatures pay him.
// Balances and the lines are checked at the end. The fund keeps this history, so the live page has
// real requests to show.
export default async function smoke({ read, send, deployer, assetBalance, assetAt, ensureMapped, fund, balance, address }) {
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const C = (n) => BigInt(Math.round(n * 1_000_000));
  const alice = deployer("Alice"), bob = deployer("Bob"), charlie = deployer("Charlie"), dave = deployer("Dave");
  for (const p of [charlie, dave]) if ((await balance(p)) < 5_000_000_000n) await fund(p, 20_000_000_000n);
  for (const p of [alice, bob, charlie, dave]) await ensureMapped(p);

  const info = await read("info");
  const curators = (await read("curators")).map((a) => a.toLowerCase());
  console.log(`  fund "${info.name}": ${info.curatorCount} curators, ${info.threshold} to sign, approved ${info.approvedTotal}`);
  if (curators.join() !== [alice, bob, charlie].map((p) => p.h160.toLowerCase()).join()) throw new Error(`unexpected curators ${curators}`);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the fund's CASH address is wrong");

  const expectRevert = async (what, f) => {
    try { await f(); } catch (e) { if (String(e.message).includes(what)) { console.log(`  refused as expected: ${what}`); return; } throw e; }
    throw new Error(`expected ${what}`);
  };

  // 1. top up
  const start = { alice: await assetBalance(CASH_ID, alice), bob: await assetBalance(CASH_ID, bob), dave: await assetBalance(CASH_ID, dave) };
  console.log(`  CASH before: Alice ${start.alice}, Bob ${start.bob}, Dave ${start.dave}`);
  if (start.alice < C(2)) throw new Error(`Alice needs 2 test CASH for the smoke test (has ${start.alice})`);
  await send("approve", [address, C(2)], alice, 0n, cash);
  await send("topUp", [C(2)], alice);
  if ((await read("info")).toppedUp !== C(2)) throw new Error("the top-up wasn't recorded");

  // 2. an unverified asker needs every curator
  const n0 = Number((await read("info")).requestCount);
  await send("ask", [0, C(1), "Smoke test: proofreading the wallet guide", ""], dave);
  let r = await read("getRequest", [BigInt(n0)]);
  console.log(`  Dave asked: needs ${r.needed} signatures, personhood ${r.payeePerson}`);
  if (Number(r.needed) !== 3) throw new Error(`an unverified payee should need all 3, got ${r.needed}`);
  await send("sign", [BigInt(n0)], alice);
  await expectRevert("AlreadyVoted", () => send("sign", [BigInt(n0)], alice));
  await send("sign", [BigInt(n0)], bob);
  await send("sign", [BigInt(n0)], charlie);
  r = await read("getRequest", [BigInt(n0)]);
  if (Number(r.state) !== 1) throw new Error(`expected Paid, got ${r.state}`);

  // 3. curator pay
  await expectRevert("CuratorPayWrongLine", () => send("ask", [0, C(0.5), "Smoke test", ""], bob));
  await send("ask", [4, C(0.5), "Smoke test: curator pay for reviewing requests", ""], bob);
  const id = BigInt(n0 + 1);
  r = await read("getRequest", [id]);
  if (Number(r.needed) !== 2 || !r.payeeIsCurator) throw new Error(`curator pay should need 2 others, got ${r.needed}`);
  await expectRevert("SelfSign", () => send("sign", [id], bob));
  await send("sign", [id], alice);
  await send("sign", [id], charlie);
  r = await read("getRequest", [id]);
  if (Number(r.state) !== 1) throw new Error(`expected Paid, got ${r.state}`);

  const lines = await read("lines");
  if (lines[0].spent !== C(1) || lines[4].spent !== C(0.5)) throw new Error("the lines didn't record the payouts");
  const end = { alice: await assetBalance(CASH_ID, alice), bob: await assetBalance(CASH_ID, bob), dave: await assetBalance(CASH_ID, dave) };
  if (start.alice - end.alice !== C(2)) throw new Error(`Alice paid ${start.alice - end.alice}, expected 2 CASH`);
  if (end.dave - start.dave !== C(1)) throw new Error(`Dave got ${end.dave - start.dave}, expected 1 CASH`);
  if (end.bob - start.bob !== C(0.5)) throw new Error(`Bob got ${end.bob - start.bob}, expected 0.5 CASH`);
  const after = await read("info");
  console.log(`  CASH after: Alice ${end.alice}, Bob ${end.bob}, Dave ${end.dave}; fund holds ${after.balance}, paid out ${after.spentTotal}`);
}

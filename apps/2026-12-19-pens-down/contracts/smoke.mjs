// End-to-end check of PensDown on Paseo, run by the "Deploy contract to Paseo" workflow right after
// deploying: one tiny real quiz with real (testnet) CASH, the pUSD asset 50000413 on Asset Hub.
// Bob hosts a one-round quiz of three questions at 1 unit (0.000001 CASH) a head, winner takes
// all. Alice (the dev account that holds test CASH) approves the entry and joins as a team of
// one, hands in a sheet, Bob says pens down, marks one answer right and finishes. Alice is owed
// the whole pot (1 unit), withdraws it, and the CASH balances are checked at the end.
export default async function smoke({ viem, read, send, deployer, assetAt, assetBalance, ensureMapped, address }) {
  const { keccak256, toHex, stringToHex } = viem;
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const ENTRY = 1n; // 0.000001 CASH a head
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const who of [alice, bob]) await ensureMapped(who);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("PensDown's CASH address is wrong");

  const aliceStart = await assetBalance(CASH_ID, alice);
  if (aliceStart < ENTRY) throw new Error(`Alice needs at least ${ENTRY} unit of test CASH (has ${aliceStart})`);
  const owedBefore = await read("owed", [alice.h160]);
  console.log(`  CASH before: Alice ${aliceStart} (6 decimals), owed ${owedBefore}`);

  const finishBy = BigInt(Math.floor(Date.now() / 1000) + 2 * 3600);
  const name = stringToHex("Smoke test quiz", { size: 32 });
  const hostKey = keccak256(toHex(`smoke host key ${Date.now()}`)); // any 32 bytes stand in for an X25519 key
  await send("create", [name, ENTRY, 1, 3, [10000, 0, 0], hostKey, finishBy], bob);
  const id = await read("quizCount");
  let q = await read("getQuiz", [id]);
  if (q.host.toLowerCase() !== bob.h160.toLowerCase()) throw new Error(`quiz ${id} isn't Bob's (another quiz was created at the same time?)`);
  if (q.rounds !== 1 || q.questions !== 3 || q.entryPerHead !== ENTRY || q.finishBy !== finishBy) throw new Error("the quiz reads back wrong");
  console.log(`  quiz ${id} created by Bob, finish by ${new Date(Number(finishBy) * 1000).toISOString()}`);

  await send("approve", [address, ENTRY], alice, 0n, cash);
  await send("join", [id, stringToHex("Smoke Signals", { size: 32 }), 1], alice);
  if ((await read("teamOf", [id, alice.h160])) !== 1) throw new Error("Alice isn't team 1");
  q = await read("getQuiz", [id]);
  if (q.pot !== ENTRY || q.teamCount !== 1) throw new Error(`expected a pot of ${ENTRY} and 1 team, got ${q.pot} and ${q.teamCount}`);
  console.log(`  Alice joined; contract holds ${await read("balanceOf", [address], alice, cash)} CASH units`);

  let refused = false;
  try { await read("join", [id, stringToHex("Twice", { size: 32 }), 1], alice); } catch (e) { refused = /AlreadyJoined/.test(String(e)); }
  if (!refused) throw new Error("the same account could join twice");
  console.log("  a second team from the same account is refused");

  await send("openRound", [id], bob);
  const sheet = toHex(new Uint8Array(48).fill(0x5e)); // the site seals real answers to hostKey
  await send("handIn", [id, 1, sheet, keccak256(sheet)], alice);
  const [stored] = await read("getSheet", [id, 1, alice.h160]);
  if (stored !== sheet) throw new Error("the sheet reads back wrong");
  if (!(await read("sheetsIn", [id, 1]))[0]) throw new Error("sheetsIn doesn't show Alice's sheet");
  await send("pensDown", [id], bob);
  q = await read("getQuiz", [id]);
  if (q.roundOpen) throw new Error("pens down didn't seal the round");
  refused = false;
  try { await read("handIn", [id, 1, sheet, keccak256(sheet)], alice); } catch (e) { refused = /RoundNotOpen/.test(String(e)); }
  if (!refused) throw new Error("a sheet could be handed in after pens down");
  console.log("  pens down: a late sheet is refused");

  await send("mark", [id, 1, [0b010]], bob);
  const masks = await read("getMasks", [id, 1]);
  const teams = await read("getTeams", [id]);
  if (masks.length !== 1 || masks[0] !== 0b010 || teams[3][0] !== 1) throw new Error(`marking reads back wrong: masks ${masks}, scores ${teams[3]}`);
  await send("finish", [id], bob);
  q = await read("getQuiz", [id]);
  if (Number(q.state) !== 1) throw new Error(`expected Finished, got state ${q.state}`);
  const owed = await read("owed", [alice.h160]);
  if (owed !== owedBefore + ENTRY) throw new Error(`Alice is owed ${owed}, expected ${owedBefore + ENTRY}`);
  console.log(`  marked (1 right) and finished: Alice is owed ${owed}`);

  await send("withdraw", [], alice);
  if ((await read("owed", [alice.h160])) !== 0n) throw new Error("withdraw didn't clear what Alice is owed");
  const aliceEnd = await assetBalance(CASH_ID, alice);
  if (aliceEnd !== aliceStart + owedBefore) throw new Error(`Alice ended with ${aliceEnd}, expected ${aliceStart + owedBefore}`);
  console.log(`  CASH after: Alice ${aliceEnd}: the entry went in and came back as the prize`);
}

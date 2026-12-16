// End-to-end check of SignOff on Paseo, run by the "Deploy contract to Paseo" workflow right after
// deploying: a real job with real (testnet) CASH, the pUSD asset 50000413 on Asset Hub. Bob writes
// it, Alice (the dev account that holds test CASH) approves and locks it from the invite, Bob
// delivers and is paid the kickoff, Alice signs off, and Bob collects the rest by publishing the
// key whose fingerprint he gave at delivery. Both CASH balances are checked at the end.
export default async function smoke({ viem, read, send, deployer, assetBalance, assetAt, ensureMapped, address }) {
  const { keccak256, toHex, encodePacked } = viem;
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const AMOUNT = 2_000_000n; // 2 CASH (6 decimals)
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const p of [alice, bob]) await ensureMapped(p);
  const onChain = await read("cash");
  if (onChain.toLowerCase() !== cash.to.toLowerCase()) throw new Error(`contract's CASH is ${onChain}, expected ${cash.to}`);
  const aliceStart = await assetBalance(CASH_ID, alice), bobStart = await assetBalance(CASH_ID, bob);
  if (aliceStart < AMOUNT) throw new Error(`Alice needs at least 2 test CASH for the smoke test (has ${aliceStart})`);
  console.log(`  CASH before: Alice ${aliceStart}, Bob ${bobStart} (6 decimals)`);

  const invite = keccak256(toHex(`smoke invite ${Date.now()}`));
  const secret = keccak256(toHex(`smoke secret ${Date.now()}`));
  const now = Math.floor(Date.now() / 1000);
  const terms = {
    sealedTerms: toHex(new Uint8Array(64).fill(7)), // the site seals real words; any 31+ bytes do here
    items: 2,
    amount: AMOUNT,
    kickoffBps: 5000,
    deliverBy: BigInt(now + 3 * 3600),
    rounds: 1,
    reviewDays: 3,
    turnaroundDays: 2,
    peopleOnly: false,
    inviteHash: keccak256(encodePacked(["bytes32"], [invite])),
  };
  await send("create", [terms], bob);
  const mine = await read("jobsOf", [bob.h160]);
  const id = mine[mine.length - 1];
  let j = await read("getJob", [id]);
  console.log(`  job ${id}: ${j.items} checklist lines, personhood of the freelancer: ${j.freelancerPerson}`);

  await send("approve", [address, AMOUNT], alice, 0n, cash);
  await send("lock", [id, invite, "0x"], alice);
  j = await read("getJob", [id]);
  if (Number(j.phase) !== 1) throw new Error(`expected Locked, got phase ${j.phase}`);
  if (j.client.toLowerCase() !== alice.h160.toLowerCase()) throw new Error("the client wasn't recorded");
  if ((await read("balanceOf", [address], alice, cash)) < AMOUNT) throw new Error("the contract doesn't hold the locked CASH");
  console.log(`  locked by Alice, personhood ${j.clientPerson}; contract holds ${await read("balanceOf", [address], alice, cash)}`);

  const keyHash = keccak256(encodePacked(["bytes32"], [secret]));
  await send("deliver", [id, "smoke-preview-cid", "smoke-files-cid", keyHash], bob);
  j = await read("getJob", [id]);
  if (Number(j.phase) !== 2 || !j.kickoffPaid) throw new Error("delivery didn't start the clock and pay the kickoff");
  console.log(`  delivered; review clock ends at ${new Date(Number(j.reviewEnds) * 1000).toISOString()}`);

  await send("signOff", [id], alice);
  await send("collect", [id, secret], bob);
  j = await read("getJob", [id]);
  if (Number(j.phase) !== 6) throw new Error(`expected Paid, got phase ${j.phase}`);
  if (j.key !== secret) throw new Error("the key wasn't published");
  const st = await read("statsOf", [bob.h160]);
  const trail = await read("trailOf", [id]);
  if (trail.map((t) => Number(t.kind)).join(",") !== "1,2,3,6,7") throw new Error(`unexpected trail ${trail.map((t) => t.kind)}`);
  console.log(`  signed off and collected; Bob has ${st.paidJobs} paid job(s); trail of ${trail.length} steps, last at block ${trail[trail.length - 1].blockNumber}`);
  const aliceEnd = await assetBalance(CASH_ID, alice), bobEnd = await assetBalance(CASH_ID, bob);
  if (aliceStart - aliceEnd !== AMOUNT) throw new Error(`Alice paid ${aliceStart - aliceEnd}, expected ${AMOUNT}`);
  if (bobEnd - bobStart !== AMOUNT) throw new Error(`Bob was paid ${bobEnd - bobStart}, expected ${AMOUNT}`);
  console.log(`  CASH after: Alice ${aliceEnd}, Bob ${bobEnd}: 2 CASH moved from client to freelancer`);
}

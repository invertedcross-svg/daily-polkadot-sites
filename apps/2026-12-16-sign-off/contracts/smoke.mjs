// End-to-end check of SignOff on Paseo, run by the "Deploy contract to Paseo" workflow right after
// deploying: a real job with real (testnet) money. Alice writes it, Bob locks it from the invite,
// Alice delivers and is paid the kickoff, Bob signs off, and Alice collects the rest by publishing
// the key whose fingerprint she gave at delivery.
export default async function smoke({ viem, read, send, deployer, balance, ensureMapped }) {
  const { keccak256, toHex, encodePacked } = viem;
  const RATIO = 100_000_000n; // the contract counts planck x 1e8
  const AMOUNT = 20_000_000_000n; // 2 PAS in planck
  const alice = deployer("Alice"), bob = deployer("Bob");
  for (const p of [alice, bob]) await ensureMapped(p);
  if ((await balance(bob)) < AMOUNT * 2n) throw new Error("Bob needs at least 4 PAS for the smoke test");

  const invite = keccak256(toHex(`smoke invite ${Date.now()}`));
  const secret = keccak256(toHex(`smoke secret ${Date.now()}`));
  const now = Math.floor(Date.now() / 1000);
  const terms = {
    sealedTerms: toHex(new Uint8Array(64).fill(7)), // the site seals real words; any 31+ bytes do here
    items: 2,
    amount: AMOUNT * RATIO,
    kickoffBps: 5000,
    deliverBy: BigInt(now + 3 * 3600),
    rounds: 1,
    reviewDays: 3,
    turnaroundDays: 2,
    peopleOnly: false,
    inviteHash: keccak256(encodePacked(["bytes32"], [invite])),
  };
  await send("create", [terms], alice);
  const mine = await read("jobsOf", [alice.h160]);
  const id = mine[mine.length - 1];
  let j = await read("getJob", [id]);
  console.log(`  job ${id}: ${j.items} checklist lines, personhood of the freelancer: ${j.freelancerPerson}`);

  await send("lock", [id, invite, "0x"], bob, AMOUNT);
  j = await read("getJob", [id]);
  if (Number(j.phase) !== 1) throw new Error(`expected Locked, got phase ${j.phase}`);
  if (j.client.toLowerCase() !== bob.h160.toLowerCase()) throw new Error("the client wasn't recorded");
  console.log(`  locked by Bob, personhood ${j.clientPerson}`);

  const keyHash = keccak256(encodePacked(["bytes32"], [secret]));
  await send("deliver", [id, "smoke-preview-cid", "smoke-files-cid", keyHash], alice);
  j = await read("getJob", [id]);
  if (Number(j.phase) !== 2 || !j.kickoffPaid) throw new Error("delivery didn't start the clock and pay the kickoff");
  console.log(`  delivered; review clock ends at ${new Date(Number(j.reviewEnds) * 1000).toISOString()}`);

  await send("signOff", [id], bob);
  await send("collect", [id, secret], alice);
  j = await read("getJob", [id]);
  if (Number(j.phase) !== 6) throw new Error(`expected Paid, got phase ${j.phase}`);
  if (j.key !== secret) throw new Error("the key wasn't published");
  const st = await read("statsOf", [alice.h160]);
  const trail = await read("trailOf", [id]);
  if (trail.map((t) => Number(t.kind)).join(",") !== "1,2,3,6,7") throw new Error(`unexpected trail ${trail.map((t) => t.kind)}`);
  console.log(`  signed off and collected; Alice has ${st.paidJobs} paid job(s); trail of ${trail.length} steps, last at block ${trail[trail.length - 1].blockNumber}`);
}

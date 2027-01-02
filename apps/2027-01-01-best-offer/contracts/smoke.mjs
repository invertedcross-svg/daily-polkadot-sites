// One tiny real sale on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// A contract that fails this never gets its address saved. Alice sells. Bob offers 12 units (0.000012
// CASH) and Dave 7, each with 20 units put in. Both are opened together, Bob wins, what is over goes
// back. He gives it up for a tenth, Dave is asked and steps in at 7, says when he comes, and then "got
// it". The contract must hold nothing afterwards.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function smoke({ viem, read, send, deployer, balance, assetAt, assetBalance, fund, ensureMapped, address }) {
  const CASH_ID = 50000413, HOLD = 20n, FLOOR = 1n, SOLD = 2, DONE = 4, ASKED = 7; // the last three are the contract's State
  const cash = assetAt(CASH_ID);
  const alice = deployer("Alice"), bob = deployer("Bob"), dave = deployer("Dave");
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const held = () => read("balanceOf", [address], alice, cash);
  const check = (ok, what) => { if (!ok) throw new Error(what); };
  if (!same(await read("cash"), cash.to)) throw new Error("the contract's CASH address is wrong");

  // Everything that can be done before the clock starts. Dave starts with no PAS and no CASH. He gets
  // twice the sum, so that his account is never empty.
  if ((await balance(dave)) < 50_000_000_000n) await fund(dave, 200_000_000_000n);
  for (const who of [alice, bob, dave]) await ensureMapped(who);
  for (const who of [bob, dave]) {
    if ((await assetBalance(CASH_ID, who)) >= 2n * HOLD) continue;
    check((await assetBalance(CASH_ID, alice)) > 2n * HOLD, "Alice holds too little test CASH");
    await send("transfer", [who.h160, 2n * HOLD], alice, 0n, cash);
  }
  for (const who of [bob, dave]) await send("approve", [address, HOLD], who, 0n, cash);
  const start = {};
  for (const who of [alice, bob, dave]) start[who.name] = await assetBalance(CASH_ID, who);
  const got = async (who, change, what) => {
    const now = await assetBalance(CASH_ID, who);
    check(now === start[who.name] + change, `${what}: ${who.name} went from ${start[who.name]} to ${now}, not by ${change}`);
  };
  check((await held()) === 0n, "the contract already holds CASH");

  // It opens in 150 s: about 30 s to list it, and the two offers go out side by side.
  const opensAt = BigInt(Math.floor(Date.now() / 1000) + 150);
  await send("list", ["Smoke test", viem.keccak256(viem.toHex("a poster")), FLOOR, HOLD, opensAt, opensAt + 86400n], alice);
  const id = await read("count");
  const bids = [[bob, 12n], [dave, 7n]].map(([who, amount]) => ({ who, amount, salt: viem.keccak256(viem.toHex(`${who.name} ${opensAt}`)) }));
  const shut = `0x${"5e".repeat(152)}`; // only phones read this
  await Promise.all(bids.map(({ who, amount, salt }) => {
    const types = [{ type: "uint256" }, { type: "address" }, { type: "uint128" }, { type: "bytes32" }];
    const commit = viem.keccak256(viem.encodeAbiParameters(types, [id, who.h160, amount, salt]));
    return send("offer", [id, commit, shut], who);
  }));
  await got(bob, -HOLD, "the sum went in");
  await got(dave, -HOLD, "the sum went in");
  check((await held()) === 2n * HOLD, "the contract does not hold both sums");
  console.log(`  sale ${id}: two shut offers, ${opensAt - BigInt(Math.floor(Date.now() / 1000))} s before it opens`);

  const places = [];
  for (const { who } of bids) places.push(await read("placeOf", [id, who.h160]));
  const papers = [id, places, bids.map((b) => b.amount), bids.map((b) => b.salt)];
  // The chain's own clock decides, so ask until it stops saying "too early".
  let early = 0;
  for (;;) {
    try { await read("open", papers); break; } catch (e) { if (!/TooEarly/.test(String(e))) throw e; }
    early++;
    check(Date.now() / 1000 < Number(opensAt) + 300, "it is five minutes late and still won't open");
    await sleep(6_000);
  }
  console.log(early ? "  refused while it was too early" : "  (the offers took so long that it was never too early)");

  await send("open", papers, dave); // anyone may
  let l = await read("lot", [id]);
  check(l.state === SOLD, `expected Sold (${SOLD}), got state ${l.state}`);
  check(same(l.buyer, bob.h160), "the best offer did not win");
  check(l.price === 12n, `the price is ${l.price}, not 12`);
  const all = await read("offersFor", [id]);
  check(all.length === 2 && all.every((o) => o.amount === (same(o.who, bob.h160) ? 12n : 7n)), "the open offers read back wrong");
  await got(bob, -12n, "the price stays in");
  await got(dave, 0n, "the whole sum is back");
  await got(alice, 0n, "nothing before pickup");
  check((await held()) === 12n, "the contract does not hold the price");
  console.log("  both opened: Bob's for 12, and the rest went back in the same call");

  await send("drop", [id], bob);
  await got(bob, -2n, "a tenth of the sum is gone");
  await got(alice, 2n, "the tenth is the seller's");
  check((await held()) === 0n, "the contract still holds CASH");
  await send("askNext", [id], alice);
  l = await read("lot", [id]);
  check(l.state === ASKED && same(l.buyer, dave.h160) && l.price === 7n, `the next best was not asked: state ${l.state}, price ${l.price}`);
  await send("approve", [address, 7n], dave, 0n, cash);
  await send("stepIn", [id], dave);
  l = await read("lot", [id]);
  check(l.state === SOLD && l.collectBy > opensAt, `expected Sold (${SOLD}), got state ${l.state}`);
  await send("coming", [id, l.collectBy - 3600n], dave);
  check((await read("lot", [id])).comesAt === l.collectBy - 3600n, "the time was not kept");
  console.log("  Bob gave it up for 2, and Dave stepped in at 7");

  await send("gotIt", [id], dave);
  l = await read("lot", [id]);
  check(l.state === DONE && l.paid === 7n, `expected Done (${DONE}), got state ${l.state}`);
  await got(alice, 9n, "the seller was paid");
  await got(bob, -2n, "nothing more from Bob");
  await got(dave, -7n, "the buyer paid the price");
  check((await held()) === 0n, "the contract still holds CASH");
  console.log("  collected: Alice has 9 and the contract holds nothing");
}

// End-to-end check of FairShake on Paseo, run by the "Deploy contract to Paseo" workflow right
// after deploying: a real game with a real fee, more entries than places, the sealed draw on a
// future block hash, a waiting-list drop-out refund and a withdrawal.
export default async function smoke({ read, send, deployer, balance, fund, ensureMapped }) {
  const FEE = 100_000_000n; // 0.01 PAS in planck
  const RATIO = 100_000_000n; // the contract counts planck x 1e8
  const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
  const alice = deployer("Alice"), bob = deployer("Bob"), charlie = deployer("Charlie");
  const players = [alice, bob, charlie];
  // Charlie isn't funded on Paseo Next: three players for two places needs a third account.
  if ((await balance(charlie)) < 20_000_000_000n) await fund(charlie, 30_000_000_000n); // 3 PAS of testnet money
  for (const p of players) await ensureMapped(p);
  const capacity = players.length - 1;

  await send("createGame", ["Smoke test kickabout", "CI", capacity, 1, FEE * RATIO, false], alice);
  const games = await read("gamesOf", [alice.h160]);
  const gid = games[games.length - 1];
  // Each send waits for finalization (about 30 s), so three entries need a few minutes of window:
  // a dry run on finalized state can pass while the real call lands after the deadline.
  const now = Math.floor(Date.now() / 1000);
  await send("openSession", [gid, BigInt(now + 240), BigInt(now + 240), BigInt(now + 900)], alice);
  const sids = await read("sessionsOf", [gid]);
  const sid = sids[sids.length - 1];
  console.log(`  game ${gid}, week ${sid}, ${players.length} players for ${capacity} places`);

  for (const [i, p] of players.entries()) await send("enter", [sid, `P${i}`, 3], p, FEE);
  const entries = await read("getEntries", [sid]);
  if (entries.length !== players.length) throw new Error(`expected ${players.length} entries, got ${entries.length}`);
  if (entries.some((e) => e.paid !== FEE * RATIO)) throw new Error("an entry didn't hold the fee");

  // close once the chain's clock passes the deadline
  for (let t = 0; ; t++) {
    try { await send("close", [sid], alice); break; } catch (e) {
      if (t > 24 || !/TooEarly/.test(String(e))) throw e;
      await sleep(10);
    }
  }
  let s = await read("getSession", [sid]);
  if (Number(s.phase) !== 2) throw new Error(`expected Sealed, got phase ${s.phase}`);
  console.log(`  sealed to block ${s.drawBlock}`);
  for (let t = 0; ; t++) {
    try { await send("draw", [sid], bob); break; } catch (e) {
      if (t > 8 || !/TooEarly/.test(String(e))) throw e;
      await sleep(8);
    }
  }
  s = await read("getSession", [sid]);
  if (Number(s.phase) !== 3) throw new Error(`expected Drawn, got phase ${s.phase}`);
  if (!s.fromBlockhash) throw new Error("the draw fell back instead of using the sealed block hash");
  const after = await read("getEntries", [sid]);
  const inn = after.filter((e) => Number(e.status) === 2), waiting = after.filter((e) => Number(e.status) === 3);
  if (inn.length !== capacity || waiting.length !== 1) throw new Error(`expected ${capacity} in and 1 waiting`);
  console.log(`  drawn from the block hash: in ${inn.map((e) => e.nick).join(", ")}; waiting ${waiting[0].nick}`);

  const w = players.find((p) => p.h160.toLowerCase() === waiting[0].account.toLowerCase());
  await send("leave", [sid], w);
  const credit = await read("credit", [w.h160]);
  if (credit !== FEE * RATIO) throw new Error(`expected a refund of the fee, got ${credit}`);
  await send("withdraw", [], w);
  if ((await read("credit", [w.h160])) !== 0n) throw new Error("withdraw left credit behind");
  await send("cancel", [sid], alice);
  console.log("  dropped out, refunded, withdrew, and the week was called off");
}

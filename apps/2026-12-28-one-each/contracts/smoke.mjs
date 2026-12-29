// One small giveaway on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// Alice gives one thing away, Bob and Charlie want it, a real block decides, and the winner collects.
// It is open to any account: a proof that someone is a person can only be made in the Polkadot app.
export default async function smoke({ read, send, deployer, ensureMapped, fund }) {
  const alice = deployer("Alice"), bob = deployer("Bob"), dave = deployer("Dave");
  for (const who of [alice, bob]) await ensureMapped(who);
  await fund(dave, 20_000_000_000n);
  await ensureMapped(dave);
  const none = { expectedStatus: 0, proof: "0x", expectedAlias: `0x${"0".repeat(64)}`, ringIndex: 0, context: `0x${"0".repeat(64)}`, revision: 0, message: "0x" };
  const zero = `0x${"0".repeat(64)}`;
  const closesAt = BigInt(Math.floor(Date.now() / 1000) + 150);
  await send("give", [{ from: "a test", what: "test loaf", place: "nowhere, this is a test", count: 1, who: 0, closesAt, every: 0, shape: 0, color: 0 }], alice);
  await send("join", [1n, 1n, zero, none], bob);
  await send("join", [1n, 1n, zero, none], dave);
  let twice = false;
  try { await read("join", [1n, 1n, zero, none], bob); } catch (e) { twice = /AlreadyIn/.test(String(e)); }
  if (!twice) throw new Error("Bob could join twice");
  // The chain's own clock runs behind this one, so ask it whether the time has come.
  const until = async (fn) => { for (let i = 0; i < 60; i++) { try { await read(fn, [1n, 1n], bob); return; } catch (e) { if (!/TooEarly/.test(String(e))) throw e; } await new Promise((r) => setTimeout(r, 5000)); } throw new Error(`${fn} never opened`); };
  await until("seal");
  await send("seal", [1n, 1n], bob);
  await until("draw");
  await send("draw", [1n, 1n], bob);
  const [b, d] = [await read("mineIn", [1n, 1n, bob.h160]), await read("mineIn", [1n, 1n, dave.h160])];
  if (b.got === d.got) throw new Error("the draw did not pick exactly one");
  await send("collect", [1n, 1n], b.got ? bob : dave);
  const r = await read("roundOf", [1n, 1n]);
  if (Number(r.collected) !== 1) throw new Error("collecting did not count");
  console.log(`  one winner out of two (${b.got ? "Bob" : "Dave"}), and it was collected`);
}

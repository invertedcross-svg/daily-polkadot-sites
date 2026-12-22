// One tiny real round on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// Bob writes two lines, sees the block's time on them, and a repeat is refused.
export default async function smoke({ read, send, deployer, ensureMapped, viem }) {
  const bob = deployer("Bob"), charlie = deployer("Charlie");
  await ensureMapped(bob);
  const body = (n) => `0x${n.toString(16).padStart(2, "0").repeat(192)}`;
  const start = Number(await read("count", [bob.h160]));
  let prev = await read("head", [bob.h160]);
  const others = await read("count", [charlie.h160]);

  for (const n of [start, start + 1]) await send("write", [BigInt(n), body(n % 250)], bob);
  const lines = await read("linesOf", [bob.h160, BigInt(start), 10n]);
  if (lines.length !== 2) throw new Error(`expected 2 new lines, read ${lines.length}`);
  lines.forEach((line, i) => {
    const print = viem.keccak256(viem.encodePacked(["bytes32", "address", "uint256", "uint64", "bytes"], [prev, bob.h160, BigInt(start + i), line.at, body((start + i) % 250)]));
    if (print !== line.print) throw new Error(`line ${start + i} has the wrong print`);
    if (Math.abs(Number(line.at) - Date.now() / 1000) > 900) throw new Error(`line ${start + i} has the wrong time: ${line.at}`);
    prev = print;
  });

  for (const [index, size, name] of [[start, 192, "NotNext"], [start + 2, 191, "WrongSize"]]) {
    let refused = false;
    try { await read("write", [BigInt(index), `0x${"00".repeat(size)}`], bob); } catch (e) { refused = new RegExp(name).test(String(e)); }
    if (!refused) throw new Error(`the contract did not refuse with ${name}`);
  }
  if ((await read("count", [charlie.h160])) !== others) throw new Error("someone else's log changed");
  console.log("  two lines written, linked and timed; a repeat and a short line refused");
}

// End-to-end check of RoomDraw on Paseo with two public dev accounts, run by the
// "Deploy contract to Paseo" workflow right after a deploy (see tools/contracts/smoke.mjs).
// Alice starts a two-room draw, Bob joins with a signature from the invite key, both seal,
// both reveal and both sign the same result, so the draw ends Signed.
export default async function smoke({ viem, viemAccounts, read, send, deployer, balance, ensureMapped }) {
  const alice = deployer("Alice");
  const bob = deployer("Bob");
  console.log(`Bob has ${await balance(bob)} planck`);
  await ensureMapped(bob);
  const gateKey = viem.keccak256(viem.toHex(`room-draw smoke ${Date.now()}`));
  const gate = viemAccounts.privateKeyToAccount(gateKey);
  const sealBy = BigInt(Math.floor(Date.now() / 1000) + 2 * 86400);

  await send("create", [gate.address, 2, sealBy, 86400, "0x01", "0x"], alice);
  const id = (await read("nextId")) - 1n;
  console.log(`  draw ${id}`);

  const inner = await read("inviteHash", [id, bob.h160]);
  const sig = viem.parseSignature(await gate.signMessage({ message: { raw: inner } }));
  const v = Number(sig.v ?? BigInt(sig.yParity + 27));
  if (!(await read("checkInvite", [id, bob.h160, v, sig.r, sig.s]))) throw new Error("the invite signature was refused");
  if (await read("checkInvite", [id, alice.h160, v, sig.r, sig.s])) throw new Error("a copied invite was accepted");
  console.log("  invite gate: ecrecover works");
  await send("join", [id, "0x", v, sig.r, sig.s], bob);

  const bids = { alice: "0xa11ce0" + Date.now().toString(16).padStart(12, "0"), bob: "0xb0b000" + Date.now().toString(16).padStart(12, "0") };
  await send("seal", [id, viem.keccak256(bids.alice)], alice);
  await send("seal", [id, viem.keccak256(bids.bob)], bob);
  if ((await read("phaseOf", [id])) !== 2) throw new Error("expected Revealing after both seals");
  await send("reveal", [id, bids.alice], alice);
  await send("reveal", [id, bids.bob], bob);
  const result = viem.keccak256(viem.toHex("room-draw smoke result"));
  await send("agree", [id, result], alice);
  await send("agree", [id, result], bob);
  const phase = await read("phaseOf", [id]);
  if (phase !== 4) throw new Error(`expected Signed (4), got ${phase}`);
  const members = await read("getMembers", [id]);
  if (members.length !== 2 || members[1].bid.toLowerCase() !== bids.bob) throw new Error("members or bids read back wrong");
  console.log(`  draw ${id} is Signed by both`);
}

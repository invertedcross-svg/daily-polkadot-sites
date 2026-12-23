// One tiny real round on Paseo, run by the "Deploy contract to Paseo" workflow right after deploying.
// Alice puts a 1 cent test puzzle up with a share for Charlie, and takes it off the shelf at the
// end. Bob pays for it, gets the key, and signs with the key a finished grid would give.
import { privateKeyToAccount } from "viem/accounts";
import { parseSignature } from "viem";

export default async function smoke({ read, send, deployer, assetAt, assetBalance, ensureMapped, address, viem }) {
  const CASH_ID = 50000413;
  const cash = assetAt(CASH_ID);
  const alice = deployer("Alice"), bob = deployer("Bob"), charlie = deployer("Charlie");
  for (const who of [alice, bob]) await ensureMapped(who);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the contract's CASH address is wrong");

  const PRICE = 10_000n, SHARE = 1_000n;
  if ((await assetBalance(CASH_ID, bob)) < PRICE) throw new Error("Bob holds less than 1 cent of test CASH");
  const grid = privateKeyToAccount(viem.keccak256(viem.toHex("fifty-across smoke test grid")));
  const key = viem.keccak256(viem.toHex("a test key"));
  const id = (await read("puzzleCount")) + 1n;
  await send("publish", [{ title: "Test, not for sale", by: "Paseo smoke test", file: viem.keccak256(viem.toHex("a test file")), lockKey: key, grid: grid.address, price: PRICE, helper: charlie.h160, share: SHARE }], alice);
  if ((await read("puzzle", [id])).price !== PRICE) throw new Error("the puzzle reads back wrong");

  let refused = false;
  try { await read("keyOf", [id, bob.h160]); } catch (e) { refused = /NotOpened/.test(String(e)); }
  if (!refused) throw new Error("the key was given before anyone paid");

  const [a, c] = [await assetBalance(CASH_ID, alice), await assetBalance(CASH_ID, charlie)];
  await send("approve", [address, PRICE], bob, 0n, cash);
  await send("buy", [id], bob);
  if ((await assetBalance(CASH_ID, alice)) !== a + PRICE - SHARE) throw new Error("the maker did not get the price less the share");
  if ((await assetBalance(CASH_ID, charlie)) !== c + SHARE) throw new Error("the helper did not get the share");
  if ((await read("keyOf", [id, bob.h160])) !== key) throw new Error("the buyer did not get the key");

  const { v, r, s } = parseSignature(await grid.sign({ hash: await read("toSign", [id, bob.h160]) }));
  await send("sign", [id, "Bob", 0, Number(v), r, s], bob);
  const list = await read("finishers", [id, 0n, 10n]);
  if (list.length !== 1 || list[0].name !== "Bob") throw new Error("the finisher's name is not on the list");
  await send("shelve", [id, true], alice);
  console.log("  put up, refused to a stranger, paid and split, opened, signed by the grid, taken off the shelf");
}

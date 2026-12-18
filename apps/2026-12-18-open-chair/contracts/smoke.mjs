// Post-deploy check of OpenChair on Paseo, run by the "Deploy contract to Paseo" workflow right after
// deploying. It only reads: the chair count, the waitlist window, the address mapping that
// openChair relies on (a plain AccountId32 hashes to its last 20 bytes, an Ethereum-derived one
// ending in twelve 0xEE bytes is its first 20), and the personhood status the precompile gives
// the deployer (255 when the precompile doesn't answer).
export default async function smoke({ viem, read, deployer, assetAt }) {
  const { keccak256, getAddress } = viem;
  const alice = deployer();
  const cash = assetAt(50000413);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("the chair's CASH address is wrong");

  const chairs = await read("chairCount");
  const window = await read("WINDOW");
  console.log(`  chairs: ${chairs}, waitlist window: ${window} s`);
  if (window !== 900n) throw new Error(`expected a 15-minute window, got ${window}`);

  const account = keccak256(new TextEncoder().encode("open chair smoke account"));
  const hashed = await read("addressOf", [account]);
  const expected = getAddress(`0x${keccak256(account).slice(-40)}`);
  console.log(`  addressOf(${account}) = ${hashed}`);
  if (getAddress(hashed) !== expected) throw new Error(`addressOf hashed to ${hashed}, expected ${expected}`);
  const ethDerived = `${alice.h160.toLowerCase()}${"ee".repeat(12)}`;
  const own = await read("addressOf", [ethDerived]);
  if (getAddress(own) !== getAddress(alice.h160)) throw new Error(`addressOf(${ethDerived}) = ${own}, expected ${alice.h160}`);
  console.log(`  addressOf(${alice.name}'s 0xEE account) = ${own}`);

  const [status, alias] = await read("personOf", [alice.h160]);
  console.log(`  personOf(${alice.name} ${alice.h160}) = status ${status}, alias ${alias}`);
}

// Post-deploy check of Reserved on Paseo, run by the "Deploy contract to Paseo" workflow right
// after deploying (and after the workflow's own send has opened the Test Kitchen, restaurant 0).
// It reads the Test Kitchen back, then books a table there as Alice tomorrow, leaves a note,
// reads tomorrow's plan, cancels (before the cut-off, so nothing is kept), and checks the table
// is free again. It also prints what the personhood precompile says about Alice (255 when it
// doesn't answer).
export default async function smoke({ read, send, deployer, assetAt }) {
  const alice = deployer();
  const cash = assetAt(50000413);
  if ((await read("cash")).toLowerCase() !== cash.to.toLowerCase()) throw new Error("Reserved's CASH address is wrong");

  const count = await read("restaurantCount");
  if (count < 1n) throw new Error("no restaurant was opened");
  const kitchen = await read("restaurant", [0n]);
  console.log(`  restaurants: ${count}; restaurant 0 is "${kitchen.name}" with ${kitchen.tables.length} tables, owner ${kitchen.owner}`);

  const step = 1800;
  const start = BigInt(Math.ceil((Math.floor(Date.now() / 1000) + 86400) / step) * step);
  const before = await read("bookingsBetween", [0n, start, 3600n]);
  const table = [...Array(kitchen.tables.length).keys()].find((t) => kitchen.tables[t] >= 2 && !before[1].some((b) => Number(b.table) === t));
  if (table === undefined) throw new Error("no free table tomorrow for the smoke booking");
  await send("book", [0n, start, 2, table, `0x${"00".repeat(32)}`, "0x"], alice);
  const tail = await read("guestBookingsTail", [alice.h160, 1n]);
  const id = tail[0][0];
  const booking = tail[1][0];
  console.log(`  booked #${id}: party ${booking.party} at table ${Number(booking.table) + 1}, ${new Date(Number(start) * 1000).toISOString()}`);
  if (Number(booking.table) !== table || booking.party !== 2) throw new Error("the booking reads back wrong");

  let taken = false;
  try { await read("book", [0n, start, 2, table, `0x${"00".repeat(32)}`, "0x"], alice); } catch (e) { taken = /TableTaken|TooMany/.test(String(e)); }
  if (!taken) throw new Error("a second party could take the same table at the same time");
  console.log("  a second booking at the same table and time is refused");

  // Alice owns Test Kitchen and booked it as a guest: she changes the party and writes as the guest.
  await send("change", [BigInt(id), start, 1, table], alice);
  if ((await read("booking", [BigInt(id)])).party !== 1) throw new Error("the owner couldn't change their own booking's party as its guest");
  console.log("  the owner, booking as a guest, changed the party to 1");
  await send("note", [BigInt(id), false, "0x01"], alice);
  if ((await read("notes", [BigInt(id)]))[0].fromRestaurant) throw new Error("the guest's message was filed as the restaurant's");
  if ((await read("noteCount", [BigInt(id)])) !== 1n) throw new Error("the note wasn't kept");
  await send("cancel", [BigInt(id)], alice);
  const after = await read("booking", [BigInt(id)]);
  if (Number(after.state) !== 2) throw new Error(`expected Cancelled, got state ${after.state}`);
  const plan = await read("bookingsBetween", [0n, start, 3600n]);
  if (plan[1].some((b) => Number(b.table) === table)) throw new Error("the cancelled booking still holds the table");
  console.log("  cancelled; the table is free again");

  const [status, alias] = await read("personOf", [alice.h160]);
  console.log(`  personOf(${alice.name} ${alice.h160}) = status ${status}, alias ${alias}`);
}

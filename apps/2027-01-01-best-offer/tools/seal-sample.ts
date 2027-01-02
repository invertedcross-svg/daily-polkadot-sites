// Seals the sample's offers once, so the page doesn't spend a second doing it on every
// visit. Run it after changing an amount: node --experimental-transform-types tools/seal-sample.ts
import { writeFileSync } from "node:fs";
import { hexToBytes, keccak256, stringToHex } from "viem";
import { PretendClock } from "../src/chain/clock.ts";
writeFileSync("src/demo/sealed.gen.json", "[]");
const { ARMCHAIR_OFFERS, GUITAR_OFFERS, YOURS, saltOf } = await import("../src/demo/sample.ts");
const { shut } = await import("../src/domain/seal.ts");
const round = new PretendClock().round();
const all = [...GUITAR_OFFERS.map((o) => ({ amount: BigInt(o.dollars) * 1_000_000n, salt: saltOf(o.who), name: o.name })), YOURS, ...ARMCHAIR_OFFERS()];
writeFileSync("src/demo/sealed.gen.json", `${JSON.stringify(all.map((i) => shut(i, round, hexToBytes(keccak256(stringToHex(`r ${i.salt}`))), PretendClock.keyOf())), null, 1)}\n`);

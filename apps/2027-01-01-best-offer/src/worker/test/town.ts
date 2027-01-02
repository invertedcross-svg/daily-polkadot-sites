// A street of phones on one pretend contract and one pretend clock, for the chat's tests and for its
// transcript. Each phone has the real bot, the real script and a World of its own.

import { listCall, offerCall, rules, type World as State } from "../../chain/bestoffer.ts";
import { PretendClock } from "../../chain/clock.ts";
import { FakeContract } from "../../chain/fake.ts";
import { localStore } from "../../chain/host.ts";
import type { Hex } from "../../chain/ports.ts";
import { GUITAR, GUITAR_OFFERS, PEOPLE, SampleFiles, saltOf, type Name } from "../../demo/sample.ts";
import { UNIT } from "../../domain/cash.ts";
import { commitOf, shut } from "../../domain/seal.ts";
import { World } from "../../state/world.ts";
import { keccak256, stringToHex } from "viem";
import { Bot, type Deps } from "../bot.ts";
import { Log } from "../log.ts";
import { HOME, makeScript } from "../script.ts";
import type { Option } from "../text.ts";
import { listen } from "../things.ts";

export interface Said { text: string; options: Option[] }
export type Town = FakeContract<State>;
export const DAY = 86400;
export const emptyTown = (now: number): Town => { const c = new FakeContract<State>(rules, now); for (const who of Object.values(PEOPLE)) c.fund(who, 2000n * UNIT); return c; };

/** What each maker's phone kept of an offer that offers() made. */
const copies = new WeakMap<Town, Map<string, { amount: string; salt: Hex; name: string }>>();

export async function phone(c: Town, who: Name, over: { clock?: PretendClock; store?: ReturnType<typeof localStore>; hear?(s: Said): void; deps?: Partial<Deps> } = {}) {
  const store = over.store ?? localStore(null), clock = over.clock ?? new PretendClock();
  const named = who[0]!.toUpperCase() + who.slice(1);
  for (const [k, v] of copies.get(c) ?? []) if (k.startsWith(PEOPLE[who])) await store.set(`offer:${k.split(" ")[1]}`, v);
  const offered = copies.has(c) ? undefined : GUITAR_OFFERS.find((o) => o.who === who);
  if (offered && !over.store) await store.set(`offer:${GUITAR}`, { amount: (BigInt(offered.dollars) * UNIT).toString(), salt: saltOf(who), name: offered.name });
  const me = async () => c.as(PEOPLE[who]);
  let n = Number(BigInt(PEOPLE[who]) % 200n);
  const fresh = () => { const ear = listen(clock); return { ear, world: new World({ sample: true, reader: me, signer: me, kv: store, files: new SampleFiles(), clock: ear, username: async () => named, random: (k) => new Uint8Array(k).fill(++n) }) }; };
  let now = fresh();
  const said: Said[] = [], notes: string[] = [], pages: string[] = [], log = new Log();
  const make = () => new Bot({
    script: makeScript(now.world, now.ear, store), store, log, memoryKey: "chat", contract: me, canSign: () => true, registerRoom: async () => who,
    openPage: async (url) => { pages.push(url ?? ""); },
    post: async (_room, text, options) => { const s = { text, options: [...options] }; said.push(s); over.hear?.(s); },
    notify: async (text) => { notes.push(text); }, ...over.deps,
  });
  let bot = make();
  const start = async () => { await bot.start({ source: HOME.source, id: who }); await bot.tick(); };
  await start();
  return {
    said, notes, pages, store, clock, log,
    world: () => now.world,
    look: () => bot.tick(),
    say: (text: string) => bot.onText(who, text),
    /** Presses a button by its words, as the person sees it. */
    press: async (title: string) => {
      const o = said.at(-1)!.options.find((x) => x.title === title);
      if (!o) throw new Error(`no button "${title}" under "${said.at(-1)!.text}": ${said.at(-1)!.options.map((x) => x.title).join(", ")}`);
      await bot.onPress(who, o.id);
    },
    /** The app stopped the worker and starts it again: only what was stored is left. */
    restart: async () => { now = fresh(); bot = make(); await start(); },
    last: () => said.at(-1)!.text,
    titles: () => said.at(-1)!.options.map((o) => o.title),
    purse: async () => Number((await c.as(PEOPLE[who]).cash())! / UNIT),
  };
}
export type Phone = Awaited<ReturnType<typeof phone>>;

/** Someone puts a thing up, as the page would. The posters of the sample's own things are known by name. */
export function putUp(c: Town, who: Name, t: { name: string; floor: number; hold: number; opensAt: number; collectBy: number }): void {
  c.as(PEOPLE[who]).run(listCall({ name: t.name, poster: keccak256(stringToHex(`poster ${t.name}`)), floor: BigInt(t.floor) * UNIT, hold: BigInt(t.hold) * UNIT, opensAt: t.opensAt, collectBy: t.collectBy }));
}
/** An offer made on someone else's page. `spoiled`: what is inside doesn't fit its fingerprint. */
export function offers(c: Town, who: string, id: number, hold: number, dollars: number, name = "", spoiled = false): void {
  const clock = new PretendClock(), amount = BigInt(dollars) * UNIT, salt = keccak256(stringToHex(`${who} ${id}`)).slice(0, 50) as Hex;
  const sealed = shut({ amount: spoiled ? amount + 1n : amount, salt, name }, clock.round(), new Uint8Array(48).fill(7), clock.key);
  copies.set(c, (copies.get(c) ?? new Map<string, never>()).set(`${who} ${id}`, { amount: amount.toString(), salt, name } as never));
  c.as(who).run(offerCall(id, commitOf(id, who, { amount, salt }), sealed, BigInt(hold) * UNIT, true));
}

// Everything the page knows and does: the shelf, the puzzle in hand, opening the rest, signing, and
// putting puzzles up. No DOM. It runs the same on Paseo and on the sample's fakes.

import { ADDRESS } from "../chain/contract.ts";
import { ChainError, toChainError, type Failure, type Sent } from "../chain/errors.ts";
import { buyCall, openedAt, publishCall, readFinishers, readListing, readNewest, readShelf, readSigned, shelveCall, signCall, type Finisher, type Listing } from "../chain/fifty.ts";
import type { Contract, Files, Hex, KV } from "../chain/ports.ts";
import { gridKey, readFront, seal, signWith, toSign } from "../domain/lock.ts";
import type { Marks } from "../domain/play.ts";
import type { Puzzle } from "../domain/puzzle.ts";
import { boardFor, findBook, FOLLOWING, readFollowing, keepOwn, keptText, looking, readMarks, readSeen, saveMarks, saveSeen, type Book } from "./library.ts";
import { createStore, type Store } from "./store.ts";
import { createTx, type Tx } from "./tx.ts";

export interface Ports {
  sample: boolean;
  /** Reads without prompting. */
  reader(): Promise<Contract>;
  /** The same contract with the person's account. May prompt. */
  signer(): Promise<Contract>;
  files: Files;
  kv: KV;
  /** The person's name in the app, or null. May prompt. */
  username(): Promise<string | null>;
  /** Asks the app if it may notify. May prompt. */
  allowNews(): Promise<boolean>;
}

export interface ShopState {
  net: "looking" | "ready" | "offline";
  /** Newest first, with every puzzle this account opened or made. */
  list: Listing[];
  me: string | null;
  cash: bigint | null;
  opened: number[];
  made: number[];
  /** Puzzles this account has signed. */
  signed: number[];
  books: Record<number, Book>;
  marks: Record<number, Marks>;
  /** When this account opened a puzzle. */
  since: Record<number, number>;
  finishers: Record<number, Finisher[]>;
  /** Numbers that no puzzle has. */
  missing: number[];
  /** Makers whose next puzzle this person asked to hear about. */
  following: string[];
}
/** Putting a puzzle up takes two sends: its file, then its listing. */
export type PutUp = { at: "idle" } | { at: "file" | "listing" } | { at: "done"; id: number } | { at: "failed"; during: "file" | "listing"; failure: Failure; sent: Sent };
export interface NewPuzzle { puzzle: Puzzle; cut: number; price: bigint; helper: { who: Hex; name: string; share: bigint } | null }

export interface Shop {
  sample: boolean;
  state: Store<ShopState>;
  tx: Tx;
  putting: Store<PutUp>;
  now(): number;
  /** Reads the shelf again. */
  look(): Promise<void>;
  listing(id: number): Listing | null;
  /** Brings a puzzle and its grid here, from the phone or the network. */
  bring(id: number, again?: boolean): Promise<void>;
  write(id: number, marks: Marks): void;
  /** Follows what the chat writes into this grid. Returns the stop. */
  follow(id: number): () => void;
  checkBuy(id: number): Promise<void>;
  sign(id: number, name: string): Promise<void>;
  checkShelve(id: number, shelved: boolean): Promise<void>;
  putUp(n: NewPuzzle): Promise<void>;
  putBack(id: number): Promise<"back" | Failure>;
  /** Asks to hear when this maker puts up another. False when the app may not notify: the chat still says it. */
  followMaker(maker: string): Promise<boolean>;
  /** Whether the puzzle's file can be fetched now. */
  fileThere(id: number): Promise<boolean | null>;
  names(id: number): Promise<void>;
  username(): Promise<string | null>;
}

const without = (xs: readonly number[], x: number) => xs.filter((y) => y !== x);
const withOne = (xs: readonly number[], x: number) => [...without(xs, x), x];

export function createShop(p: Ports): Shop {
  const state = createStore<ShopState>({ net: "looking", list: [], me: null, cash: null, opened: [], made: [], signed: [], books: {}, marks: {}, since: {}, finishers: {}, missing: [], following: [] });
  void readFollowing(p.kv).then((following) => state.set({ following }));
  const putting = createStore<PutUp>({ at: "idle" });
  let clock: Contract | null = null;
  void p.reader().then((c) => { clock = c; }, () => undefined);
  const get = () => state.get();
  const listing = (id: number) => get().list.find((l) => l.id === id) ?? null;
  const entitled = (l: Listing) => { const s = get(); return s.opened.includes(l.id) || (s.me !== null && (l.maker === s.me || l.helper === s.me)); };
  const merge = (l: Listing) => state.set((s) => ({ ...s, list: [...s.list.filter((x) => x.id !== l.id), l].sort((a, b) => b.id - a.id), missing: without(s.missing, l.id) }));

  const tx = createTx(p.signer, (_landed, call) => {
    const id = Number(call.args[0]), me = get().me;
    if (call.fn === "buy") {
      state.set((s) => ({ ...s, opened: withOne(s.opened, id), since: { ...s.since, [id]: clock?.now() ?? 0 }, cash: s.cash === null ? null : s.cash - (call.takes ?? 0n) }));
      void bring(id, true);
    }
    if (call.fn === "sign") { state.set((s) => ({ ...s, signed: withOne(s.signed, id) })); void names(id); }
    if (me && typeof call.args[0] === "bigint") void p.reader().then((c) => readListing(c, id)).then(merge, () => undefined);
  });

  async function look(): Promise<void> {
    if (get().list.length === 0) { const seen = await readSeen(p.kv); if (seen.length && get().list.length === 0) state.set({ list: seen }); }
    try {
      const c = await p.reader(), me = c.me() ?? get().me;
      const [newest, cash, shelf] = await Promise.all([readNewest(c), c.cash().catch(() => null), me ? readShelf(c, me) : { opened: [], made: [] }]);
      const have = new Set(newest.map((l) => l.id));
      const older = await Promise.all([...new Set([...shelf.opened, ...shelf.made])].filter((id) => !have.has(id)).map((id) => readListing(c, id)));
      const signed = me ? (await Promise.all(shelf.opened.map(async (id) => ((await readSigned(c, id, me)) ? [id] : [])))).flat() : [];
      const since = me ? Object.fromEntries(await Promise.all(shelf.opened.map(async (id) => [id, await openedAt(c, id, me)] as const))) : {};
      const list = [...newest, ...older].sort((a, b) => b.id - a.id);
      state.set((s) => ({ ...s, net: "ready", list, me, cash, opened: shelf.opened, made: shelf.made, signed, since }));
      void saveSeen(p.kv, list);
      // A puzzle opened elsewhere, or before the account was known, gets its rest now.
      for (const [id, b] of Object.entries(get().books)) { const l = listing(Number(id)); if (l && b.file === "here" && !b.whole && entitled(l)) void bring(l.id, true); }
    } catch { state.set((s) => ({ ...s, net: "offline" })); }
  }

  async function bring(id: number, again = false): Promise<void> {
    let l = listing(id);
    if (!l) {
      try { l = await readListing(await p.reader(), id); merge(l); } catch (e) {
        const f = toChainError(e).failure;
        if (f.code === "reverted" && f.name === "NoSuchPuzzle") state.set((s) => ({ ...s, missing: withOne(s.missing, id) }));
        else state.set((s) => ({ ...s, net: "offline" }));
        return;
      }
    }
    const before = get().books[id];
    if (before?.file === "here" && !again) return;
    if (!before) state.set((s) => ({ ...s, books: { ...s.books, [id]: looking() } }));
    const book = await findBook(l, entitled(l), { kv: p.kv, files: p.files, contract: p.reader });
    // Never lose what is already on the screen to a failed second look.
    if (before?.file === "here" && book.file !== "here") return;
    const board = boardFor(book), marks = board ? await readMarks(p.kv, l, board) : null;
    state.set((s) => ({ ...s, books: { ...s.books, [id]: book }, marks: marks ? { ...s.marks, [id]: marks } : s.marks }));
  }

  async function names(id: number): Promise<void> {
    try { const list = await readFinishers(await p.reader(), id); state.set((s) => ({ ...s, finishers: { ...s.finishers, [id]: list } })); } catch { /* the count is on the listing */ }
  }

  const failed = (during: "file" | "listing", e: unknown) => { const c = toChainError(e); putting.set(() => ({ at: "failed", during, failure: c.failure, sent: c.sent })); };

  return {
    sample: p.sample, state, tx, putting, listing, look, bring, names,
    now: () => clock?.now() ?? 0,
    username: async () => (await p.kv.get<string>("name")) ?? p.username(),
    write(id, marks) {
      const l = listing(id);
      state.set((s) => ({ ...s, marks: { ...s.marks, [id]: marks } }));
      if (l) void saveMarks(p.kv, l, marks);
    },
    follow(id) {
      const l = listing(id);
      if (!l) return () => undefined;
      return p.kv.watch<unknown>(`grid:${l.file.slice(2, 26)}`, (x) => {
        const b = get().books[id], board = b && boardFor(b);
        if (!board || x === null) return;
        void readMarks(p.kv, l, board).then((m) => { if (JSON.stringify(m) !== JSON.stringify(get().marks[id])) state.set((s) => ({ ...s, marks: { ...s.marks, [id]: m } })); });
      });
    },
    async checkBuy(id) {
      const l = listing(id);
      if (l) await tx.check(buyCall(p.signer, l));
    },
    async sign(id, name) {
      const l = listing(id), whole = get().books[id]?.whole, shown = get().marks[id]?.shown.length ?? 0;
      if (!l || !whole) return;
      void p.kv.set("name", name); // the chat signs under it too
      const me = (await p.signer().catch(() => null))?.me() as Hex | null | undefined;
      if (!me) return tx.check(signCall(id, name, shown, { v: 27, r: "0x", s: "0x" })); // fails as "no account"
      await tx.check(signCall(id, name, shown, signWith(gridKey(whole.rows.join(""), l.maker), toSign(ADDRESS, BigInt(id), me))));
      await tx.confirm(); // the labelled button was the yes: nothing is spent
    },
    checkShelve: (id, shelved) => tx.check(shelveCall(id, shelved)),
    async putUp(n) {
      putting.set(() => ({ at: "file" }));
      let file: Hex, sealed: Awaited<ReturnType<typeof seal>>;
      try {
        const c = await p.signer(), me = c.me();
        if (!me) throw new ChainError({ code: "no-account" });
        sealed = await seal(n.puzzle, n.cut, me, n.helper?.name ?? "");
        file = await p.files.put(sealed.bytes);
        await keepOwn(p.kv, file, readFront(sealed.bytes, me)!, n.puzzle, sealed.bytes);
      } catch (e) { return failed("file", e); }
      putting.set(() => ({ at: "listing" }));
      try {
        const c = await p.signer();
        const landed = await c.send(await c.prepare(publishCall({
          title: n.puzzle.title, by: n.puzzle.by, file, lockKey: sealed.key, grid: sealed.grid, price: n.price, helper: n.helper?.who ?? null, share: n.helper?.share ?? 0n,
        })));
        await look();
        const event = landed.events?.find((e) => e.name === "Published");
        const id = event ? Number(event.args.id) : get().list.find((l) => l.file === file)?.id ?? 0;
        putting.set(() => ({ at: "done", id }));
      } catch (e) { failed("listing", e); }
    },
    async putBack(id) {
      const l = listing(id), text = l && (await keptText(p.kv, l));
      if (!l || !text) return { code: "unexpected", detail: "the file is not on this phone" };
      try {
        const digest = await p.files.put(new TextEncoder().encode(text));
        if (digest !== l.file) return { code: "unexpected", detail: "the file is not the same" };
        await bring(id, true);
        return "back";
      } catch (e) { return toChainError(e).failure; }
    },
    async followMaker(maker) {
      const following = [...new Set([...(await readFollowing(p.kv)), maker])];
      state.set({ following });
      await p.kv.set(FOLLOWING, following);
      return p.allowNews();
    },
    async fileThere(id) {
      const l = listing(id);
      if (!l) return null;
      try { return (await p.files.get(l.file)) !== null; } catch { return null; }
    },
  };
}

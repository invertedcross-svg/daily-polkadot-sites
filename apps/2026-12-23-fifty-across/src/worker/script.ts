// What the chat says and offers: the same puzzle as the page, a clue at a time. It fills the same
// grid, kept in the app's storage.

import type { Failure } from "../chain/errors.ts";
import { buyCall, openedAt, readListing, readNewest, readShelf, readSigned, signCall, type Listing } from "../chain/fifty.ts";
import type { Contract, Files, Hex, KV } from "../chain/ports.ts";
import { ADDRESS } from "../chain/contract.ts";
import { gridKey, signWith, toSign } from "../domain/lock.ts";
import { answersIn, canType, inHand, isDone, isPacked, pickUp, turn, wrongs, type Board, type Marks } from "../domain/play.ts";
import { asked, clueName, handFor, hear, writeIn } from "../domain/talk.ts";
import { LABEL } from "../site.ts";
import { boardFor, findBook, readFollowing, readMarks, saveMarks, type Book } from "../state/library.ts";
import { count, first, lasted, money, outcome, why } from "../words.ts";
import type { Reply, Script, Words } from "./bot.ts";
import type { Option } from "./text.ts";

export const HOME = { source: `${LABEL}/home`, name: "Fifty Across", acts: true };

export interface Status { signedIn: boolean; account: boolean; rooms: number; problem: string | null; build: string; app: string }
export const homeWords = {
  hello: "Crosswords, a clue at a time. Type an answer, or a clue’s name, like 9 across.",
  updated: (build: string) => `Updated (build ${build}).`,
  status: (s: Status) => `Status: ${s.signedIn ? "signed in" : s.account ? "reading only" : "no account yet"}, build ${s.build}, ${s.app}${s.problem ? `, last problem: ${s.problem}` : ""}`,
};

const words: Words = {
  ask: "Reply with a number:",
  yes: "Yes",
  no: "Not now",
  dropped: "All right. Nothing was sent.",
  sending: "Approve it in the app.",
  expired: "That one has passed.",
  busy: "One moment. The last one is still going.",
  offline: "The network isn’t answering. Your letters are safe.",
  noAccount: "Open Fifty Across and sign in once. Then I can do this here.",
  landed: "Done.",
  failure: (f: Failure, sent, first = sent === "unknown" ? "It may still go through." : "Nothing was sent.") => `${first} ${why(f)}`,
};

interface At { id: number; clue: string }
interface Here { l: Listing; book: Book; b: Board; m: Marks; clue: string; mine: boolean; signed: boolean }
export interface Needs { kv: KV; files: Files; username(): Promise<string | null> }

const AT = "chat-at";

export function makeScript(d: Needs): Script {
  const list = async (c: Contract) => (await readNewest(c, 0, 12)).filter((l) => !l.shelved);

  async function here(c: Contract, me: string): Promise<Here | null> {
    const at = await d.kv.get<Partial<At>>(AT), on = await list(c);
    const shelf = await readShelf(c, me);
    // A new puzzle takes over once the last one is finished, or by the person's own word.
    for (const id of [at?.id, ...on.map((l) => l.id)]) {
      if (typeof id !== "number") continue;
      const l = on.find((x) => x.id === id) ?? (await readListing(c, id).catch(() => null));
      if (!l) continue;
      const mine = shelf.opened.includes(id) || l.maker === me || l.helper === me;
      const book = await findBook(l, mine, { kv: d.kv, files: d.files, contract: async () => c });
      const b = boardFor(book);
      if (!b) continue;
      const m = await readMarks(d.kv, l, b), signed = shelf.opened.includes(id) && (await readSigned(c, id, me));
      if (signed && on[0] && on[0].id !== id && on[0].id > id) continue;
      const kept = at?.id === id && at.clue && handFor(b, at.clue) ? at.clue : inHand(b, pickUp(b, m)).id;
      return { l, book, b, m, clue: kept, mine, signed };
    }
    return null;
  }

  const ask = (h: Here) => asked(h.b, h.m, h.b.answers.find((a) => a.id === h.clue)!);
  const next = async (h: Here, by: 1 | -1 = 1): Promise<Here> => {
    const clue = inHand(h.b, turn(h.b, h.m, handFor(h.b, h.clue)!, by, !isPacked(h.b, h.m))).id;
    await d.kv.set(AT, { id: h.l.id, clue } satisfies At);
    return { ...h, clue };
  };
  const options = (h: Here): Option[] => {
    const done = isDone(h.b, h.m);
    return [
      ...(!h.mine && !h.l.shelved ? [{ id: "open", title: `Open the rest for ${money(h.l.price)}` }] : []),
      ...(done && h.mine && !h.signed ? [{ id: "sign", title: "Sign it" }] : []),
      ...(!done ? [{ id: "next", title: "Another clue" }, { id: "show", title: "Show a letter" }] : []),
    ];
  };
  /** What to say after a letter went in. */
  async function after(h: Here, said: string): Promise<string> {
    if (isDone(h.b, h.m)) return `${said} That’s the whole grid.`;
    if (isPacked(h.b, h.m)) {
      const bad = wrongs(h.b, h.m).length;
      if (bad) return `${said} Every square is full, and ${count(bad, "letter is", "letters are")} wrong.`;
      return h.b.open < h.b.shape.length ? `${said} The free half is full. ${answersIn(h.b, h.m)} of ${h.b.answers.length} answers are in.` : said;
    }
    return `${said}\n\n${ask(await next(h))}`;
  }

  const script: Script = {
    words,
    async look(contract, me) {
      const h = await here(contract, me), on = await list(contract), shelf = await readShelf(contract, me);
      const events = [];
      const l = on[0];
      if (l && l.maker !== me) {
        const makers = new Set<string>([...(await readFollowing(d.kv)), ...(await Promise.all(shelf.opened.map((id) => on.find((x) => x.id === id) ?? readListing(contract, id)))).map((x) => x.maker)]);
        const mine = h?.l.id === l.id;
        const text = `“${l.title}” by ${l.by} is up. The top half is free, the rest is ${money(l.price)}.${mine ? `\n\n${ask(h)}` : h && !isDone(h.b, h.m) ? `\n\nStill on “${h.l.title}”:\n${ask(h)}` : ""}`;
        // A notification only for a maker this person has paid or follows.
        events.push({ key: `new-${l.id}`, text, catchUp: true, ...(makers.has(l.maker) ? { notify: `Fifty Across: a new puzzle by ${l.by}, “${l.title}”` } : {}) });
      }
      for (const id of shelf.made) {
        const p = on.find((x) => x.id === id) ?? (await readListing(contract, id));
        const step = [250, 100, 50, 25, 10, 5, 1].find((n) => p.sold >= n);
        if (step) events.push({ key: `sold-${id}-${step}`, text: `${count(p.sold, "person has", "people have")} opened “${p.title}”. ${money(BigInt(p.sold) * (p.price - p.share))} has come to you.`, catchUp: true });
      }
      if (!l && events.length === 0) events.push({ key: "none", text: "Nobody has put a puzzle up yet. I’ll tell you when one is.", catchUp: true });
      return [{ source: HOME.source, name: HOME.name, events, options: h ? options(h) : [] }];
    },

    async act(contract, me, _room, option) {
      const h = await here(contract, me);
      if (!h) return { say: words.expired };
      if (option.id === "next") return { say: ask(await next(h)) };
      if (option.id === "show") {
        const a = h.b.answers.find((x) => x.id === h.clue)!, i = a.cells.find((x) => canType(h.b, x) && h.m.letters[x] !== h.b.right[x]);
        if (i === undefined) return { say: `${clueName(a)} has no more free squares.\n\n${ask(await next(h))}` };
        const letters = [...h.m.letters];
        letters[i] = h.b.right[i]!;
        const m = { letters, shown: [...h.m.shown, i].sort((x, y) => x - y) };
        await saveMarks(d.kv, h.l, m);
        const now = { ...h, m };
        return { say: a.cells.some((x) => canType(h.b, x) && !letters[x]) ? ask(now) : await after(now, `${letters[i]} finishes it.`) };
      }
      if (option.id === "open") return open(contract, h);
      if (option.id === "sign") {
        const name = (await d.kv.get<string>("name")) ?? (await d.username());
        return name ? sign(contract, me, h, name) : { say: "Under what name? Type sign, then the name." };
      }
      return { say: words.expired };
    },

    async read(contract, me, _room, text) {
      const h = await here(contract, me);
      if (!h) return { say: "No puzzle to solve yet. I’ll tell you when one is up." };
      const named = /^\s*sign(?:\s+(?:it\s+)?(?:as\s+)?(.+))?$/i.exec(text);
      if (named && isDone(h.b, h.m) && h.mine && !h.signed) return named[1] ? sign(contract, me, h, named[1].trim()) : { say: "Type sign, then the name." };
      if (isDone(h.b, h.m)) return { say: h.signed ? "This one’s finished and signed. I’ll tell you when the next is up." : "This one’s finished." };
      const said = hear(h.b, text);
      if (said.unknown) return { say: `There’s no ${said.unknown} in this puzzle.\n\n${ask(h)}` };
      const a = said.clue ?? h.b.answers.find((x) => x.id === h.clue)!;
      if (a.cells[0]! >= h.b.open) return { say: `${clueName(a)} is in the rest, which is still locked.` };
      const now = { ...h, clue: a.id };
      if (said.clue) await d.kv.set(AT, { id: h.l.id, clue: a.id } satisfies At);
      if (!said.word) return { say: ask(now) };
      if (said.word.length !== a.cells.length) return { say: `${said.word} has ${count(said.word.length, "letter")}. This one takes ${a.cells.length}.\n\n${ask(now)}` };
      const w = writeIn(h.b, h.m, a, said.word);
      await saveMarks(d.kv, h.l, w.marks);
      const line = w.locked ? `${said.word.slice(0, a.cells.length - w.locked)} is in. The other ${count(w.locked, "square")} ${w.locked === 1 ? "is" : "are"} in the rest.`
        : w.changed ? `${said.word} is in, over ${count(w.changed, "other letter")}.` : `${said.word} is in.`;
      return { say: await after({ ...now, m: w.marks }, line) };
    },
  };

  function open(contract: Contract, h: Here): Reply {
    const helper = h.book.front?.helper;
    const parts = `${money(h.l.price - h.l.share)} to ${first(h.l.by)}${h.l.share > 0n ? `, ${money(h.l.share)} to ${helper ? first(helper) : "a helper"}` : ""}`;
    return {
      call: buyCall(async () => contract, h.l),
      review: `Open the rest of “${h.l.title}” for ${money(h.l.price)}? ${parts}. It can’t be taken back, and anyone can see that this account opened it.`,
      done: async () => {
        const me = contract.me() ?? "", now = await here(contract, me);
        return now?.book.whole ? `The rest is open.\n\n${ask(await next(now))}` : "Paid. The rest is on its way: ask for another clue in a moment.";
      },
      failed: (sent) => outcome(h.l, sent),
    };
  }

  async function sign(contract: Contract, me: string, h: Here, name: string): Promise<Reply> {
    if (new TextEncoder().encode(name).length > 32) return { say: "Names can be 32 letters at most." };
    const whole = h.book.whole!, key = gridKey(whole.rows.join(""), h.l.maker), since = await openedAt(contract, h.l.id, me);
    return {
      call: signCall(h.l.id, name, h.m.shown.length, signWith(key, toSign(ADDRESS, BigInt(h.l.id), me as Hex))),
      review: `Put “${name}” on the list of people who finished? Anyone can read it.`,
      done: async () => { await d.kv.set("name", name); return `Signed, ${lasted(contract.now() - since)} after you opened it.`; },
    };
  }
  return script;
}

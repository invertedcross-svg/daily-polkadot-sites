// What the chat says. One room. It finds sets by a word, says when money came back, and takes it.
// It lets someone in only after it has seen that the files are there, as the page does.
// look() only reads: it runs every 15 seconds and before every answer.

import { ChainError, type Failure } from "../chain/errors.ts";
import { collectCall, joinCall, joinedBy, madeBy, readPeople, readPost, readShelf, readStanding } from "../chain/dutch.ts";
import type { Contract, Hex, Till } from "../chain/ports.ts";
import { isDue, isSoon, keptTill } from "../domain/keep.ts";
import { back, cost, covered, isFree, next, now, type Post } from "../domain/split.ts";
import { itemLink, LABEL } from "../site.ts";
import { day, FREE, many, priceOf, trouble, usd } from "../ui/lines.ts";
import type { Happening, Reply, Script, Words } from "./bot.ts";

export const HOME: { source: string; name: string; acts: boolean } = { source: `${LABEL}/home`, name: "Going Dutch", acts: true };

export interface Status { signedIn: boolean; account: boolean; rooms: number; problem: string | null; build: string; app: string }
export const homeWords = {
  hello: "What do you need? Type a word, like “boats”. Type “money” to see what came back.",
  updated: (build: string) => `Updated: ${build}`,
  status: (s: Status) => `${s.signedIn ? "Signed in" : s.account ? "Reading only" : "Not signed in"}, ${s.build}, ${s.app}${s.problem ? `, last problem: ${s.problem}` : ""}`,
};
const words: Words = {
  ask: "Reply with a number:",
  yes: "Yes",
  no: "No",
  dropped: "All right, nothing was sent.",
  sending: "Say yes when the app asks.",
  expired: "That’s no longer open.",
  busy: "The last one is still waiting.",
  offline: "No answer. Try again in a minute.",
  noAccount: "Sign in on the page first.",
  failure: (f: Failure, sent) => trouble(f, sent),
};

const STEP = 250_000n;
interface Mine { p: Post; paid: bigint; waits: bigint }
async function mineOf(c: Contract, me: string): Promise<Mine[]> {
  return Promise.all((await joinedBy(c, me)).slice(0, 20).map(async (id) => { const [p, s] = await Promise.all([readPost(c, id), readStanding(c, id, me)]); return { p, paid: s.paid, waits: back(p, s) }; }));
}
const take = (mine: Mine[]): Reply => {
  const ids = mine.filter((m) => m.waits > 0n).map((m) => m.p.id), total = mine.reduce((a, m) => a + m.waits, 0n);
  return total > 0n ? { call: collectCall(ids), done: `${usd(total, "down")} is back in your account.` } : { say: "Nothing to take back yet." };
};
/** How well a set answers what was typed: a word in its name counts double. */
const fits = (p: Post, asked: string[]): number => asked.reduce((n, w) => n + (p.title.toLowerCase().includes(w) ? 2 : 0) + (p.what.toLowerCase().includes(w) ? 1 : 0), 0);
const line = (p: Post): string => `${p.title} by ${p.by}: ${p.what}. ${isFree(p) ? "Free" : priceOf(p)}, ${p.count} in. ${itemLink("set", p.id)}`;

export interface Eyes {
  /** Whether the network still has this file. */
  has(file: Hex): Promise<boolean>;
  /** When the network lets it go, or null when nobody can say. */
  until(file: Hex): Promise<Till | null>;
  /** Stores it again for two weeks from now. The app asks the person. */
  keep(file: Hex): Promise<void>;
  /** The name the page keeps, or "". */
  name(): Promise<string>;
  /** What the person asked for and nobody had. It stays on this phone. */
  wishes(): Promise<Wish[]>;
  wish(w: Wish): Promise<void>;
}
/** `after`: the newest set at that moment. */
export interface Wish { word: string; after: number }

/** The sets of this person whose files are still there, the first to go first. */
async function ends(eyes: Eyes, now: number, posts: Post[]): Promise<{ p: Post; till: Till }[]> {
  const all = await Promise.all(posts.map(async (p) => ({ p, till: await eyes.until(p.file).catch(() => null) })));
  return all.filter((x): x is { p: Post; till: Till } => x.till !== null && x.till.at > now).sort((a, b) => a.till.at - b.till.at);
}

export const makeScript = (eyes: Eyes): Script => ({
  words,
  async look(c, me) {
    const events: Happening[] = [], [mine, made] = await Promise.all([mineOf(c, me), madeBy(c, me)]);
    for (const { p, paid } of mine) {
      const steps = Number((paid - now(p)) / STEP);
      if (isFree(p)) events.push({ key: `free-${p.id}`, catchUp: false, text: `${p.title} got to ${FREE} each, so it’s free for everyone now.` });
      if (steps > 0) events.push({ key: `back-${p.id}-${steps}`, catchUp: true, text: `${p.count} people are in ${p.title} now. ${usd(paid - now(p), "down")} of your ${usd(paid)} came back.`, notify: `Going Dutch: ${usd(paid - now(p), "down")} came back to you` });
    }
    const own = await Promise.all(made.slice(0, 5).map((id) => readPost(c, id)));
    for (const p of own) {
      const id = p.id, people = (await readPeople(c, id, 60)).reverse(), from = p.count - people.length;
      people.forEach((x, i) => {
        const n = from + i + 1;
        if (n > p.first || (n % Math.ceil(p.first / 20) !== 0 && n !== p.first)) return; // at most twenty messages a set
        const all = n === p.first, text = all ? `${x.name} joined ${p.title}. All ${usd(cost(p))} is back with you.` : `${x.name} joined ${p.title}. ${usd(p.ask)} is yours: ${usd(covered({ ...p, count: n }))} of ${usd(cost(p))}.`;
        events.push({ key: `got-${id}-${n}`, catchUp: all, text, notify: `Going Dutch: ${x.name} joined ${p.title}` });
      });
    }
    const wishes = await eyes.wishes();
    if (wishes.length) for (const p of await readShelf(c)) {
      if (p.maker !== me && !p.closed && wishes.some((w) => p.id > w.after && fits(p, [w.word]) > 0)) events.push({ key: `wish-${p.id}`, catchUp: true, text: `Someone posted what you asked for. ${line(p)}`, notify: `Going Dutch: ${p.title}, by ${p.by}` });
    }
    const all = await ends(eyes, c.now(), [...mine.map((m) => m.p), ...own]), ending = all.filter((x) => isSoon(x.till.at, c.now())), total = mine.reduce((a, m) => a + m.waits, 0n);
    for (const { p, till } of ending) events.push({
      key: `goes-${p.id}-${till.stored}`, catchUp: true, notify: `Going Dutch: the files of ${p.title} go on ${day(till.at)}`,
      text: `The files of ${p.title} go on ${day(till.at)}. ${isFree(p) || p.closed ? "After that nobody can get them." : "After that nobody new can join, so no more money comes back."} Keep them up till ${day(keptTill(c.now()))}?`,
    });
    // The app may have stopped this worker by then, so the phone is told now what to say two days before.
    const ahead = all.filter((x) => !ending.includes(x)).slice(0, 3).map(({ p, till }) => ({ key: `goes-${p.id}`, at: till.at - 2 * 86_400, text: `Going Dutch: the files of ${p.title} may go on ${day(till.at)}. Keep them up from the chat.` }));
    return [{ source: HOME.source, name: HOME.name, events, ahead, options: [...ending.slice(0, 3).map(({ p }) => ({ id: `keep-${p.id}`, title: `Keep ${p.title} up` })), ...(total > 0n ? [{ id: "take", title: `Collect ${usd(total, "down")}` }] : [])] }];
  },
  async act(c, me, _room, option) {
    const id = /^keep-(\d+)$/.exec(option.id)?.[1];
    if (id === undefined) return take(await mineOf(c, me));
    const p = await readPost(c, Number(id));
    return { run: async () => { await eyes.keep(p.file); return `${p.title} stays up till ${day(keptTill(c.now()))}.`; } };
  },
  async read(c, me, _room, text) {
    const s = text.toLowerCase().replace(/[^a-z0-9 ]/g, " "), asked = s.split(" ").filter((w) => w.length > 2 && !["any", "the", "need", "for", "some", "have", "you", "with", "and"].includes(w)).map((w) => w.replace(/s$/, ""));
    if (/\b(take|collect|refund|money back)\b/.test(s)) return take(await mineOf(c, me));
    if (/\b(money|mine|owe[ds]?)\b/.test(s)) {
      const mine = await mineOf(c, me);
      return { say: mine.length ? `You’re in ${many(mine.length, "set")}, and ${usd(mine.reduce((a, m) => a + m.waits, 0n), "down")} is waiting.` : "You’re in nothing yet." };
    }
    const list = await readShelf(c), found = list.map((p) => ({ p, n: fits(p, asked) })).filter((x) => x.n > 0 && !x.p.closed).sort((a, b) => b.n - a.n).slice(0, 2);
    const best = found[0]?.p;
    if (best && (found.length === 1 || found[0]!.n > found[1]!.n) && !isFree(best) && best.maker !== me && best.doubts * 4 < best.count + 1 && !(await joinedBy(c, me)).includes(best.id)) {
      const name = await eyes.name();
      if (name && (await eyes.has(best.file).catch(() => false))) {
        const pays = next(best), even = best.count >= best.first, known = await eyes.until(best.file).catch(() => null), due = known === null || isDue(known.at, c.now()), till = day(due ? keptTill(c.now()) : known.at);
        return {
          call: joinCall(best, name),
          // A room can't show a picture, so the way to the picture comes before the price.
          review: [
            `${best.title} by ${best.by}: ${best.what}. See them first: ${itemLink("set", best.id)}`,
            even ? `${usd(pays)} in test money: ${best.count + 1} people split the ${usd(cost(best))} AI bill. Polkadot splits it between the ${best.count} already in, and part of yours comes back as others join.`
              : `${usd(pays)} in test money. It goes to ${best.by} until the ${usd(cost(best))} AI bill is covered. After that, part comes back as others join.`,
            due ? `You also keep the files up till ${till}, so the app asks twice: for the files, then for the money.` : `The files stay up till ${till}.`,
            `Everyone can see your account and the name ${name}. It can’t be undone. Get it?`,
          ].join("\n"),
          ...(due ? { before: async () => {
            try { await eyes.keep(best.file); return ""; } catch (e) {
              if (e instanceof ChainError && e.failure.code === "declined") throw e; // a no is a no to all of it
              return "The files couldn’t be kept up longer, so download them today.";
            }
          } } : {}),
          done: `You’re in. Download the files: ${itemLink("set", best.id)}`,
        };
      }
    }
    if (found.length) return { say: found.map((x) => line(x.p)).join("\n") };
    if (asked[0]) await eyes.wish({ word: asked[0], after: Math.max(0, ...list.map((p) => p.id)) });
    return { say: list.length ? `Nobody has posted that.${asked[0] ? " I’ll tell you when someone does." : ""} Newest: ${list.slice(0, 3).map((p) => p.title).join(", ")}.` : "Nobody has posted anything yet." };
  },
});

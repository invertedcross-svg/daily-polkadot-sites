// What Last Bunch's chat says and offers. One room, where a whole sale can be done without the page:
// yes at the price now, the stop, "I have them", and word when a stall opens again.
// look() is a pure reading of the contract: it runs every 15 seconds and before every answer.

import { byHandCall, collectCall, newestOf, nobodyCall, readMine, readSale, settleCall, yesCall } from "../chain/market.ts";
import type { Contract } from "../chain/ports.ts";
import { parseCash } from "../domain/cash.ts";
import { back, canSettle, lastPrice, left, nextFall, priceNow, reaches, running, yesOf, type Sale } from "../domain/sale.ts";
import { bunches, clock, step, trouble, usd } from "../domain/words.ts";
import { LABEL } from "../site.ts";
import type { Happening, Reply, Script, Words } from "./bot.ts";
import type { Option } from "./text.ts";

export const HOME: { source: string; name: string; acts: boolean } = { source: `${LABEL}/home`, name: "Last Bunch", acts: true };

/** A stall to say something about when it opens a sale newer than `after`. The page writes these. */
export interface Follow { grower: string; stall: string; after: number }
export interface Kept { follow(): Promise<Follow[]>; name(): Promise<string> }

export interface Status { signedIn: boolean; account: boolean; rooms: number; problem: string | null; build: string; app: string }
export const homeWords = {
  hello: "This is where you hear when a price stops, and when a stall opens again.",
  updated: (build: string) => `Updated: build ${build}.`,
  status: (s: Status) => `Status: ${s.signedIn ? "signed in" : s.account ? "reading only" : "no account yet"}, build ${s.build}, ${s.app}${s.problem ? `, last problem: ${s.problem}` : ""}.`,
};

const words: Words = {
  ask: "Reply with a number:",
  yes: "Yes",
  no: "Not now",
  dropped: "Fine. Nothing was sent.",
  sending: "Approve it in the app.",
  expired: "That’s over now.",
  busy: "One moment, the last one is still going.",
  offline: "The network isn’t answering. Try again in a minute.",
  noAccount: "Open the page once and sign in. Then I can do it from here.",
  failure: (f, sent) => trouble(f, sent),
};

const tail = (s: Sale, now: number) => { const n = nextFall(s, now); return n ? `Falls to ${usd(n.price)} at ${clock(n.at)}.` : `It closes at ${clock(s.closesAt)}.`; };
const state = (s: Sale, now: number) => (running(s, now) ? `${s.stall}: ${usd(priceNow(s, now))}, ${left(s)} left. ${tail(s, now)}` : s.off ? `${s.stall} was called off.` : `${s.stall} stopped at ${usd(lastPrice(s))}.`);

interface Found { sale: Sale; role: "buyer" | "grower" | "looker" }

export function makeScript(kept: Kept): Script {
  /** The sales this chat is about, the most pressing first. */
  async function find(c: Contract, me: string): Promise<Found[]> {
    const [mine, follow] = await Promise.all([readMine(c), kept.follow()]);
    const now = c.now();
    // A stall someone bought from counts as followed.
    const watched = new Map<string, number>(follow.map((f) => [f.grower.toLowerCase(), f.after]));
    for (const s of mine.said) if (yesOf(s, me)?.state === "collected") watched.set(s.grower, Math.max(watched.get(s.grower) ?? 0, s.id));
    const newer = (await Promise.all([...watched].map(async ([grower, after]) => { const id = await newestOf(c, grower); return id > after && !mine.said.some((s) => s.id === id) ? readSale(c, id) : null; }))).filter((s): s is Sale => s !== null && s.grower !== me);
    const all: Found[] = [
      ...mine.said.map((sale) => ({ sale, role: "buyer" as const })), ...mine.opened.map((sale) => ({ sale, role: "grower" as const })),
      ...newer.map((sale) => ({ sale, role: "looker" as const })),
    ];
    const rank = ({ sale: s, role }: Found) => {
      if (role === "buyer") { const y = yesOf(s, me)!; return y.state !== "waiting" ? 9 : running(s, now) ? 2 : 0; }
      return role === "grower" ? (running(s, now) ? 1 : canSettle(s, now) ? 3 : 9) : running(s, now) ? 4 : 9;
    };
    return all.map((f) => ({ f, r: rank(f) })).sort((a, b) => a.r - b.r || b.f.sale.id - a.f.sale.id).map(({ f }) => f);
  }

  function events({ sale: s, role }: Found, me: string, now: number): Happening[] {
    const out: Happening[] = [];
    const on = running(s, now), key = (k: string) => `${k}-${s.id}`;
    if (role === "buyer") {
      const y = yesOf(s, me)!;
      if (on) out.push({ key: key("in"), catchUp: true, text: `You’re in at ${s.stall}, never over ${usd(y.paid)}. ${bunches(left(s))} left. Pick up by ${clock(s.collectBy)}.` });
      else if (s.off) out.push({ key: key("off"), catchUp: true, text: `${s.stall} called it off. Your ${usd(y.paid)} comes back.`, notify: `Last Bunch: ${s.stall} called it off. Your money comes back.` });
      else if (y.state === "waiting" && now <= s.collectBy) {
        const text = `The last bunch went. It stopped at ${usd(lastPrice(s))}${back(s, y) > 0n ? `, so ${usd(back(s, y))} comes back to you` : ""}. Pick up by ${clock(s.collectBy)}.`;
        out.push({ key: key("stop"), catchUp: true, text: left(s) > 0 ? text.replace("The last bunch went. It stopped", "The stall closed. The price ended") : text, notify: `Last Bunch: it stopped at ${usd(lastPrice(s))}. Pick up by ${clock(s.collectBy)}.` });
      }
    }
    if (role === "grower") {
      for (const y of s.yeses) out.push({ key: `${key("yes")}-${y.who}`, catchUp: false, text: `${y.name} is in at ${usd(y.paid)}.${on ? ` ${left(s)} left.` : ""}` });
      if (!on && !s.off) out.push({ key: key("sold"), catchUp: true, text: `${left(s) === 0 ? "Sold out" : "Closed"} at ${usd(lastPrice(s))}. ${bunches(s.yeses.length)} to hand over by ${clock(s.collectBy)}.`, notify: `Last Bunch: ${left(s) === 0 ? "sold out" : "closed"} at ${usd(lastPrice(s))}.` });
    }
    if (role === "looker" && on) out.push({ key: key("open"), catchUp: true, text: now - s.openedAt < 300 ? `${s.stall} just opened: ${bunches(s.count)}, from ${usd(s.from)}, falling ${step(s.step)} every ${Math.round(s.every / 60)} minutes.` : `${s.stall} is selling: ${left(s)} left at ${usd(priceNow(s, now))}. ${tail(s, now)}`, notify: `Last Bunch: ${s.stall} has ${bunches(s.count)}, from ${usd(s.from)}.` });
    return out;
  }

  function options({ sale: s, role }: Found, me: string, now: number): Option[] {
    const on = running(s, now), o = (id: string, title: string): Option => ({ id: `${id}:${s.id}`, title });
    if (role === "buyer") {
      if (yesOf(s, me)?.state !== "waiting") return [];
      if (on) return [o("low", "How low is it now?")];
      return s.off || now > s.collectBy ? (canSettle(s, now) ? [o("settle", s.off ? "Send my money back" : `Send me my ${usd(back(s, yesOf(s, me)!))}`)] : []) : [o("have", "I have them"), o("nobody", "Nobody’s at the stall")];
    }
    if (role === "grower") return on ? [o("hand", "Sold one for coins"), o("who", "Who’s in?")] : canSettle(s, now) ? [o("settle", s.off ? "Send everyone’s money back" : "Take what’s left")] : [];
    return on ? [o("yes", `Yes at ${usd(priceNow(s, now))}`), o("low", "What’s left?")] : [];
  }

  const review = async (c: Contract, me: string, s: Sale, typed = ""): Promise<Reply> => {
    const name = typed || (await kept.name()) || (await readMine(c)).said.map((x) => yesOf(x, me)?.name).find(Boolean) || "";
    if (!name) return { say: "What’s your first name? Type it like this: yes Nora" };
    const price = priceNow(s, c.now());
    return { call: yesCall(c, s.id, price, name), tells: `in-${s.id}`,
      review: `Pay ${usd(price)} now for one bunch at ${s.stall}, as ${name}? You end up paying the last price, never more. If you don’t come by ${clock(s.collectBy)}, it’s still paid.`,
      done: `You’re in at ${usd(price)}. I’ll say when it stops.` };
  };

  return {
    words,
    async look(contract, me) {
      const now = contract.now(), found = await find(contract, me);
      return [{ source: HOME.source, name: HOME.name, events: found.flatMap((f) => events(f, me, now)), options: found.flatMap((f) => options(f, me, now)).slice(0, 4) }];
    },
    async act(c, me, _room, option) { return act(c, me, option); },
    async read(c, me, _room, text) {
      const now = c.now(), found = await find(c, me);
      const open = found.find((f) => running(f.sale, now));
      const yes = /^\s*yes[,:]?\s+(\p{L}[\p{L}' -]{0,22})\s*$/iu.exec(text);
      if (yes && open?.role === "looker") return review(c, me, open.sale, yes[1].trim());
      const mine = found[0]?.role === "buyer" ? found[0] : null;
      if (mine && options(mine, me, now).some((o) => o.id.startsWith("have")) && /\b(got|have|picked)\b.*\b(them|it|flowers|up)\b/i.test(text)) return act(c, me, { id: `have:${mine.sale.id}`, title: "" });
      const price = /^\s*\$?\s*\d+(\.\d{1,2})?\s*$/.test(text) ? parseCash(text) : null;
      if (open && price !== null && price > 0n) {
        const at = reaches(open.sale, price);
        return { say: at === null ? `It doesn’t go under ${usd(open.sale.floor)}.` : at <= now ? state(open.sale, now) : `${usd(price)} comes at ${clock(at)}, if any are left.` };
      }
      return { say: found[0] && (open || found[0].role !== "looker") ? state((open ?? found[0]).sale, now) : "No stall you know is selling right now. Scan a stall’s sign, and I’ll take it from there.", menu: true };
    },
  };

  async function act(c: Contract, me: string, option: Option): Promise<Reply> {
    const [what, id] = option.id.split(":");
    const s = await readSale(c, Number(id)), now = c.now(), mine = yesOf(s, me);
    switch (what) {
      case "yes": return review(c, me, s);
      case "have": return { call: collectCall(s.id), review: `You have the flowers? ${s.stall} gets ${usd(lastPrice(s))}${mine && back(s, mine) > 0n ? ` and ${usd(back(s, mine))} comes back to you` : ""}. It can’t be undone.`,
        done: mine && back(s, mine) > 0n ? `Enjoy them. ${usd(back(s, mine))} is back with you, and I’ll say when ${s.stall} opens again.` : `Enjoy them. I’ll say when ${s.stall} opens again.` };
      case "nobody": return { call: nobodyCall(s.id), review: `Take back all ${usd(mine?.paid ?? 0n)}? ${s.stall} is closed to you from then on.`, done: `${usd(mine?.paid ?? 0n)} is back with you.` };
      case "hand": return { call: byHandCall(s.id), review: `One bunch gone for coins? That leaves ${left(s) - 1}${left(s) === 1 ? `, and the price stops at ${usd(priceNow(s, now))}` : ""}.`, done: `Done. ${left(s) - 1} left.` };
      case "settle": return { call: settleCall(s.id), review: s.off ? "Send everyone’s money back?" : "Collecting is over. Pay out what’s left, to the stall and to each buyer?", done: "Done. Everybody has theirs." };
      case "who": return { say: s.yeses.length ? s.yeses.map((y) => `${y.name}, ${usd(y.paid)}`).join("\n") : "Nobody yet." };
      default: return { say: state(s, now) };
    }
  }
}

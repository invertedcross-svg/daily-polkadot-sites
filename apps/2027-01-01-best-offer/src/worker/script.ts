// What the chat says and offers, as the shopkeeper who runs the sale. Every line is worked out afresh
// from the contract (things.ts). The one thing it keeps is which poster the person has in front of
// them, so a typed "240" means that one.

import { callOffCall, finishCall, gotItCall, noShowCall, objectCall, payBackCall, settleCall, takeBackCall } from "../chain/bestoffer.ts";
import { ChainError, type Failure } from "../chain/errors.ts";
import { timeout } from "../chain/host.ts";
import type { Contract, KV } from "../chain/ports.ts";
import { parseCash } from "../domain/cash.ts";
import { ANSWER, missCost, tenth } from "../domain/lot.ts";
import { NAME_MAX } from "../domain/seal.ts";
import { tidy } from "../domain/poster.ts";
import { count, money } from "../domain/say.ts";
import { inline } from "../domain/when.ts";
import { APP_URL, LABEL, itemLink } from "../site.ts";
import { World } from "../state/world.ts";
import type { Happening, Reply, Script, Words } from "./bot.ts";
import { pick, type Option } from "./text.ts";
import { back, dueAt, isOver, makeThings, paysAt, type Act, type Ear, type Look, type Thing } from "./things.ts";

/** The product's one room. Registered first, because "Proceed in chat" opens the first room it finds. */
export const HOME: { source: string; name: string; acts: boolean } = { source: `${LABEL}/home`, name: "Best Offer", acts: true };

export interface Status { signedIn: boolean; problem: string | null; build: string; app: string }
const signIn = "Open the page and sign in.";
const what = "Sell one thing to the best shut offer.";
export const homeWords = {
  hello: `${what} ${signIn} ${APP_URL}`,
  updated: (build: string) => `Updated, build ${build}.`,
  status: (s: Status) => `${s.signedIn ? "Signed in" : "Signed out"}. Build ${s.build}, ${s.app}.${s.problem ? ` Problem: ${s.problem}` : ""}`,
};

const refused = "The app said no.", away = "I’m offline.", moved = "That’s closed now.", still = "Nothing moved.";
const failed: Partial<Record<Failure["code"], string>> = {
  "no-account": signIn, "not-allowed": refused, declined: refused, timeout: away, reverted: moved,
  "fees-short": "You’re short for the network’s fee.",
};
const words: Words = {
  ask: "Type a number:",
  yes: "Yes",
  no: "No",
  dropped: still,
  sending: "Say yes in the app.",
  expired: moved,
  busy: "One moment.",
  offline: away,
  noAccount: signIn,
  failure: (f, sent) => `${f.code === "cash-short" ? `You have ${money(f.have)} and need ${money(f.need)}.` : failed[f.code] ?? "It was turned down."} ${sent === "unknown" ? "It may still go through." : still}`,
};

const title: Record<Act, string> = { offer: "Make an offer", takeBack: "Take it back", callOff: "Call it off", open: "Pay everyone back", settle: "Pay everyone back", gotIt: "I have it", noShow: "They never came", object: "I never got it", finish: "Finish it", payBack: "Pay the rest" };
const write = "Write down amounts";
/** The first thing to do comes first. */
const ORDER: readonly Act[] = ["gotIt", "noShow", "object", "open", "settle", "finish", "payBack", "offer", "takeBack", "callOff"];
const sell: Option = { id: "sell", title: "Sell something" };
const all: Option = { id: "all", title: "My things" };
const MOST = 8;

// Where money goes, in the same few words everywhere.
const yours = (sum: string) => `${sum} is yours`, sellers = (sum: string) => `${sum} is the seller’s`;
const goes = (sum: string, who: string) => `${sum} goes back to ${who}`, isBack = (sum: string) => `${sum} is back with you`;
const everyone = (sum: string, but: boolean) => `Everyone${but ? " else" : ""} gets ${sum} back`;
const wouldnt = "wouldn’t open", none = "None would open.", no = "No offers.", off = "Called off.";

const to = (t: Thing) => t.best?.name || "someone";
const buyer = (t: Thing) => (t.won ? "you" : to(t));
const link = (t: Thing) => itemLink("lot", t.id);
const due = (t: Thing) => inline(dueAt(t), t.now);
const sumOf = (t: Thing) => money(t.full.lot.price);
const waits = (t: Thing) => t.spoiled.size > 0 && t.now < paysAt(t);
const payday = (t: Thing) => (waits(t) ? ` It pays out ${inline(paysAt(t), t.now)}.` : "");
const collect = (t: Thing) => `Collect by ${inline(t.full.lot.collectBy, t.now)}: ${t.poster?.place ? `${t.poster.place}.` : link(t)}`;
const limits = (t: Thing) => `${money(t.full.lot.floor)} to ${money(t.full.lot.hold)}`;
const spoilt = (t: Thing) => `Yours ${wouldnt}: that costs ${money(tenth(t.full.lot))}.`;
/** How a no-show is shared out, once two days have gone by. `test`: said before a yes. */
const split = (t: Thing, test = "") => { const l = t.full.lot, c = money(missCost(l)) + test; return `${t.won ? sellers(c) : yours(c)}, ${goes(money(l.price - missCost(l)), buyer(t))}.`; };

/** What came back to this person, and what didn’t. */
function home(t: Thing): string {
  if (t.role !== "in") return "";
  const l = t.full.lot, cost = l.best > 0 && !t.won && t.spoiled.has(t.place) ? ` ${spoilt(t)}` : "", sum = back(t);
  return `${cost}${sum > 0n ? ` ${l.paidTo >= t.place ? isBack(money(sum)) : `${money(sum)} comes next`}.` : ""}`;
}

/** Where one thing stands, for the person reading it. */
function line(t: Thing): string {
  const { full: { lot: l, offers }, now, role } = t, n = offers.length, mine = t.mine === null ? "" : ` Yours: ${money(t.mine)}.`;
  const seller = role === "seller", late = now >= dueAt(t), sold = `Sold to ${to(t)} for ${sumOf(t)}.`;
  switch (l.state) {
    case "selling": {
      if (now < l.opensAt) return `${n ? `${count(n, "offer")}, ${n === 1 ? "" : "all "}shut.` : no} Opens ${inline(l.opensAt, now)}.${mine}`;
      if (!n) return no;
      if (now < World.opensFor(l.opensAt)) return "Opening now.";
      if (!t.seen) return `It opened ${inline(l.opensAt, now)}. See it: ${link(t)}`;
      if (!t.best) return none + payday(t);
      const top = t.best.place === t.place, shut = t.spoiled.has(t.place);
      return `It’s open. ${top ? "Yours is" : `${to(t)} has`} the ${n === 1 ? "only one" : `best of ${n}`}: ${money(t.best.amount!)}.${shut ? ` ${spoilt(t)}` : `${top ? "" : mine}${t.spoiled.size ? ` ${t.spoiled.size} ${wouldnt}.` : ""}`}${payday(t)}`;
    }
    case "unsold": return (n ? none : no) + home(t);
    case "calledoff": return off + home(t);
    case "sold":
      if (!seller && !t.won) return sold + home(t);
      if (late) return `Nobody answered. ${goes(sumOf(t), buyer(t))}.`;
      if (now >= l.collectBy) return `Time’s up. ${seller ? title.noShow : "Have it"}? Say so by ${due(t)}, or ${goes(sumOf(t), buyer(t))}.`;
      if (t.won) return `Yours for ${sumOf(t)}.${home(t)} ${collect(t)}`;
      return `${sold} You’re paid when they collect, by ${inline(l.collectBy, now)}.${t.spoiled.size ? ` ${yours(money(tenth(l) * BigInt(t.spoiled.size)))} too: ${t.spoiled.size} ${wouldnt}.` : ""}`;
    case "missed":
      if (!seller && !t.won) return sold + home(t);
      if (late) return `No answer. ${split(t)}`;
      return seller ? `${title.noShow}. No answer by ${due(t)}: ${split(t)}` : `The seller says you never came. Answer by ${due(t)}, or lose ${money(missCost(l))}.`;
    default: {
      // The contract keeps no word of how it ended. Before the collecting time, only "I have it" can end it.
      if (!seller && !t.won) return sold + home(t);
      const [cost, rest] = l.missedAt ? [missCost(l), l.price - missCost(l)] : [l.price, l.price];
      if (now < l.collectBy) return seller ? `They have it. ${yours(sumOf(t))}.` : `Paid: ${sumOf(t)}.`;
      return seller ? `It’s over. ${yours(money(cost))} if they ${l.missedAt ? "never answered" : "have it"}.` : `It’s over. ${isBack(money(rest))} unless you ${l.missedAt ? "answered" : "have it"}.`;
    }
  }
}

/** What this person should hear about a thing, each under a name that is used once. */
function news(t: Thing): Happening[] {
  const { full: { lot: l, offers }, now, role } = t, seller = role === "seller", late = now >= dueAt(t);
  const tell = (key: string, text = line(t), more: Partial<Happening> = {}): Happening[] =>
    [{ key: `${t.id} ${key}`, text: `${t.name}. ${text}`, catchUp: true, notify: `${HOME.name}: ${t.name}. ${text}`, options: buttons(t), ...more }];
  const known = { silent: true } as const;
  const lost = () => tell("sold", undefined, { options: l.paidTo < t.place ? buttons(t) : [] });
  switch (l.state) {
    case "selling":
      if (now < l.opensAt) return seller && offers.length ? tell(`offers ${offers.length}`, undefined, { options: [] }) : [];
      if (!offers.length) return seller ? tell("unsold") : [];
      if (now < World.opensFor(l.opensAt)) return [];
      if (!t.seen) return now > l.opensAt + 180 ? tell("opened", undefined, { unless: `${t.id} open` }) : [];
      return tell(t.spoiled.size && !waits(t) ? "ready" : "open");
    case "unsold": return tell("unsold");
    case "calledoff": return seller ? [] : tell("off");
    case "sold":
      if (!seller && !t.won) return lost();
      if (now >= l.collectBy) return tell(late ? "late" : "due");
      return [...tell("sold"), ...(t.won && now > Math.max(l.collectBy - 86400, l.opensAt + 86400) ? tell("last", `Last day. ${collect(t)}`) : [])];
    case "missed": return !seller && !t.won ? lost() : late ? tell("late") : tell("missed", undefined, seller ? known : {});
    default: return !seller && !t.won ? lost() : tell("done", undefined, t.won && now < dueAt(t) ? known : {});
  }
}

const buttons = (t: Thing): Option[] => ORDER.filter((a) => t.acts.includes(a) && !(a === "object" && t.acts.includes("finish"))).map((a) => ({ id: `${a} ${t.id}`, title: a === "offer" && t.role === "in" ? "Change it" : a === "open" && t.spoiled.size ? write : title[a] }));
/** Still waiting for something to happen. */
const going = (t: Thing) => !isOver(t) && !(t.full.lot.state === "selling" && t.now >= t.full.lot.opensAt && !t.full.offers.length) && (t.role === "seller" || t.won || t.full.lot.state === "selling" || t.acts.includes("payBack"));
const next = (t: Thing) => { const l = t.full.lot; return l.state === "selling" && t.now < l.opensAt ? l.opensAt : l.state === "sold" && t.now < l.collectBy ? l.collectBy : t.now; };
/** What needs something soonest comes first. */
const everything = (k: Look) => [...k.selling, ...k.wanting].sort((a, b) => next(a) - next(b) || a.id - b.id);

const test = " in test money";

/** `world` is this phone's own, and nobody else's: it holds one thing at a time. */
export function makeScript(world: World, ear: Ear, kv: Pick<KV, "get" | "set">): Script {
  const things = makeThings(world, ear);
  const front = (id: number | null) => kv.set("chat-on", id).catch(() => undefined);
  const inFront = async () => { const id = await kv.get<number>("chat-on").catch(() => null); return typeof id === "number" ? id : null; };

  const list = (k: Look & { fresh: boolean }): { say: string; options: Option[] } => {
    const now = everything(k).filter(going), some = now.slice(0, MOST);
    if (!some.length) return { say: k.fresh ? `${what} Buying? Paste the link.` : "Nothing going on.", options: [sell] };
    const short = (t: Thing) => { const w = t.name.split(" "), s = w.length > 4 ? w.slice(0, 3).join(" ") : t.name; return some.some((o) => o !== t && o.name === t.name) ? `${s} #${t.id}` : s; };
    return { say: [...some.map((t) => `${t.name}. ${line(t)}`), ...(now.length > MOST ? [`${now.length - MOST} more: ${APP_URL}`] : [])].join("\n"), options: [...(now.length === 1 ? buttons(now[0]!) : some.map((t) => ({ id: `see ${t.id}`, title: short(t) }))), sell] };
  };
  const ask = (t: Thing): Reply => ({ say: `${t.name}: type an amount, ${limits(t)}.`, options: [] });
  const show = async (t: Thing, others = false): Promise<Reply> => {
    await front(t.id);
    const p = t.role === "out" ? t.poster : null, can = t.acts.includes("offer");
    const about = p ? `${p.note}\n${[p.by, p.place].filter(Boolean).join(", ")}\n` : "";
    return { say: `${t.name}. ${about}${line(t)}${t.role === "out" && can ? ` Offer ${limits(t)}. Everyone puts in ${money(t.full.lot.hold)}.` : ""}`, options: [...buttons(t), ...(others ? [all] : [])] };
  };
  const find = (c: Contract, me: string, id: number) => things.load(c, me, id).catch((e: unknown) => { if (e instanceof ChainError && e.failure.code === "reverted") return null; throw e; });

  const offer = async (t: Thing, amount: bigint): Promise<Reply> => {
    const { lot: l } = t.full;
    if (!t.acts.includes("offer")) return show(t);
    await front(t.id);
    if (amount < l.floor || amount > l.hold) return { say: `${t.name} takes ${limits(t)}.`, options: [] };
    if (amount === t.mine) return show(t);
    const name = await timeout(world.name(), 20_000, "");
    const cost = money(tenth(l) < amount ? tenth(l) : amount), hold = money(l.hold);
    return {
      call: await world.seal(t.full, amount, name),
      review: `Offer ${money(amount)} for ${t.name}${name && ` as ${name}`}? ${t.role === "in" ? `Your ${hold} is already in.` : `${hold}${test} goes in now.`} Win: ${money(l.hold - amount)} back. Lose: ${hold} back. Win and never collect: ${cost} gone.${name ? "" : " Add a name: “call me Ana”."}`,
      done: `It’s in. Opens ${inline(l.opensAt, t.now)}.`,
      then: [],
    };
  };

  const act = async (c: Contract, me: string, t: Thing, a: Act): Promise<Reply> => {
    const { id, name, full: { lot: l, offers } } = t, hold = money(l.hold), price = sumOf(t), key = (k: string) => `${id} ${k}`;
    /** "Red guitar: take it back? $400 in test money comes back." */
    const sure = (label: string, then: string) => `${name}: ${/^I /.test(label) ? label : label[0]!.toLowerCase() + label.slice(1)}? ${then}`;
    const over = { tells: key("done"), then: [] };
    await front(id);
    switch (a) {
      case "offer": return ask(t);
      case "takeBack": return { call: takeBackCall(id), review: sure(title[a], `${goes(hold + test, "you")}.`), done: `${isBack(hold)}.`, then: [] };
      case "callOff": return { call: callOffCall(id), review: sure(title[a], `${offers.length ? `${everyone(hold + test, false)}. ` : ""}You can’t undo it.`), done: off, then: [] };
      case "open": case "settle": {
        const best = t.best, some = t.spoiled.size;
        if (a === "open" && some) return { call: t.open!, review: sure(write, `${some} ${wouldnt}.${payday(t)}`), done: "Done.", then: waits(t) ? [] : [{ id: `settle ${id}`, title: title.settle }] };
        const rest = !best || offers.length > 1 ? ` ${everyone(hold + (best ? "" : test), !!best)}${best && some ? `, ${money(tenth(l))} less for ${some} that ${wouldnt}` : ""}.` : "";
        return {
          call: a === "open" ? t.open! : settleCall(id),
          review: sure(title[a], `${best ? `${best.place === t.place ? "You get it" : `${to(t)} gets it`} for ${money(best.amount!)}${test}.` : ""}${rest}`.trim()),
          done: "Done.", tells: key(best ? "sold" : "unsold"), then: [],
          // What happened to this person's own money, read back from the contract.
          after: async () => { const x = await find(c, me, id); return x && x.full.lot.state !== "selling" ? { text: `${name}. ${line(x)}`, options: buttons(x) } : null; },
        };
      }
      case "gotIt": return { call: gotItCall(id), review: sure(title[a], `${sellers(price + test)}.`), done: "Paid. Enjoy it.", ...over };
      case "noShow": return { call: noShowCall(id), review: sure(title[a], `No answer by ${inline(t.now + ANSWER, t.now)}: ${split(t, test)}`), done: "I’ll ask them.", tells: key("missed"), then: [] };
      case "object": return { call: objectCall(id), review: sure(title[a], `${goes(price + test, "you")}.`), done: `${isBack(price)}.`, ...over };
      case "finish": {
        const missed = l.state === "missed", mine = missed ? (t.won ? l.price - missCost(l) : missCost(l)) : t.won ? l.price : 0n;
        return { call: finishCall(id), review: sure(title[a], missed ? split(t, test) : `${goes(price + test, buyer(t))}.`), done: mine > 0n ? `${yours(money(mine))}.` : "Done.", ...over };
      }
      case "payBack": return { call: payBackCall(id), review: sure(title[a], `10 at a time,${test}.`), done: "Done.", then: [] };
    }
  };

  const press = async (c: Contract, me: string, option: Option): Promise<Reply> => {
    const [a, n] = option.id.split(" ") as [string, string?];
    if (a === sell.id) return { say: `It needs a photo: ${APP_URL}#new`, options: [], page: `${APP_URL}#new` };
    const t = a !== all.id && n ? await find(c, me, Number(n)) : null;
    if (!t) return list(await things.look(c, me));
    return t.acts.includes(a as Act) ? act(c, me, t, a as Act) : show(t); // an old button opens the thing as it is now
  };

  return {
    words,
    async look(c, me) {
      const k = await things.look(c, me), { say, options } = list(k);
      return [{ source: HOME.source, name: HOME.name, events: everything(k).flatMap(news), options: [], opening: { text: say, options }, checks: true }];
    },
    act: (c, me, _room, option) => press(c, me, option),
    async read(c, me, _room, text) {
      const said = text.replace(/\u00a0/g, " ").trim(), low = said.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[.!?]+$/, "");
      const linked = /#lot=(\d{1,9})\b/.exec(said)?.[1] ?? /^(?:#|no\.? |number )(\d{1,9})$/.exec(low)?.[1];
      if (linked) { const t = await find(c, me, Number(linked)); return t ? show(t) : { say: "Nothing has that number.", options: [] }; }
      const called = /^(?:call me|my name is|my name's)\s+(.+)$/i.exec(said)?.[1];
      if (called) { await world.setName(called); return { say: `Hello, ${tidy(called, NAME_MAX)}. Your offer?`, options: [] }; }
      if (/^(?:thanks|thank you|thx|ok|okay|great|cool|good|bye)\b/.test(low)) return { say: "Any time.", options: [] };
      const k = await things.look(c, me), mine = everything(k), on = await inFront();
      if (/^(?:hi|hello|hey|help|menu|list|start|back)\b/.test(low) || low === all.title.toLowerCase()) return list(k);
      if (/^(?:sell|put up)\b/.test(low)) return press(c, me, sell);
      const t = on === null ? null : mine.find((x) => x.id === on) ?? (await find(c, me, on)), known = t ? [t, ...mine.filter((x) => x !== t)] : mine;
      const named = (s: string) => { const w = s.replace(/^(?:the|my) /, ""); return w.length < 3 ? [] : known.filter((x) => { const n = x.name.toLowerCase(); return n.includes(w) || w.includes(n); }); };
      // "240", "$240", "offer 240 for the guitar"
      const m = /^(?:i(?:'d|'ll| would)? (?:offer|give|pay)|(?:my )?offer(?: is)?|how about|make it|(?:change|raise|lower) (?:it )?to)?\s*(\$?\s*[\d.,]*\d)\s*(?:dollars|cash|usd|bucks)?(?:\s+(?:for|on)\s+(.+))?$/.exec(low);
      const amount = m ? parseCash(m[1]!) : null;
      const open = known.filter((x) => x.acts.includes("offer"));
      if (amount !== null) {
        const about = m![2] ? named(m![2]) : t && (open.includes(t) || !open.length) ? [t] : open;
        if (about.length === 1) return offer(about[0]!, amount);
        const which = about.filter((x) => x.acts.includes("offer"));
        return which.length ? { say: "Which one?", options: which.slice(0, MOST).map((x) => ({ id: `see ${x.id}`, title: x.name })) } : list(k);
      }
      if (t && t.full.lot.state === "selling" && t.now < t.full.lot.opensAt && /\b(best|highest|top|winning|leading|how much|amounts?|numbers?)\b/.test(low)) return { say: `Nobody can see inside until ${inline(t.full.lot.opensAt, t.now)}.`, options: [] };
      // A button's own words, for the thing in front first.
      for (const x of known) { const o = pick(said, buttons(x)); if (o) return press(c, me, o); }
      const hit = named(low);
      if (hit.length === 1 || (hit[0] && hit[0].name.toLowerCase() === low)) return show(hit[0]!, mine.length > 1);
      if (hit.length > 1) return list({ ...k, selling: hit, wanting: [] });
      if (t && going(t)) return t.acts.includes("offer") && t.role === "out" ? ask(t) : show(t);
      return list(k);
    },
  };
}

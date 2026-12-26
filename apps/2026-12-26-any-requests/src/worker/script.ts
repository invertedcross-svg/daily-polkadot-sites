// What the chat says and offers. One room does it all: back a song, take the money off, say it wasn't
// that song, and for the player: start the next one, collect, close. script.look() is a pure reading
// of the contract, because it runs every 15 seconds and before every answer.

import type { Contract } from "../chain/ports.ts";
import { backCall, backedIn, closeCall, nightsOf, notPlayedCall, readBackers, readHeld, readTonight, settleCall, startCall, takeOffCall, type Held, type Tonight } from "../chain/requests.ts";
import { due, inLine, placeWith, WINDOW, type Stop } from "../domain/night.ts";
import { readAsk } from "../domain/request.ts";
import { clock, money, names, ordinal, trouble } from "../domain/words.ts";
import { LABEL } from "../site.ts";
import type { Happening, Reply, RoomView, Script, Words } from "./bot.ts";
import type { Option } from "./text.ts";

export const HOME: { source: string; name: string; acts: boolean } = { source: `${LABEL}/home`, name: "Any Requests", acts: true };

export interface Status { signedIn: boolean; account: boolean; rooms: number; problem: string | null; build: string; app: string }
export const homeWords = {
  hello: "Hi. Scan the sign on a piano once, then ask for songs from here.",
  updated: (build: string) => `Updated (${build}).`,
  status: (x: Status) => `${x.signedIn ? "Signed in" : x.account ? "Reading only" : "No account yet"}. Build ${x.build}, ${x.app}.${x.problem ? ` Last problem: ${x.problem}.` : ""}`,
};

const words: Words = {
  ask: "Reply with a number:",
  yes: "Yes",
  no: "No",
  dropped: "OK, nothing sent.",
  sending: "Approve it in the app.",
  expired: "That’s over. Here’s what you can do now:",
  busy: "Still waiting for the last one.",
  offline: "I can’t reach the line. Try again in a minute.",
  noAccount: "Open the page and sign in first.",
  failure: trouble,
};

/** What the page and the chat both keep: whose nights to look for, and the name on the money. */
export interface Kept { players(): Promise<string[]>; name(): Promise<string> }

interface Scene { n: Tonight; player: boolean; held: Held[]; over: boolean; now: number }

/** The night this person means: their own at the piano, or the newest of a player they have been to. */
async function scene(c: Contract, me: string, kept: Kept): Promise<{ at: Scene | null; before: boolean }> {
  const now = c.now();
  const see = async (id: number): Promise<Scene> => {
    const [n, held] = await Promise.all([readTonight(c, id), readHeld(c, id, me)]);
    return { n, held, player: n.player === me, over: now >= n.closesAt, now };
  };
  const [own] = await nightsOf(c, me, 1);
  const mine = own ? await see(own) : null;
  if (mine && (!mine.over || due(mine.n.stops, now + WINDOW, mine.n.closesAt).played.length > 0)) return { at: mine, before: false };
  const backed = await backedIn(c, me, 2);
  const seen = await Promise.all(backed.map(see));
  const players = [...new Set([...await kept.players(), ...seen.map((x) => x.n.player)])].slice(0, 4);
  const newest = (await Promise.all(players.map((p) => nightsOf(c, p, 1)))).flat().filter((id) => !backed.includes(id));
  const all = [...seen, ...await Promise.all(newest.map(see))];
  const at = all.find((x) => !x.over && x.held.length > 0) ?? all.filter((x) => !x.over).sort((a, b) => b.n.openedAt - a.n.openedAt)[0] ?? seen[0] ?? mine;
  return { at, before: at !== null && seen.some((x) => x.n.player === at.n.player && x.n.id !== at.n.id) };
}

const title = (n: Tonight, s: Stop | undefined) => (s ? n.songs[s.song] ?? "" : "");
const mineOf = ({ n, held }: Scene) => held.flatMap((x) => { const stop = n.stops[x.pile]; return stop ? [{ ...x, stop }] : []; });
const owed = (x: { stop: Stop; returned: boolean }, over: boolean) => !x.returned && (x.stop.state === "returned" || (x.stop.state === "waiting" && over));

function guestView(at: Scene, before: boolean): { events: Happening[]; options: Option[] } {
  const { n, over, now } = at, mine = mineOf(at), e: Happening[] = [], o: Option[] = [];
  const key = (what: string, pile: number | string = "") => `${what}:${n.id}:${pile}`;
  if (!over && mine.length === 0) e.push({ key: key("on"), text: `${n.name} is on at ${n.place} until ${clock(n.closesAt)}. Type a song and a price: “${n.songs[0] ?? "At Last"} 2”`, catchUp: true, ...(before ? { notify: `${n.name} is on until ${clock(n.closesAt)}. Any requests?` } : {}) });
  for (const x of mine) {
    const t = title(n, x.stop), m = money(x.amount), p = x.pile;
    if (x.stop.startedAt > 0) e.push({ key: key("start", p), text: `${n.name} is starting ${t}. Your ${m} is paid at ${clock(x.stop.startedAt + WINDOW)}.`, catchUp: now < x.stop.startedAt + WINDOW, notify: `${n.name} is starting ${t}` });
    if (x.stop.state === "returned") e.push({ key: key("wrong", p), text: x.returned ? `It wasn’t ${t}, so your ${m} is back.` : `It wasn’t ${t}. Your ${m} is yours again.`, catchUp: true });
    if (over && x.stop.state === "waiting") e.push(x.returned
      ? { key: key("back", p), text: `${t} wasn’t played by ${clock(n.closesAt)}, so your ${m} is back.`, catchUp: true, notify: `Your ${m} for ${t} is back` }
      : { key: key("over", p), text: `${t} wasn’t played by ${clock(n.closesAt)}. Your ${m} is yours again.`, catchUp: true, notify: `${t} wasn’t played. Your ${m} is yours again` });
    if (owed(x, over)) o.push({ id: `take:${n.id}:${p}`, title: `Take ${m} back` });
    else if (!over && x.stop.state === "waiting") o.push({ id: `off:${n.id}:${p}`, title: `Take ${m} off ${t}` });
    if (x.stop.state === "started" && !x.against && now < x.stop.startedAt + WINDOW) o.push({ id: `wrong:${n.id}:${p}`, title: `That wasn’t ${t}` });
  }
  // Someone's money went past theirs. Told once for each place their song drops to.
  const line = over ? [] : inLine(n.stops);
  for (const x of mine) {
    const place = line.findIndex((s) => s.pile === x.pile), passer = line.slice(0, Math.max(0, place)).filter((s) => s.at > x.stop.at).sort((a, b) => b.at - a.at)[0];
    if (passer) e.push({ key: key("passed", `${x.pile}:${x.stop.total}:${place}`), text: `${title(n, passer)} has ${money(passer.total)} now, so ${title(n, x.stop)} is ${ordinal(place)}.`, catchUp: false, notify: `${title(n, x.stop)} is ${ordinal(place)} now` });
  }
  if (!over) o.unshift({ id: `line:${n.id}`, title: "See the line" }, { id: `songs:${n.id}`, title: `What can ${n.name} play?` });
  return { events: e, options: o };
}

function playerView(at: Scene): { events: Happening[]; options: Option[] } {
  const { n, over, now } = at, e: Happening[] = [], o: Option[] = [];
  const next = inLine(n.stops)[0], d = due(n.stops, now, n.closesAt);
  if (!over) {
    e.push({ key: `open:${n.id}`, text: `You’re open until ${clock(n.closesAt)}.`, catchUp: true });
    if (next) { e.push({ key: `next:${n.id}:${next.pile}`, text: `Next is ${title(n, next)}, ${money(next.total)}.`, catchUp: false }); o.push({ id: `start:${n.id}:${next.pile}`, title: `Start ${title(n, next)}` }); }
    o.push({ id: `line:${n.id}`, title: "See the line" });
  }
  for (const s of n.stops) if (s.state === "returned") e.push({ key: `undone:${n.id}:${s.pile}`, text: `Most of the money said that wasn’t ${title(n, s)}, so ${money(s.total)} went back.`, catchUp: true });
  if (over) e.push({ key: `end:${n.id}`, text: d.earned > 0n ? `That’s the night. ${money(d.earned)} is yours to collect.` : "That’s the night.", catchUp: true });
  if (d.earned > 0n || (over && d.unplayed.length > 0)) o.push({ id: `settle:${n.id}`, title: d.earned > 0n ? `Collect ${money(d.earned)}` : "Send the rest back" });
  if (!over) o.push({ id: `close:${n.id}`, title: "Close the night" });
  return { events: e, options: o };
}

function sayLine(n: Tonight, now: number): string {
  if (now >= n.closesAt) return `${n.name} has finished.`;
  const line = inLine(n.stops);
  if (line.length === 0) return "No songs yet. A dollar puts yours first.";
  return `${line.slice(0, 8).map((s, i) => `${ordinal(i)}: ${title(n, s)}, ${money(s.total)}`).join("\n")}${line.length > 8 ? `\nand ${line.length - 8} more` : ""}`;
}

export function makeScript(kept: Kept): Script {
  return {
    words,
    async look(c, me): Promise<RoomView[]> {
      const { at, before } = await scene(c, me, kept);
      const view = at === null ? { events: [], options: [] } : at.player ? playerView(at) : guestView(at, before);
      return [{ source: HOME.source, name: HOME.name, ...view }];
    },
    async act(c, me, _room, option): Promise<Reply> {
      const [what, idText, pileText] = option.id.split(":"), id = Number(idText), pile = Number(pileText);
      const n = await readTonight(c, id), s = n.stops[pile], t = title(n, s);
      const held = Number.isInteger(pile) ? (await readHeld(c, id, me)).find((x) => x.pile === pile) : undefined;
      const m = money(held?.amount ?? 0n);
      switch (what) {
        case "songs": return { say: `${n.songs.slice(0, 60).join(", ")}${n.songs.length > 60 ? ` and ${n.songs.length - 60} more` : ""}.` };
        case "off": return { call: takeOffCall(id, pile), review: `Take your ${m} off ${t}?`, done: `Done. Your ${m} is back.` };
        case "take": return { call: takeOffCall(id, pile), review: `Take your ${m} back?`, done: `Done. Your ${m} is back.`, tells: `back:${id}:${pile}` };
        case "wrong": return { call: notPlayedCall(id, pile), review: `Say it wasn’t ${t}? If most of the ${money(s?.total ?? 0n)} agrees, it goes back, and you’re out for tonight.`, done: "Said." };
        case "start": return { call: startCall(id, pile), done: `${t} it is, from ${names((await readBackers(c, id, pile)).map((x) => x.name))}. ${money(s?.total ?? 0n)} is yours in 10 minutes.` };
        case "settle": {
          const d = due(n.stops, c.now(), n.closesAt), back = d.unplayed.reduce((x, p) => x + (n.stops[p]?.total ?? 0n), 0n);
          return { call: settleCall(id, d.played, d.unplayed), review: `${d.earned > 0n ? `Collect ${money(d.earned)}` : "Finish"}${back > 0n ? `, and send ${money(back)} back to the room` : ""}?`, done: d.earned > 0n ? `${money(d.earned)} is yours.` : "It’s all back." };
        }
        case "close": return { call: closeCall(id), review: "Close the night? Songs still waiting go back.", done: "Closed. Thanks for playing.", tells: `end:${id}` };
        default: return { say: sayLine(n, c.now()) };
      }
    },
    async read(c, me, _room, text): Promise<Reply> {
      if (/^\s*(thanks|thank you|thx|cheers|great|ok|okay|nice|lovely)\b/i.test(text)) return { say: "Enjoy it." };
      const { at } = await scene(c, me, kept);
      if (!at || (at.over && !at.player)) return { say: "Nobody you know is playing. Scan the sign on a piano." };
      const { n } = at;
      if (at.player) return { say: "Pick from the list. Your guests type the songs." };
      const a = readAsk(text, n.songs);
      if (a.song === null) {
        const like = a.near.map((i) => n.songs[i]!);
        return { say: like.length ? `Did you mean ${like.length === 1 ? like[0] : `${like.slice(0, -1).join(", ")} or ${like.at(-1)}`}? Type “${like[0]} ${a.amount ? money(a.amount).slice(1) : 2}”.` : `${a.title ? `“${a.title.slice(0, 40)}”` : "That"} isn’t on ${n.name}’s list. Ask for it free on the page.` };
      }
      const t = n.songs[a.song]!, line = inLine(n.stops);
      if (a.amount === null || a.amount === 0n) return { say: `${t} has ${money(line.find((x) => x.song === a.song)?.total ?? 0n)}. Add a price: “${t} 2”.` };
      const then = placeWith(line, a.song, a.amount);
      return {
        call: backCall(c, n.id, a.song, a.amount, await kept.name()),
        review: `Put ${money(a.amount)} on ${t}? That makes it ${ordinal(then.place)}, with ${money(then.total)}. Not played by ${clock(n.closesAt)}, it comes back.`,
        done: `Your ${money(a.amount)} is on ${t}. It’s ${ordinal(then.place)} in line.`,
      };
    },
  };
}

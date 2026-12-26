// What the chat says. Each teacher a person has classes with gets a room, and so does a teacher's own
// page. look() only reads: it runs every 15 seconds and before every answer.

import type { Failure } from "../chain/errors.ts";
import { buyCall, classesOf, guestsOf, hereCall, packsBy, packsWith, readTeacher, takeBackCall, teacherOf } from "../chain/nineleft.ts";
import type { Contract } from "../chain/ports.ts";
import { door, DOOR, left, nextClass, nextPart, quote, still, until, type Pack, type Teacher } from "../domain/pack.ts";
import { date, day, time, when, word } from "../domain/words.ts";
import { LABEL, WEB_URL } from "../site.ts";
import { many, trouble, usd } from "../ui/lines.ts";
import type { Happening, Reply, RoomView, Script, Words } from "./bot.ts";
import type { Option } from "./text.ts";

/** The product's own room. It comes first, because "Proceed in chat" opens the first room it finds. */
export const HOME: { source: string; name: string; acts: boolean } = { source: `${LABEL}/home`, name: "Nine Left", acts: false };

export interface Status { signedIn: boolean; account: boolean; rooms: number; problem: string | null; build: string; app: string }
export const homeWords = {
  hello: "Each teacher you have classes with gets a room here. Type “here” in it when you’re in the class.",
  updated: (build: string) => `Updated: ${build}`,
  status: (s: Status) => `${s.signedIn ? "Signed in" : s.account ? "Reading only" : "Not signed in"}, ${many(s.rooms, "room")}, ${s.build}, ${s.app}${s.problem ? `, last problem: ${s.problem}` : ""}`,
};

const words: Words = {
  ask: "Reply with a number:",
  yes: "Yes",
  no: "No",
  dropped: "All right, nothing was sent.",
  sending: "Say yes in the app.",
  expired: "That’s no longer open.",
  busy: "One thing at a time: the last one is still waiting.",
  offline: "No answer from the network. Try again in a minute.",
  noAccount: "Open the page and sign in first.",
  failure: (f: Failure, sent) => trouble(f, sent),
};

interface Around { t: Teacher; pack: Pack | null; now: number; next: ReturnType<typeof nextClass>; inside: boolean }
const idOf = (room: RoomView): number => Number(room.source.split("-").at(-1));

async function around(c: Contract, me: string, id: number): Promise<Around> {
  const now = c.now();
  const [t, classes, packs] = await Promise.all([readTeacher(c, id), classesOf(c, id, now), packsBy(c, me)]);
  const next = nextClass(classes, now);
  const inside = !!next && next.came > 0 && (await guestsOf(c, next.id)).some((g) => g.who === me);
  return { t, now, next, inside, pack: packs.find((p) => p.teacher === id) ?? null };
}
const isOpen = (p: Pack | null): p is Pack & { state: "open" } => p?.state === "open";

function studentRoom({ t, pack: p, now, next, inside }: Around): RoomView {
  const events: Happening[] = [], options: Option[] = [];
  const mine = isOpen(p) ? p : null, q = mine && quote(mine, t, now);
  if (p) events.push({ key: `bought-${p.id}`, catchUp: mine !== null && p.taken === 0, text: `${word(p.count)} classes with ${t.name}, and all ${usd(p.price)} still yours. Type “here” when you’re in the room.` });
  if (t.awayTo > now) events.push({ key: `away-${t.awayFrom}`, catchUp: false, text: `${t.name} is away ${date(t.zone, t.awayFrom)} to ${date(t.zone, t.awayTo - 86_400)}. Your classes last that much longer.` });
  if (mine && q?.full) {
    options.push({ id: "back", title: `Take ${usd(q.back)} back` });
    events.push({ key: `quiet-${mine.id}`, catchUp: true, text: `${q.why === "stopped" ? `${t.name} has stopped.` : `${t.name} has taught nobody for three weeks.`} Your ${usd(q.back)} can come back.`, notify: `Nine Left: your ${usd(q.back)} from ${t.name} can come back` });
  } else if (mine && next && !inside) {
    const place = `${t.what} with ${t.name}, ${time(t.zone, next.start)}, ${t.place}.`;
    const d = door(next, t, now);
    if (d === "soon" && next.start - now <= 3600) events.push({ key: `hour-${next.id}`, catchUp: false, text: `${place} The door opens at ${time(t.zone, next.start - DOOR)}.`, notify: `Nine Left: ${place}` });
    if (d === "open") {
      options.push({ id: "here", title: `I’m here, ${usd(nextPart(mine))} to ${t.name}` });
      events.push({ key: `door-${next.id}`, catchUp: true, text: `${place} The door is open.` });
    }
  } else if (!mine && next && t.stoppedAt === 0) options.push({ id: "buy", title: `Buy ${word(t.terms.count).toLowerCase()}, ${usd(t.terms.price)}` });
  return { source: `${LABEL}/with-${t.id}`, name: `${t.what} with ${t.name}`, events, options };
}

async function teacherRoom(c: Contract, t: Teacher): Promise<RoomView> {
  const now = c.now(), events: Happening[] = [];
  const [packs, recent] = await Promise.all([packsWith(c, t.id, 10), classesOf(c, t.id, now - 43_200)]);
  for (const p of [...packs].reverse()) events.push({ key: `pack-${p.id}`, catchUp: false, text: `${p.name} paid ${usd(p.price)} ahead for ${many(p.count, "class", "classes")}. It’s set aside for you.`, notify: `Nine Left: ${p.name} paid ${usd(p.price)} ahead` });
  for (const x of recent) if (until(x) <= now && x.came > 0) events.push({ key: `over-${x.id}`, catchUp: true, text: `${many(x.came, "person", "people")} came, and ${usd(x.paid)} is yours. ${usd(t.aside)} is still set aside.` });
  return { source: `${LABEL}/with-${t.id}`, name: `Your ${t.what.toLowerCase()} classes`, events, options: [] };
}

export function makeScript(deps: { name(): Promise<string> }): Script {
  const enter = ({ t, pack: p, now, next, inside }: Around): Reply => {
    if (!isOpen(p)) return { say: `You have no classes left with ${t.name}.` };
    if (inside) return { say: "You’re already in." };
    if (!next) return { say: `${t.name} hasn’t set a next class.` };
    const d = door(next, t, now), at = `${when(t.zone, next.start, now)}, ${time(t.zone, next.start)}`;
    if (d === "soon") return { say: `No class on now. The next is ${at}, and the door opens at ${time(t.zone, next.start - DOOR)}.` };
    if (d === "full") return { say: `The room is full: ${next.came} of ${next.mats} are in.` };
    const part = nextPart(p), n = left(p) - 1;
    return { call: hereCall(next.id), review: `In the ${time(t.zone, next.start)} class? ${usd(part)} goes to ${t.name}, and that can’t be undone.`, done: `You’re in. ${usd(part)} went to ${t.name}. ${n === 0 ? "That was your last one." : `${word(n)} left, ${usd(still(p) - part)} still yours.`}` };
  };
  const leave = ({ t, pack: p, now }: Around): Reply => {
    if (!isOpen(p)) return { say: `You have no classes left with ${t.name}.` };
    const q = quote(p, t, now);
    return { call: takeBackCall(p.id), review: q.full ? `Take ${usd(q.back)} back? That closes these classes.` : `Stop here and take ${usd(q.back)} back?${q.toTeacher > 0n ? ` ${p.taken === 1 ? "The class you took counts" : `The ${p.taken} classes you took count`} at ${usd(p.single)}${p.taken === 1 ? "" : " each"}, so ${usd(q.toTeacher)} more goes to ${t.name}.` : ""}`, done: `${usd(q.back)} is back in your account.` };
  };
  const buy = async ({ t, pack: p }: Around): Promise<Reply> => {
    if (isOpen(p)) return { say: `You still have ${left(p)} with ${t.name}.` };
    const name = (await deps.name()) || p?.name;
    if (!name) return { say: `Buy the first ones on the page, so ${t.name} gets your name: ${WEB_URL}#with=${t.id}` };
    return { call: buyCall(t, name), review: `${word(t.terms.count)} classes with ${t.name} for ${usd(t.terms.price)} in test money? It waits in a contract, not with ${t.name}.`, done: `${word(t.terms.count)} left, ${usd(t.terms.price)} still yours.` };
  };
  return {
    words,
    async look(c, me) {
      const [taught, packs] = await Promise.all([teacherOf(c, me), packsBy(c, me, 20)]);
      const ids = [...new Set(packs.map((p) => p.teacher))].filter((id) => id !== taught).slice(0, 4);
      return [...(taught ? [await teacherRoom(c, await readTeacher(c, taught))] : []), ...await Promise.all(ids.map(async (id) => studentRoom(await around(c, me, id))))];
    },
    async act(c, me, room, option) {
      const a = await around(c, me, idOf(room));
      return option.id === "here" ? enter(a) : option.id === "back" ? leave(a) : buy(a);
    },
    async read(c, me, room, text) {
      const a = await around(c, me, idOf(room)), { t, pack: p } = a, s = text.toLowerCase().replace(/[^a-z ]/g, "").trim();
      if (t.who === me) {
        if (/\b(who|here|names)\b/.test(s)) return { say: a.next && a.next.came > 0 ? `${a.next.came} here: ${(await guestsOf(c, a.next.id)).map((g) => g.name).join(", ")}.` : "Nobody yet." };
        if (/\b(money|aside|paid)\b/.test(s)) return { say: `${usd(t.aside)} set aside, ${usd(t.earned)} already yours.` };
        return { say: "Type “who” for the room, or “money” for what’s set aside." };
      }
      if (/^(im |i am )?(here|in)\b/.test(s)) return enter(a);
      if (/\b(leave|stop|refund|take back)\b/.test(s)) return leave(a);
      if (/\bbuy\b/.test(s)) return buy(a);
      if (/\b(left|many|when|next)\b/.test(s)) return { say: `${isOpen(p) ? `${word(left(p))} left, ${usd(still(p))} still yours.` : "None left."} ${a.next ? `Next class: ${day(t.zone, a.next.start)}, ${time(t.zone, a.next.start)}.` : "No next class yet."}` };
      return { say: "Type “here” when you’re in the room, “left” for what’s still yours, or “leave” to stop." };
    },
  };
}

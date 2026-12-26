// The one typed file between the product and its contract: the calls and the CASH each takes, the
// views decoded into domain types, the same rules for the fake, and the live signals.

import { AWAY_GAP, AWAY_MAX, awayOver, badTerms, DAY, DOOR, due, ends, quote, until, type Class, type Pack, type Teacher, type Terms } from "../domain/pack.ts";
import { ChainError } from "./errors.ts";
import type { Ctx, Rules } from "./fake.ts";
import type { Call, Contract } from "./ports.ts";
import type { SignalCodec } from "./statements.ts";

// ---------------------------------------------------------------- calls

export interface About { name: string; what: string; place: string; zone: string }
export const startCall = (a: About, terms: Terms): Call => ({ fn: "start", args: [a.name, a.what, a.place, a.zone, terms] });
export const termsCall = (terms: Terms): Call => ({ fn: "terms", args: [terms] });
export const addCall = (starts: readonly number[], minutes: number): Call => ({ fn: "add", args: [starts.map(BigInt), minutes] });
export const callOffCall = (id: number): Call => ({ fn: "callOff", args: [id] });
export const awayCall = (from: number, to: number): Call => ({ fn: "away", args: [BigInt(from), BigInt(to)] });
export const stopCall = (): Call => ({ fn: "stop", args: [] });
export const buyCall = (t: Teacher, name: string): Call => ({ fn: "buy", args: [t.id, name, t.terms.count, t.terms.price], takes: t.terms.price });
export const hereCall = (id: number): Call => ({ fn: "here", args: [id] });
export const walkInCall = (id: number, name: string, single: bigint): Call => ({ fn: "walkIn", args: [id, name, single], takes: single });
export const takeBackCall = (id: number): Call => ({ fn: "takeBack", args: [id] });

// ---------------------------------------------------------------- views

type Raw = Record<string, unknown>;
const low = (x: unknown): string => String(x).toLowerCase();
const terms = (r: Raw): Terms => ({ count: Number(r.count), mats: Number(r.mats), price: r.price as bigint, single: r.single as bigint });
const teacher = (id: number, r: Raw): Teacher => ({
  id, who: low(r.who), terms: terms(r.terms as Raw), name: String(r.name), what: String(r.what), place: String(r.place), zone: String(r.zone),
  lastTaught: Number(r.lastTaught), awayFrom: Number(r.awayFrom), awayTo: Number(r.awayTo), awayAll: Number(r.awayAll), stoppedAt: Number(r.stoppedAt),
  open: Number(r.open), aside: r.aside as bigint, earned: r.earned as bigint,
});
const lesson = (id: number, r: Raw): Class => ({ id, teacher: Number(r.teacher), start: Number(r.start), minutes: Number(r.minutes_), mats: Number(r.mats), came: Number(r.came), off: Boolean(r.off), paid: r.paid as bigint });
const STATES = ["open", "open", "used", "back"] as const;
const pack = (id: number, r: Raw): Pack => ({
  id, teacher: Number(r.teacher), who: low(r.who), name: String(r.name), count: Number(r.count), taken: Number(r.taken), state: STATES[Number(r.state)] ?? "back",
  boughtAt: Number(r.boughtAt), awayBefore: Number(r.awayBefore), price: r.price as bigint, single: r.single as bigint, back: r.back as bigint,
});
export interface Guest { who: string; name: string; at: number; pack: number }

export const readTeacher = async (c: Contract, id: number): Promise<Teacher> => teacher(id, await c.read<Raw>("teacher", [id]));
export const teacherOf = async (c: Contract, who: string): Promise<number> => Number(await c.read<number>("teacherOf", [who]));
/** Classes that are not over. */
export async function classesOf(c: Contract, id: number, after: number, max = 30): Promise<Class[]> {
  const [ids, list] = await c.read<[number[], Raw[]]>("classesOf", [id, BigInt(after), BigInt(max)]);
  return list.map((r, i) => lesson(Number(ids[i]), r)).sort((a, b) => a.start - b.start);
}
export const guestsOf = async (c: Contract, id: number): Promise<Guest[]> => (await c.read<Raw[]>("guests", [id])).map((g) => ({ who: low(g.who), name: String(g.name), at: Number(g.at), pack: Number(g.pack) }));
const page = (fn: string) => async (c: Contract, key: string | number, max = 20): Promise<Pack[]> => {
  const [ids, list] = await c.read<[number[], Raw[]]>(fn, [key, 0n, BigInt(max)]);
  return list.map((r, i) => pack(Number(ids[i]), r));
};
/** Newest first. */
export const packsWith = page("packsWith");
export const packsBy = page("packsBy");

// ---------------------------------------------------------------- the same rules for the fake

interface World extends Raw { teachers: Teacher[]; classes: Class[]; packs: Pack[]; guests: Guest[][] }
export type Hall = World;
const raw = {
  teacher: (t: Teacher): Raw => ({ ...t }),
  class: (c: Class): Raw => ({ ...c, minutes_: c.minutes }),
  pack: (p: Pack): Raw => ({ ...p, state: { open: 1, used: 2, back: 3 }[p.state] }),
};
const text = (s: unknown, max: number, ctx: Ctx): string => { const n = new TextEncoder().encode(String(s)).length; return n === 0 || n > max ? ctx.fail("BadText") : String(s); };
const openOf = (s: World, t: number, who: string): Pack | null => s.packs.find((p) => p.teacher === t && p.who === who && p.state === "open") ?? null;
function mine(s: World, ctx: Ctx): Teacher {
  const t = s.teachers.filter((x) => x.who === ctx.me).at(-1) ?? ctx.fail("NotTeaching");
  return t.stoppedAt ? ctx.fail("HasStopped") : t;
}
const find = <T>(list: T[], id: unknown, error: string, ctx: Ctx): T => list[Number(id) - 1] ?? ctx.fail(error);
function enter(s: World, c: Class, name: string, packId: number, ctx: Ctx): Teacher {
  const t = s.teachers[c.teacher - 1]!, inside = s.guests[c.id - 1]!;
  if (t.stoppedAt) ctx.fail("HasStopped");
  if (c.off) ctx.fail("ClassOff");
  if (ctx.now + DOOR < c.start || ctx.now >= until(c)) ctx.fail("DoorShut");
  if (inside.some((g) => g.who === ctx.me)) ctx.fail("AlreadyIn");
  if (c.came >= c.mats) ctx.fail("Full");
  c.came += 1;
  t.lastTaught = Math.max(t.lastTaught, c.start);
  inside.push({ who: ctx.me, name, at: ctx.now, pack: packId });
  return t;
}
const gone = (name: string): never => { throw new ChainError({ code: "reverted", name, args: [] }); };
const newest = (list: Pack[], skip: unknown, max: unknown): [number[], Raw[]] => {
  const some = [...list].reverse().slice(Number(skip), Number(skip) + Number(max));
  return [some.map((p) => p.id), some.map(raw.pack)];
};

export const rules: Rules<World> = {
  initial: () => ({ teachers: [], classes: [], packs: [], guests: [] }),
  views: {
    teacherCount: (s) => BigInt(s.teachers.length),
    teacher: (s, [id]) => raw.teacher(s.teachers[Number(id) - 1] ?? gone("NoSuchTeacher")),
    teacherOf: (s, [who]) => s.teachers.filter((t) => t.who === low(who)).at(-1)?.id ?? 0,
    classesOf: (s, [id, after, max]) => { const l = s.classes.filter((c) => c.teacher === Number(id) && until(c) > Number(after)).slice(0, Number(max)); return [l.map((c) => c.id), l.map(raw.class)]; },
    guests: (s, [id]) => s.guests[Number(id) - 1] ?? [],
    packsWith: (s, [id, skip, max]) => newest(s.packs.filter((p) => p.teacher === Number(id)), skip, max),
    packsBy: (s, [who, skip, max]) => newest(s.packs.filter((p) => p.who === low(who)), skip, max),
  },
  calls: {
    start: (s, [name, what, place, zone, x], ctx) => {
      if (s.teachers.some((t) => t.who === ctx.me && !t.stoppedAt)) ctx.fail("AlreadyTeaching");
      const about = { name: text(name, 40, ctx), what: text(what, 40, ctx), place: text(place, 60, ctx), zone: text(zone, 40, ctx) };
      if (badTerms(x as Terms)) ctx.fail("BadTerms");
      s.teachers.push({ id: s.teachers.length + 1, who: ctx.me, terms: x as Terms, ...about, lastTaught: 0, awayFrom: 0, awayTo: 0, awayAll: 0, stoppedAt: 0, open: 0, aside: 0n, earned: 0n });
      ctx.emit("Started", { teacher: s.teachers.length, who: ctx.me });
    },
    terms: (s, [x], ctx) => { const t = mine(s, ctx); if (badTerms(x as Terms)) ctx.fail("BadTerms"); t.terms = x as Terms; ctx.emit("TermsSet", { teacher: t.id }); },
    add: (s, [starts, minutes], ctx) => {
      const t = mine(s, ctx), list = (starts as bigint[]).map(Number), m = Number(minutes);
      if (list.length === 0 || list.length > 30 || m < 10 || m > 600 || list.some((x) => x <= ctx.now || x > ctx.now + 366 * DAY)) ctx.fail("BadTime");
      for (const start of list) { s.classes.push({ id: s.classes.length + 1, teacher: t.id, start, minutes: m, mats: t.terms.mats, came: 0, off: false, paid: 0n }); s.guests.push([]); }
      ctx.emit("Added", { teacher: t.id });
    },
    callOff: (s, [id], ctx) => {
      const t = mine(s, ctx), c = find(s.classes, id, "NoSuchClass", ctx);
      if (c.teacher !== t.id) ctx.fail("NotYours");
      if (c.came || c.off) ctx.fail("Closed");
      c.off = true;
      ctx.emit("CalledOff", { class: c.id });
    },
    away: (s, [a, b], ctx) => {
      const t = mine(s, ctx), from = Number(a), to = Number(b);
      if (from <= ctx.now || to <= from || to - from > AWAY_MAX || from > ctx.now + 180 * DAY) ctx.fail("BadTime");
      if (t.awayFrom > ctx.now) t.awayAll -= t.awayTo - t.awayFrom;
      else if (t.awayTo && from < t.awayTo + AWAY_GAP) ctx.fail("TooSoon");
      Object.assign(t, { awayFrom: from, awayTo: to, awayAll: t.awayAll + to - from });
      ctx.emit("Away", { teacher: t.id, from, to });
    },
    stop: (s, _a, ctx) => { const t = mine(s, ctx); t.stoppedAt = ctx.now; ctx.emit("Stopped", { teacher: t.id }); },
    buy: (s, [id, name, count, price], ctx) => {
      const t = find(s.teachers, id, "NoSuchTeacher", ctx);
      if (t.stoppedAt) ctx.fail("HasStopped");
      const n = text(name, 24, ctx);
      if (t.terms.count !== Number(count) || t.terms.price !== price) ctx.fail("TermsChanged");
      if (openOf(s, t.id, ctx.me)) ctx.fail("AlreadyOpen");
      ctx.pull(t.terms.price, "NoCash");
      const p: Pack = { id: s.packs.length + 1, teacher: t.id, who: ctx.me, name: n, count: t.terms.count, taken: 0, state: "open", boughtAt: ctx.now, awayBefore: awayOver(t, ctx.now), price: t.terms.price, single: t.terms.single, back: 0n };
      s.packs.push(p);
      t.open += 1;
      t.aside += p.price;
      ctx.emit("Bought", { pack: p.id, teacher: t.id, who: ctx.me, price: p.price });
    },
    here: (s, [id], ctx) => {
      const c = find(s.classes, id, "NoSuchClass", ctx), p = openOf(s, c.teacher, ctx.me) ?? ctx.fail("NoPack");
      if (ctx.now >= ends(p, s.teachers[c.teacher - 1]!)) ctx.fail("PackEnded");
      const t = enter(s, c, p.name, p.id, ctx), part = due(p, p.taken + 1) - due(p, p.taken);
      p.taken += 1;
      t.aside -= part; t.earned += part; c.paid += part;
      if (p.taken === p.count) { p.state = "used"; t.open -= 1; }
      ctx.pay(t.who, part);
      ctx.emit("Here", { class: c.id, who: ctx.me, pack: p.id, paid: part, left: p.count - p.taken });
    },
    walkIn: (s, [id, name, single], ctx) => {
      const c = find(s.classes, id, "NoSuchClass", ctx), n = text(name, 24, ctx);
      if (s.teachers[c.teacher - 1]!.terms.single !== single) ctx.fail("TermsChanged");
      const t = enter(s, c, n, 0, ctx);
      ctx.pull(single as bigint, "NoCash");
      ctx.pay(t.who, single as bigint);
      t.earned += single as bigint; c.paid += single as bigint;
      ctx.emit("Here", { class: c.id, who: ctx.me, pack: 0, paid: single, left: 0 });
    },
    takeBack: (s, [id], ctx) => {
      const p = find(s.packs, id, "NoSuchPack", ctx), t = s.teachers[p.teacher - 1]!;
      if (p.state !== "open") ctx.fail("Closed");
      if (ctx.me !== p.who && !t.stoppedAt && ctx.now < ends(p, t)) ctx.fail("NotYours");
      const q = quote(p, t, ctx.now);
      p.back = q.back; p.state = "back";
      t.open -= 1; t.aside -= q.back + q.toTeacher; t.earned += q.toTeacher;
      ctx.pay(p.who, q.back);
      ctx.pay(t.who, q.toTeacher);
      ctx.emit("TakenBack", { pack: p.id, who: p.who, back: q.back, toTeacher: q.toTeacher, full: q.full });
    },
  },
};

// ---------------------------------------------------------------- live signals

/** Said by phones that are open now. None of it moves money: the contract alone does. */
export type Signal =
  /** A student on the way, `late` minutes after the start (0 is on time). */
  | { kind: "coming"; lesson: number; name: string; late: number }
  /** Something on this teacher's page changed: read it again. */
  | { kind: "moved" };
export const roomOf = (teacherId: number): string => `with-${teacherId}`;
export const signals: SignalCodec<Signal> = {
  kind: (s) => s.kind,
  parse: (x) => {
    if (typeof x !== "object" || x === null) return null;
    const { kind, lesson, name, late } = x as Raw;
    if (kind === "moved") return { kind };
    const ok = kind === "coming" && Number.isInteger(lesson) && (lesson as number) > 0 && typeof name === "string" && name.length > 0 && name.length <= 24 && Number.isInteger(late) && (late as number) >= 0 && (late as number) <= 30;
    return ok ? { kind, lesson: lesson as number, name: name as string, late: late as number } : null;
  },
};

// Pure trip-board logic: no DOM, no chain. Tested by tools/test-board.ts.

export interface Leg { at: number; mode: number; by: string; point: string }
export interface Person {
  who: string; // 20-byte address, lowercase
  name: string;
  arrive: Leg;
  leave: Leg;
  flags: number;
  postedAt: number;
  updatedAt: number;
  here: boolean;
}
export interface Board {
  id: number;
  title: string;
  place: string;
  tz: string;
  starter: string;
  startedAt: number;
  listed: number;
  here: number;
  now: number;
  yourName: string;
  people: Person[];
}
export type Kind = "arrive" | "leave";

export const ZERO = "0x0000000000000000000000000000000000000000";
export const SAMPLE_ME = "0x00000000000000000000000000000000000000aa";
export const MAX_TITLE = 48, MAX_PLACE = 40, MAX_PERSON = 24, MAX_BY = 40, MAX_POINT = 40;
export const LIFT = 1, CAR = 2;
export const RIDE_WINDOW = 60 * 60; // seconds

export const MODES = [
  { id: 0, label: "Flight", code: "FLT", by: "FR 1234 from Dublin", point: "Malta airport" },
  { id: 1, label: "Train", code: "TRN", by: "ICE 512 from Munich", point: "Central station" },
  { id: 2, label: "Bus", code: "BUS", by: "X4 from the airport", point: "Valletta terminus" },
  { id: 3, label: "Car", code: "CAR", by: "Driving from Mdina", point: "The villa" },
  { id: 4, label: "Boat", code: "SEA", by: "Ferry from Pozzallo", point: "Grand Harbour" },
  { id: 5, label: "Other", code: "OTH", by: "Walking over", point: "The villa" },
] as const;
export const modeOf = (m: number) => MODES[m] ?? MODES[5];

export const ERROR_WORDS: Record<string, string> = {
  NoSuchBoard: "There's no board at this link.",
  TitleEmpty: "Give the trip a name.",
  TitleTooLong: `Keep the trip name under ${MAX_TITLE} letters.`,
  PlaceTooLong: `Keep the place under ${MAX_PLACE} letters.`,
  TimeZoneBad: "Pick the place's time zone.",
  YourNameNeeded: "Add your name so the group knows who's coming.",
  YourNameTooLong: `Keep your name under ${MAX_PERSON} letters.`,
  NoTimes: "Add at least an arrival or a departure time.",
  LeaveBeforeArrive: "Your departure is before your arrival. Check the dates.",
  BadMode: "Pick how you're travelling.",
  BadFlags: "Something's off with the lift options. Reload and try again.",
  TextTooLong: `Keep the travel details and place under ${MAX_BY} letters each.`,
  BoardFull: "This board is full. It holds 80 people.",
  NotOnBoard: "You're not on this board right now.",
};

// ── Text ──
export const clean = (s: string) => s.replace(/\s+/g, " ").trim();
export const byteLength = (s: string) => new TextEncoder().encode(s).length;
const need = (v: string, max: number, empty: string, long: string) => {
  const c = clean(v);
  if (!c) return empty;
  if (byteLength(c) > max) return long;
  return undefined;
};
export const checkTitle = (v: string) => need(v, MAX_TITLE, ERROR_WORDS.TitleEmpty, ERROR_WORDS.TitleTooLong);
export const checkName = (v: string) => need(v, MAX_PERSON, ERROR_WORDS.YourNameNeeded, ERROR_WORDS.YourNameTooLong);
export const checkPlace = (v: string) => (byteLength(clean(v)) > MAX_PLACE ? ERROR_WORDS.PlaceTooLong : undefined);
export const checkDetail = (v: string, max = MAX_BY) => (byteLength(clean(v)) > max ? `Keep this under ${max} letters.` : undefined);
export const shortAddr = (a: string, n = 4) => (a.length > 2 * n + 2 ? `${a.slice(0, n + 2)}…${a.slice(-n)}` : a);
export function boardIdFromHash(h: string): number | null {
  const m = /^#b=(\d{1,9})$/.exec(h.trim());
  const n = m ? Number(m[1]) : 0;
  return n > 0 ? n : null;
}
export function listWords(names: string[]): string {
  if (names.length <= 1) return names.join("");
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
export const normPoint = (p: string) => clean(p).toLowerCase();

// ── Time zones ──
export function validZone(tz: string): boolean {
  try { new Intl.DateTimeFormat("en-GB", { timeZone: tz }); return !!tz; } catch { return false; }
}
interface Parts { y: number; mo: number; d: number; h: number; mi: number; wd: string }
export function zoned(unix: number, tz: string): Parts {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23",
  });
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(new Date(unix * 1000))) p[x.type] = x.value;
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, wd: p.weekday };
}
/** Seconds east of UTC for a zone at a given instant. */
export function offsetAt(unix: number, tz: string): number {
  const z = zoned(unix, tz);
  const asUtc = Date.UTC(z.y, z.mo - 1, z.d, z.h, z.mi) / 1000;
  return asUtc - Math.floor(unix / 60) * 60;
}
/** Wall-clock date ("2026-12-18") and time ("14:05") in a zone to a unix time. */
export function zonedToUnix(date: string, time: string, tz: string): number | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{2}):(\d{2})/.exec(time);
  if (!dm || !tm) return null;
  const guess = Date.UTC(+dm[1], +dm[2] - 1, +dm[3], +tm[1], +tm[2]) / 1000;
  let t = guess - offsetAt(guess, tz);
  t = guess - offsetAt(t, tz); // second pass settles daylight-saving edges
  return t;
}
const pad2 = (n: number) => String(n).padStart(2, "0");
export const dateInput = (unix: number, tz: string) => { const z = zoned(unix, tz); return `${z.y}-${pad2(z.mo)}-${pad2(z.d)}`; };
export const timeInput = (unix: number, tz: string) => { const z = zoned(unix, tz); return `${pad2(z.h)}:${pad2(z.mi)}`; };
export const fmtTime = timeInput;
export const dayKey = dateInput;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtDay(unix: number, tz: string, withWeekday = true): string {
  const z = zoned(unix, tz);
  return `${withWeekday ? z.wd + " " : ""}${z.d} ${MONTHS[z.mo - 1]}`;
}
export function zoneAbbr(unix: number, tz: string): string {
  try {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: tz, timeZoneName: "short" }).formatToParts(new Date(unix * 1000));
    return p.find((x) => x.type === "timeZoneName")?.value ?? "";
  } catch { return ""; }
}
/** "Malta" from "Europe/Malta", "New York" from "America/New_York". */
export const zoneCity = (tz: string) => (tz.split("/").pop() ?? tz).replace(/_/g, " ");
export function dayWords(unix: number, now: number, tz: string): string {
  const a = dayKey(unix, tz), b = dayKey(now, tz), c = dayKey(now + 86400, tz), y = dayKey(now - 86400, tz);
  if (a === b) return "Today";
  if (a === c) return "Tomorrow";
  if (a === y) return "Yesterday";
  return fmtDay(unix, tz);
}
export function relWords(at: number, now: number): string {
  const d = at - now;
  const a = Math.abs(d);
  let s: string;
  if (a < 60) return "now";
  if (a < 3600) s = `${Math.round(a / 60)} min`;
  else if (a < 86400) { const h = Math.floor(a / 3600), m = Math.round((a % 3600) / 60); s = m ? `${h}h ${m}m` : `${h}h`; }
  else { const n = Math.round(a / 86400); s = `${n} ${n === 1 ? "day" : "days"}`; }
  return d > 0 ? `in ${s}` : `${s} ago`;
}

// ── The board ──
export const legOf = (p: Person, k: Kind) => (k === "arrive" ? p.arrive : p.leave);
export type Status = "done" | "soon" | "later";
export function statusOf(at: number, now: number): Status {
  if (at <= now) return "done";
  if (at - now <= 3 * 3600) return "soon";
  return "later";
}
export const STATUS_WORDS: Record<Kind, Record<Status, string>> = {
  arrive: { done: "Arrived", soon: "Due soon", later: "Expected" },
  leave: { done: "Gone", soon: "Leaving soon", later: "Scheduled" },
};
/** People on the board with a time for this kind, earliest first. */
export function rows(people: Person[], k: Kind): Person[] {
  return people.filter((p) => p.here && legOf(p, k).at > 0)
    .sort((a, b) => legOf(a, k).at - legOf(b, k).at || a.name.localeCompare(b.name));
}
/** People on the board with no time yet for this kind. */
export const missingTimes = (people: Person[], k: Kind) => people.filter((p) => p.here && legOf(p, k).at === 0);
export interface Day { key: string; at: number; people: Person[] }
export function byDay(list: Person[], k: Kind, tz: string): Day[] {
  const out: Day[] = [];
  for (const p of list) {
    const at = legOf(p, k).at, key = dayKey(at, tz);
    const last = out[out.length - 1];
    if (last && last.key === key) last.people.push(p); else out.push({ key, at, people: [p] });
  }
  return out;
}

export interface Ride { kind: Kind; point: string; from: number; to: number; people: Person[]; cars: Person[]; lifts: Person[] }
/** People passing through the same place within an hour of the first of them, two or more, not yet past. */
export function rides(people: Person[], k: Kind, now: number): Ride[] {
  const list = rows(people, k).filter((p) => normPoint(legOf(p, k).point));
  const byPoint = new Map<string, Person[]>();
  for (const p of list) {
    const key = normPoint(legOf(p, k).point);
    byPoint.set(key, [...(byPoint.get(key) ?? []), p]);
  }
  const out: Ride[] = [];
  for (const group of byPoint.values()) {
    let cur: Person[] = [];
    const flush = () => {
      if (cur.length >= 2) {
        const to = legOf(cur[cur.length - 1], k).at;
        if (to >= now - 1800) {
          out.push({
            kind: k, point: clean(legOf(cur[0], k).point), from: legOf(cur[0], k).at, to, people: cur,
            cars: cur.filter((p) => p.flags & CAR), lifts: cur.filter((p) => p.flags & LIFT),
          });
        }
      }
      cur = [];
    };
    for (const p of group) {
      if (cur.length && legOf(p, k).at - legOf(cur[0], k).at > RIDE_WINDOW) flush();
      cur.push(p);
    }
    flush();
  }
  return out.sort((a, b) => a.from - b.from);
}
export function counts(people: Person[], now: number) {
  const here = people.filter((p) => p.here);
  return {
    people: here.length,
    arrived: here.filter((p) => p.arrive.at > 0 && p.arrive.at <= now && !(p.leave.at > 0 && p.leave.at <= now)).length,
    coming: here.filter((p) => p.arrive.at > now).length,
    gone: here.filter((p) => p.leave.at > 0 && p.leave.at <= now).length,
    lifts: here.filter((p) => p.flags & LIFT).length,
    cars: here.filter((p) => p.flags & CAR).length,
  };
}
export function summary(c: ReturnType<typeof counts>): string {
  if (!c.people) return "Nobody has posted yet";
  const bits = [`${c.people} ${c.people === 1 ? "person" : "people"}`];
  if (c.arrived) bits.push(`${c.arrived} here`);
  if (c.coming) bits.push(`${c.coming} on the way`);
  if (c.gone) bits.push(`${c.gone} gone home`);
  return bits.join(" · ");
}
/** Shared places already typed on the board, for suggestions. */
export function knownPoints(people: Person[]): string[] {
  const seen = new Map<string, string>();
  for (const p of people) for (const l of [p.arrive, p.leave]) { const c = clean(l.point); if (c && !seen.has(c.toLowerCase())) seen.set(c.toLowerCase(), c); }
  return [...seen.values()].sort();
}

// ── Sample ──
export function sampleBoard(now: number): Board {
  const tz = "Europe/Malta";
  const h = 3600, d = 86400;
  // Round to five minutes so the times look like real timetables.
  const t = (off: number) => Math.round((now + off) / 300) * 300;
  const person = (i: number, name: string, a: Partial<Leg> & { at: number }, l: Partial<Leg> & { at: number }, flags = 0): Person => ({
    who: `0x${String(i).padStart(40, "0")}`, name,
    arrive: { mode: 0, by: "", point: "", ...a }, leave: { mode: 0, by: "", point: "", ...l },
    flags, postedAt: now - 5 * d + i * h, updatedAt: now - 5 * d + i * h + (i === 4 ? 3 * d : 0), here: true,
  });
  const people: Person[] = [
    person(1, "Maya", { at: t(-26 * h), mode: 0, by: "KM 101 from London", point: "Malta airport" }, { at: t(3 * d), mode: 0, by: "KM 100 to London", point: "Malta airport" }, CAR),
    person(2, "Tom", { at: t(-2 * h), mode: 4, by: "Ferry from Pozzallo", point: "Grand Harbour" }, { at: t(3 * d + 2 * h), mode: 4, by: "Ferry to Pozzallo", point: "Grand Harbour" }),
    person(3, "Priya", { at: t(1 * h + 40 * 60), mode: 0, by: "FR 2611 from Dublin", point: "Malta airport" }, { at: t(3 * d - 1 * h), mode: 0, by: "FR 2612 to Dublin", point: "Malta airport" }, LIFT),
    person(4, "Jonas", { at: t(2 * h + 15 * 60), mode: 0, by: "LH 1278 from Munich", point: "Malta airport" }, { at: t(3 * d - 20 * 60), mode: 0, by: "LH 1279 to Munich", point: "Malta airport" }, LIFT | CAR),
    person(5, "Ana", { at: t(2 * h + 35 * 60), mode: 0, by: "W6 4471 from Rome", point: "Malta airport" }, { at: t(4 * d), mode: 0, by: "W6 4472 to Rome", point: "Malta airport" }, LIFT),
    person(6, "Sam", { at: t(d + 3 * h), mode: 3, by: "Driving from Mellieħa", point: "The villa" }, { at: 0 }),
    person(7, "Leo", { at: t(d + 5 * h), mode: 0, by: "EK 109 from Dubai", point: "Malta airport" }, { at: t(3 * d + 4 * h), mode: 4, by: "Gozo Channel ferry", point: "Ċirkewwa" }, LIFT),
  ];
  people.push({ ...person(8, "You", { at: t(d + 5 * h + 30 * 60), mode: 0, by: "KM 107 from Paris", point: "Malta airport" }, { at: t(3 * d + 1 * h), mode: 0, by: "KM 106 to Paris", point: "Malta airport" }), who: SAMPLE_ME });
  return {
    id: 0, title: "Gozo long weekend", place: "Għarb, Gozo", tz, starter: people[0].who, startedAt: now - 6 * d,
    listed: people.length, here: people.length, now, yourName: "You", people,
  };
}

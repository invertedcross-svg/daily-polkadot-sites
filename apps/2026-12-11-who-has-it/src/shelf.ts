// Pure logic for Who Has It: no DOM, no chain. Tested by tools/test-shelf.ts.

export const ZERO = "0x0000000000000000000000000000000000000000";
export const MAX_SHELF_NAME = 48;
export const MAX_THING_NAME = 40;
export const MAX_NOTE = 120;
export const MAX_PERSON = 24;
export const DAY = 86400;

export interface Thing {
  id: number;
  owner: string; // 20-byte address, lower case
  ownerName: string;
  name: string;
  note: string;
  addedAt: number;
  holder: string; // ZERO when on the shelf
  holderName: string;
  since: number;
  due: number;
  loans: number;
  removed: boolean;
  lastHolderName: string;
  lastBack: number;
}

export interface Shelf {
  id: number;
  name: string;
  starterName: string;
  startedAt: number;
  count: number;
  now: number; // chain clock when read, seconds
  yourName: string;
  things: Thing[];
}

export type State = "shelf" | "out" | "late" | "removed";
export const stateOf = (t: Thing, now: number): State =>
  t.removed ? "removed" : t.holder === ZERO ? "shelf" : t.due < now ? "late" : "out";

export const LOAN_DAYS = [
  { days: 3, label: "3 days" },
  { days: 7, label: "1 week" },
  { days: 14, label: "2 weeks" },
  { days: 30, label: "1 month" },
] as const;

export const ERROR_WORDS: Record<string, string> = {
  NoSuchShelf: "There's no shelf at this link.",
  NoSuchThing: "That thing isn't on this shelf.",
  NameEmpty: "Give it a name first.",
  NameTooLong: "That name is too long.",
  NoteTooLong: "That note is too long.",
  YourNameNeeded: "Add your name so neighbours know who you are.",
  YourNameTooLong: "Your name is too long.",
  ShelfFull: "This shelf already holds 200 things, the most one shelf can.",
  ThingRemoved: "Its owner has taken it off the shelf.",
  AlreadyOut: "Someone has just checked it out.",
  YourOwnThing: "It's yours, so there's nothing to check out.",
  BadDays: "Pick between 1 and 60 days.",
  NotOut: "It's already back on the shelf.",
  NotYourLoan: "Only the borrower or the owner can check it in.",
  NotYourThing: "Only its owner can take it off the shelf.",
  StillOut: "It has to be back before it comes off the shelf.",
};

const enc = new TextEncoder();
export const byteLength = (s: string) => enc.encode(s).length;
export const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Plain-words check for a text field, or undefined when it's fine. */
export function checkText(value: string, max: number, what: string, required = true): string | undefined {
  const v = clean(value);
  if (!v) return required ? `Add ${what}.` : undefined;
  if (byteLength(v) > max) return `Keep ${what} under ${max} letters.`;
  return undefined;
}
export const checkShelfName = (v: string) => checkText(v, MAX_SHELF_NAME, "a name for the shelf");
export const checkThingName = (v: string) => checkText(v, MAX_THING_NAME, "what it is");
export const checkNote = (v: string) => checkText(v, MAX_NOTE, "the note", false);
export const checkPerson = (v: string) => checkText(v, MAX_PERSON, "your name");

export function shelfIdFromHash(hash: string): number | null {
  const m = /^#s=(\d{1,9})$/.exec(hash);
  if (!m) return null;
  const n = Number(m[1]);
  return n > 0 ? n : null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** "Thu 18 Dec", in the viewer's own time zone. */
export function fmtDay(ts: number, withWeekday = true): string {
  const d = new Date(ts * 1000);
  return `${withWeekday ? WEEKDAYS[d.getDay()] + " " : ""}${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
/** "18 DEC" for the stamp. */
export const stampDay = (ts: number) => fmtDay(ts, false).toUpperCase();

const dayIndex = (ts: number) => {
  const d = new Date(ts * 1000);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};
/** Whole calendar days from `now` to `ts` in local time (negative when past). */
export const daysUntil = (ts: number, now: number) => dayIndex(ts) - dayIndex(now);

export function dueWords(t: Thing, now: number): string {
  const d = daysUntil(t.due, now);
  if (t.due < now) {
    const late = Math.max(1, -d);
    return d >= 0 ? "Due earlier today" : `${late} ${late === 1 ? "day" : "days"} late`;
  }
  if (d === 0) return "Due back today";
  if (d === 1) return "Due back tomorrow";
  return `Due back ${fmtDay(t.due)}`;
}

/** "since 2 Dec" or "since today". */
export function sinceWords(ts: number, now: number): string {
  const d = daysUntil(ts, now);
  return d === 0 ? "since today" : d === -1 ? "since yesterday" : `since ${fmtDay(ts, false)}`;
}

/** Due date for a loan of `days`, from `now`. */
export const dueAfter = (now: number, days: number) => now + days * DAY;

export const possessive = (name: string) => (name ? (/s$/i.test(name) ? `${name}’` : `${name}’s`) : "Someone’s");

export type Filter = "all" | "shelf" | "out" | "mine";
export const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "shelf", label: "On the shelf" },
  { id: "out", label: "Lent out" },
  { id: "mine", label: "Yours or with you" },
];

/** Things to show for a filter, in shelf order (newest last), removed ones hidden. */
export function visible(things: Thing[], f: Filter, now: number, me: string | null): Thing[] {
  return things.filter((t) => {
    const s = stateOf(t, now);
    if (s === "removed") return false;
    if (f === "shelf") return s === "shelf";
    if (f === "out") return s === "out" || s === "late";
    if (f === "mine") return !!me && (t.owner === me || t.holder === me);
    return true;
  });
}

export interface Counts { things: number; shelf: number; out: number; late: number; mine: number }
export function counts(things: Thing[], now: number, me: string | null): Counts {
  const c: Counts = { things: 0, shelf: 0, out: 0, late: 0, mine: 0 };
  for (const t of things) {
    const s = stateOf(t, now);
    if (s === "removed") continue;
    c.things++;
    if (s === "shelf") c.shelf++;
    else c.out++;
    if (s === "late") c.late++;
    if (me && (t.owner === me || t.holder === me)) c.mine++;
  }
  return c;
}

/** Things that are out, soonest due first, so late ones lead. */
export const loans = (things: Thing[], now: number) =>
  things.filter((t) => { const s = stateOf(t, now); return s === "out" || s === "late"; }).sort((a, b) => a.due - b.due || a.id - b.id);

export function summary(c: Counts): string {
  if (!c.things) return "Nothing on the shelf yet";
  const parts = [`${c.things} ${c.things === 1 ? "thing" : "things"}`];
  parts.push(c.out ? `${c.out} lent out` : "all on the shelf");
  if (c.late) parts.push(`${c.late} late`);
  return parts.join(" · ");
}

export const shortAddr = (a: string, n = 4) => (a.length > 2 * n + 3 ? `${a.slice(0, n + (a.startsWith("0x") ? 2 : 0))}…${a.slice(-n)}` : a);

// ── Sample shelf (local only) ──
export const SAMPLE_ME = "0x00000000000000000000000000000000000000a1";
const P = {
  ana: "0x00000000000000000000000000000000000000b1",
  ben: "0x00000000000000000000000000000000000000b2",
  cleo: "0x00000000000000000000000000000000000000b3",
  dev: "0x00000000000000000000000000000000000000b4",
};
export function sampleShelf(now: number): Shelf {
  const day = (n: number) => now + n * DAY;
  const t = (id: number, owner: string, ownerName: string, name: string, note: string, extra: Partial<Thing> = {}): Thing => ({
    id, owner, ownerName, name, note, addedAt: day(-30 + id), holder: ZERO, holderName: "", since: 0, due: 0, loans: 0,
    removed: false, lastHolderName: "", lastBack: 0, ...extra,
  });
  const things: Thing[] = [
    t(1, P.ana, "Ana", "Folding ladder", "3 m, aluminium. Lives in the shed by the gate.", { holder: P.ben, holderName: "Ben", since: day(-9), due: day(-2), loans: 4, lastHolderName: "Cleo", lastBack: day(-15) }),
    t(2, P.ben, "Ben", "Cordless drill", "Bits and a spare battery in the case.", { loans: 6, lastHolderName: "Dev", lastBack: day(-3) }),
    t(3, SAMPLE_ME, "You", "Raclette grill", "Eight pans. Please scrape them before it comes back.", { holder: P.cleo, holderName: "Cleo", since: day(-1), due: day(6), loans: 2 }),
    t(4, P.cleo, "Cleo", "Camping tent", "Sleeps four, with the footprint.", { loans: 1, lastHolderName: "Ana", lastBack: day(-40) }),
    t(5, P.dev, "Dev", "Pasta machine", "Clamp included.", { holder: SAMPLE_ME, holderName: "You", since: day(-4), due: day(3), loans: 3 }),
    t(6, P.ana, "Ana", "Wallpaper steamer", "", { loans: 0 }),
    t(7, P.dev, "Dev", "Board game box", "Catan, Carcassonne, Codenames.", { holder: P.ana, holderName: "Ana", since: day(-2), due: day(12), loans: 5 }),
  ];
  return { id: 0, name: "Elm Court neighbours", starterName: "Ana", startedAt: day(-60), count: things.length, now, yourName: "You", things };
}

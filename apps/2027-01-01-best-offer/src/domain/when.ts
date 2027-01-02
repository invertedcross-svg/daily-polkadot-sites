// Days and times in the product's own words, in the reader's time zone.

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const NB = "\u00a0";

/** Unix seconds at a local date and time. Days may run past the end of a month. */
export const at = (year: number, month: number, day: number, hour = 0, minute = 0): number => Math.floor(new Date(year, month - 1, day, hour, minute).getTime() / 1000);

const date = (t: number) => new Date(t * 1000);
/** Local days from `now` to `t`: 0 today, 1 tomorrow. */
export const daysTo = (t: number, now: number): number => {
  const [a, b] = [date(t), date(now)];
  return Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86_400_000);
};

/** "6 pm", "9:30 am", "noon". */
export function clock(t: number): string {
  const d = date(t);
  const h = d.getHours();
  const m = d.getMinutes();
  if (!m && h % 12 === 0) return h ? "noon" : "midnight";
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${NB}${h < 12 ? "am" : "pm"}`;
}

export const monthDay = (t: number): string => `${MONTHS[date(t).getMonth()]}${NB}${date(t).getDate()}`;
export const weekday = (t: number): string => DAYS[date(t).getDay()];

/** "Today", "Tomorrow", "Yesterday", "Sunday" within six days either side, else "Jan 14". */
export function day(t: number, now: number): string {
  const n = daysTo(t, now);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return Math.abs(n) < 7 ? weekday(t) : monthDay(t);
}
/** "Sunday, 6 pm". */
export const dayTime = (t: number, now: number): string => `${day(t, now)}, ${clock(t)}`;
/** The same inside a sentence: "today, 6 pm", "Sunday, 6 pm". */
export const inline = (t: number, now: number): string => dayTime(t, now).replace(/^(Today|Tomorrow|Yesterday)/, (w) => w.toLowerCase());

/** A day someone typed: "Sunday 6 pm", "tomorrow", "jan 14 9:30 am". The evening when they name no hour. Null when it isn't one, or is past. */
export function readWhen(text: string, now: number): number | null {
  const s = text.toLowerCase().replace(/\u00a0/g, " ").replace(/,/g, " ").trim();
  const named = /^(today|tomorrow|(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2}))\b\s*(?:at\s+)?(.*)$/.exec(s);
  if (!named) return null;
  const time = named[4] ? /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(named[4]) : ["", "6", undefined, "pm"];
  if (!time) return null;
  let h = Number(time[1]);
  if (time[3] ? h < 1 || h > 12 : h > 23) return null;
  if (time[3]) h = (h % 12) + (time[3] === "pm" ? 12 : 0);
  const m = Number(time[2] ?? 0), d = date(now);
  const on = (days: number) => at(d.getFullYear(), d.getMonth() + 1, d.getDate() + days, h, m);
  let t: number;
  if (named[2]) {
    const month = MONTHS.findIndex((x) => x.toLowerCase() === named[2]) + 1;
    t = at(d.getFullYear(), month, Number(named[3]), h, m);
    if (t <= now) t = at(d.getFullYear() + 1, month, Number(named[3]), h, m);
  } else if (named[1] === "today") t = on(0);
  else if (named[1] === "tomorrow") t = on(1);
  else {
    const n = (DAYS.findIndex((x) => x.toLowerCase().startsWith(named[1]!.slice(0, 3))) - d.getDay() + 7) % 7;
    t = on(n) > now ? on(n) : on(n + 7);
  }
  return m < 60 && t > now ? t : null;
}

/** The local midnight that starts the day `n` days after `now`. */
export const startOf = (now: number, n: number): number => { const d = date(now); return at(d.getFullYear(), d.getMonth() + 1, d.getDate() + n); };
export const hourOf = (t: number): number => date(t).getHours();
/** `t` moved to `hour` on the day `n` days after `now`. */
export const setDay = (now: number, n: number, hour: number): number => { const d = date(now); return at(d.getFullYear(), d.getMonth() + 1, d.getDate() + n, hour); };

/** When something happens, for a sign: "today, 6 pm", "Sunday, 6 pm", "Jan 14, 6 pm". */
export const signTime = (t: number, now: number): string => `${daysTo(t, now) === 0 ? (hourOf(t) >= 17 ? "tonight" : "today") : Math.abs(daysTo(t, now)) < 7 ? weekday(t) : monthDay(t)}, ${clock(t)}`;
/** When an offer came: "Mon 9:12 am". */
export const stamp = (t: number): string => `${weekday(t).slice(0, 3)}${NB}${clock(t)}`;

/** The full hours from 8 am to 8 pm between `now` and `until`. */
export function slots(now: number, until: number): number[] {
  const d = date(now), out: number[] = [];
  for (let n = 0; n <= daysTo(until, now); n++) for (let h = 8; h <= 20; h++) {
    const t = at(d.getFullYear(), d.getMonth() + 1, d.getDate() + n, h);
    if (t > now && t <= until) out.push(t);
  }
  return out;
}

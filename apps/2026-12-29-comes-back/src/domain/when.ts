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

/** "6 pm", "9:30 am". */
export function clock(t: number): string {
  const d = date(t);
  const h = d.getHours();
  const m = d.getMinutes();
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

/** The local midnight that starts the day `n` days after `now`. */
export const startOf = (now: number, n: number): number => { const d = date(now); return at(d.getFullYear(), d.getMonth() + 1, d.getDate() + n); };
export const hourOf = (t: number): number => date(t).getHours();
/** `t` moved to `hour` on the day `n` days after `now`. */
export const setDay = (now: number, n: number, hour: number): number => { const d = date(now); return at(d.getFullYear(), d.getMonth() + 1, d.getDate() + n, hour); };

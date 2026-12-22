// The payday check: the stub's hours against her log, and the shifts the difference comes from.

import { parseHours, type Period } from "../domain/payday.ts";
import { shifts, type Shift } from "../domain/shifts.ts";
import type { Book } from "../state/book.ts";
import type { Go, GoLink } from "./go.ts";
import { dateIn, lastPeriod, midnight } from "../domain/days.ts";
import { balloon, header, marks, newestFirst, PANELS, picture, spelled, stateOf, strip } from "./parts.ts";
import { sendSheet } from "./sheets.ts";
import { clockIn, day, esc, total } from "../words.ts";

export async function showPayday(root: HTMLElement, book: Book, go: Go, open: GoLink): Promise<() => void> {
  const { zone, sample } = book.d;
  const says = clockIn(zone);
  let period = (await book.period()) ?? lastPeriod(book.now(), zone);
  let paid = await book.paid();
  let stub = await book.stub();
  const hours = (minutes: number) => (minutes % 60 === 0 ? String(minutes / 60) : String(Math.round(minutes / 0.6) / 100));

  let first: Shift | null = null; // the day she tapped to start new dates, until she taps the last one
  let shows = PANELS; // squares on screen, more when she goes further back

  root.innerHTML = `
    ${header("Check a pay stub", sample, true)}
    ${balloon("", "", "This stub")}
    <div class="pic"><ol class="panels" aria-label="Your shifts, newest week first"></ol><button type="button" class="wrong" data-does="older">Older shifts</button></div>
    <form class="stub">
      <p class="full dates" role="status"></p>
      <label class="field"><span>Hours on the stub</span><input name="stub" inputmode="decimal" autocomplete="off" placeholder="80" value="${esc(stub)}"></label>
      <label class="field"><span>Hours paid a shift</span><input name="paid" inputmode="decimal" autocomplete="off" value="${hours(paid)}"></label>
    </form>
    <div class="say"><p role="status"></p></div>
    <div class="main"><button type="button" data-does="send">Make a payroll link</button></div>`;
  const form = root.querySelector("form")!;
  const get = (sel: string) => root.querySelector<HTMLElement>(sel)!;
  const value = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;
  const all = () => shifts(book.page.get().written);
  /** From the start of one shift's day to the end of another's. */
  const days = (a: Shift, b: Shift): Period => {
    const [from, to] = a.at <= b.at ? [a.at, b.at] : [b.at, a.at];
    const last = midnight(dateIn(to, zone), zone);
    return { start: midnight(dateIn(from, zone), zone), end: midnight(dateIn(last + 1.5 * 86_400, zone), zone) };
  };
  while (all().length > shows && all().at(-shows)!.at > period.start) shows += PANELS;

  const draw = () => {
    const c = book.check(period, paid, parseHours(stub));
    const typed = c.shifts.length && !first ? parseHours(stub) : null; // nothing is missing until both dates are in
    get(".total").textContent = first ? says.date(first.at) : total(typed === null ? c.log : c.missing);
    get(".for").textContent = first ? "to which day?" : typed === null ? "on your log" : c.missing ? "missing from this stub" : "missing. It adds up.";
    get(".dates").innerHTML = first ? `<b data-content>From ${says.date(first.at)}</b><span>Pick the last day.</span>` : `<b data-content>${day(says, period.start, period.end)}</b><span>Wrong dates? Pick the first day.</span>`;
    get(".say p").innerHTML = c.shifts.length === 0 ? "No shifts in these dates." : typed === null && !first
      ? "Type the hours on your stub."
      : `Your log says <span data-content>${total(c.log)}</span>.`;
    const seen = all().slice(-shows), blank = (PANELS - (seen.length % PANELS)) % PANELS;
    const edge = [c.shifts[0]?.at, c.shifts.at(-1)?.at];
    get(".panels").innerHTML = newestFirst([...Array<string>(blank).fill('<li><div class="panel"></div></li>'), ...seen.map((s) => {
      const inside = s.at >= period.start && s.at < period.end;
      return `<li><button type="button" class="panel" data-at="${s.at}" data-state="${stateOf(s)}"${inside || first ? "" : " data-out"}${edge.includes(s.at) ? " data-on" : ""}${s === seen.at(-1) ? " data-now" : ""} aria-pressed="${inside}" aria-label="${spelled(s, says)}">${picture(s)}${strip(says.number(s.at), marks(s))}</button></li>`;
    })]).join("");
    get("[data-does=older]").hidden = all().length <= shows;
    root.querySelector<HTMLButtonElement>("[data-does=send]")!.disabled = first !== null || c.shifts.length === 0 || !book.page.get().ready;
  };
  const keep = () => { if (!first) void book.keepStub(period, paid, stub); };
  form.oninput = () => {
    paid = parseHours(value("paid")) ?? paid;
    stub = value("stub");
    keep();
    draw();
  };
  form.onsubmit = (e) => e.preventDefault();
  root.onclick = (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled || button.closest("dialog")) return;
    if (button.classList.contains("back")) return go("home");
    if (button.dataset.does === "older") { shows += PANELS; return draw(); }
    if (button.dataset.at) {
      const tapped = all().find((s) => String(s.at) === button.dataset.at)!;
      period = days(first ?? tapped, tapped);
      first = first ? null : tapped;
      keep();
      draw();
      return root.querySelector<HTMLButtonElement>(`[data-at="${tapped.at}"]`)?.focus();
    }
    if (button.dataset.does === "send") void sendSheet(root, book, period, book.check(period, paid, null).shifts, open);
  };
  const stop = book.page.subscribe(draw);
  draw();
  return stop;
}

// Add a lunch she forgot: which day, about when, and whether she got it.

import { shifts, type Lunch, type Shift } from "../domain/shifts.ts";
import type { Book } from "../state/book.ts";
import type { Go } from "./go.ts";
import { dateIn, midnight } from "../domain/days.ts";
import { board, header } from "./parts.ts";
import { clockIn, LABELS, problem } from "../words.ts";

const DAYS = 7;

export function showLate(root: HTMLElement, book: Book, go: Go): () => void {
  const { zone, sample } = book.d;
  const says = clockIn(zone);
  const today = midnight(dateIn(book.now(), zone), zone);
  const days = Array.from({ length: DAYS }, (_, i) => midnight(dateIn(today - (DAYS - 1 - i) * 86_400 + 43_200, zone), zone));
  const all = shifts(book.page.get().written);
  const of = (day: number) => all.filter((s) => s.at >= day && s.at < day + 86_400).at(-1);
  const free = (day: number) => !of(day)?.lunch;
  // The newest day that has a shift and no answer, or today.
  const newest = (fits: (day: number) => boolean) => days.reduce((best, d, i) => (fits(d) ? i : best), -1);
  let picked = newest((d) => !!of(d) && free(d));
  if (picked < 0) picked = newest(free);

  root.innerHTML = `
    ${header("Log a past lunch", sample, true)}
    <ol class="panels pic" aria-label="Your last shifts"></ol>
    <div class="side"><fieldset class="days" aria-label="Which day?">${days.map((d, i) => {
      return `<label><input type="radio" name="day" value="${i}" ${free(d) ? "" : "disabled"} ${i === picked ? "checked" : ""} aria-label="${says.day(d)}"><span data-content>${says.weekday(d)}</span></label>`;
    }).join("")}</fieldset>
    <label class="field full tall"><span>About when?</span><input type="time" name="time" value="12:30" required></label>
    <div class="say"><p role="status"></p></div>
    <div class="main"><button type="button" data-does="no-lunch">${LABELS["no-lunch"]}</button></div>
    <div class="rest"><button type="button" data-does="got-lunch">${LABELS["got-lunch"]}</button></div></div>`;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const time = root.querySelector<HTMLInputElement>("[name=time]")!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>(".main button, .rest button")];
  const about = () => {
    const [h, m] = time.value.split(":").map(Number);
    return picked < 0 || h === undefined || m === undefined || Number.isNaN(h) ? null : days[picked]! + (h * 60 + m) * 60;
  };
  /** Her shifts with the picked day marked, and a blank panel for a day she never clocked in. */
  const mark = () => {
    const day = days[picked];
    const now: Shift | null = day === undefined ? null : of(day) ?? { at: day + 43_200, in: null, lunch: null, out: null, backed: null };
    root.querySelector(".pic")!.innerHTML = board(now && !all.includes(now) ? [...all, now].sort((a, b) => a.at - b.at) : all, says, now);
  };
  const draw = () => {
    const at = about();
    const { problem: p, sending, ready } = book.page.get();
    const fits = at !== null && book.canAdd(at);
    status.innerHTML = p && p.what !== "unsent" ? problem(p, says) : sending ? "Sending…" : at !== null && !fits
      ? at > book.now() ? "That’s still to come. Pick an earlier time." : "That day already has its lunch."
      : at === null ? "Pick a day and a time." : "It’ll be marked late.";
    for (const b of buttons) b.disabled = !fits || !!sending || !ready;
  };
  root.onchange = (e) => { const t = e.target as HTMLInputElement; if (t.name === "day") { picked = Number(t.value); mark(); } draw(); };
  root.onclick = async (e) => {
    const button = (e.target as Element).closest("button");
    if (button?.classList.contains("back")) return go("home");
    const at = about();
    if (!button?.dataset.does || button.disabled || at === null) return;
    if (await book.addLate(button.dataset.does as Lunch, at)) go("home", `${says.weekday(at)}: ${LABELS[button.dataset.does as Lunch].toLowerCase()}, added late.`);
  };
  const stop = book.page.subscribe(draw);
  mark();
  draw();
  return stop;
}

// Add a lunch she forgot: which day, about when, and whether she got it.

import type { Lunch } from "../domain/shifts.ts";
import { ahead, type Book } from "../state/book.ts";
import type { Go } from "./go.ts";
import { dateIn, midnight } from "../domain/days.ts";
import { header, large, picture, stateOf, strip, times } from "./parts.ts";
import { BITTEN, PLATE, WHOLE } from "./sandwich.ts";
import { clockIn, LABELS, problem } from "../words.ts";

const DAYS = 7;

export function showLate(root: HTMLElement, book: Book, go: Go): () => void {
  const { zone, sample } = book.d;
  const says = clockIn(zone);
  const today = midnight(dateIn(book.now(), zone), zone);
  const days = Array.from({ length: DAYS }, (_, i) => midnight(dateIn(today - (DAYS - 1 - i) * 86_400 + 43_200, zone), zone));
  const all = ahead(book.page.get());
  const of = (day: number) => all.filter((s) => s.at >= day && s.at < day + 86_400).at(-1);
  const free = (day: number) => !of(day)?.lunch;
  // The newest day that has a shift and no answer, or today.
  const newest = (fits: (day: number) => boolean) => days.reduce((best, d, i) => (fits(d) ? i : best), -1);
  let picked = newest((d) => !!of(d) && free(d));
  if (picked < 0) picked = newest(free);

  /** Minutes after the picked day's midnight. A night shift's lunch can fall on the next day. */
  let minute = 0;
  /** The middle of her shift, or half past twelve: where most lunches are. */
  const guess = () => {
    const day = days[picked], shift = day === undefined ? undefined : of(day);
    const likely = day !== undefined && shift?.in ? Math.round((shift.at - day + 5.5 * 3600) / 1800) * 30 : 750;
    minute = day === undefined ? likely : Math.min(likely, Math.floor((book.now() - day) / 1800) * 30);
  };
  const about = () => (picked < 0 ? null : days[picked]! + minute * 60);
  const words = (mark: string, kind: Lunch) => `<button type="button" data-does="${kind}"><span class="mini">${mark}</span><span>${LABELS[kind]}</span></button>`;

  root.innerHTML = `
    ${header("Log a past lunch", sample, true)}
    ${large("blank", PLATE, " ")}
    <div class="side"><fieldset class="days" aria-label="Which day?">${days.map((d, i) => {
      const shift = of(d);
      return `<label><input type="radio" name="day" value="${i}" ${free(d) ? "" : "disabled"} ${i === picked ? "checked" : ""} aria-label="${says.day(d)}"><span class="panel" data-state="${free(d) ? "blank" : stateOf(shift!)}">${free(d) ? `<span class="weekday" data-content>${says.weekday(d)}</span>` : picture(shift!)}${strip(says.number(d))}</span></label>`;
    }).join("")}</fieldset>
    <p class="when" id="when">About when?</p><div class="times" role="group" aria-labelledby="when"></div>
    <div class="say"><p role="status"></p></div>
    <div class="main">${words(WHOLE, "no-lunch")}</div>
    <div class="rest">${words(BITTEN, "got-lunch")}</div></div>`;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>(".main button, .rest button")];
  /** The row of times starts again at the likely one for the day she picked. */
  const clock = () => {
    guess();
    const day = days[picked];
    if (day !== undefined) times(root.querySelector<HTMLElement>(".times")!, { at: minute, label: (m) => says.time(day + m * 60), fits: (m) => day + m * 60 <= book.now(), on: (m) => { minute = m; draw(); } });
  };
  const draw = () => {
    const at = about();
    const { problem: p, sending, ready } = book.page.get();
    const fits = at !== null && book.canAdd(at);
    const day = root.querySelector<HTMLElement>(".large")!;
    day.dataset.state = !sending ? "blank" : sending.kind === "no-lunch" ? "worked" : "ate";
    day.innerHTML = (!sending ? PLATE : sending.kind === "no-lunch" ? WHOLE : BITTEN) + (picked < 0 ? "" : strip(says.day(days[picked]!)));
    const offline = p?.what === "offline";
    status.innerHTML = p && p.what !== "unsent" && !offline ? problem(p, says) : sending ? "Sending…" : at !== null && !fits
      ? at > book.now() ? "Pick an earlier time." : "That day already has its lunch."
      : at === null ? "Every day has its lunch." : offline ? "No signal. It sends later, marked late." : "It’ll be marked late.";
    for (const b of buttons) b.disabled = !fits || !!sending || !(ready || offline);
  };
  root.onchange = (e) => { const t = e.target as HTMLInputElement; if (t.name === "day") { picked = Number(t.value); clock(); draw(); } };
  root.onclick = async (e) => {
    const button = (e.target as Element).closest("button");
    if (button?.classList.contains("back")) return go("home");
    const at = about();
    if (!button?.dataset.does || button.disabled || at === null) return;
    const { problem: p } = book.page.get();
    if (await book.addLate(button.dataset.does as Lunch, at)) go("home", p?.what === "offline" ? undefined : `${says.weekday(at)}: ${LABELS[button.dataset.does as Lunch].toLowerCase()}, added late.`);
  };
  const stop = book.page.subscribe(draw);
  clock();
  draw();
  return stop;
}

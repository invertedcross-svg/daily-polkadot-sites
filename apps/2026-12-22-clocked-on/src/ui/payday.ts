// The payday check: the stub's hours against her log, and the shifts the difference comes from.

import { parseHours } from "../domain/payday.ts";
import type { Book } from "../state/book.ts";
import type { Go, GoLink } from "./go.ts";
import { dateIn, lastPeriod, midnight } from "../domain/days.ts";
import { balloon, header, panel, SIDE_TAIL } from "./parts.ts";
import { sendSheet } from "./sheets.ts";
import { clockIn, esc, total } from "../words.ts";

export async function showPayday(root: HTMLElement, book: Book, go: Go, open: GoLink): Promise<() => void> {
  const { zone, sample } = book.d;
  const says = clockIn(zone);
  let period = (await book.period()) ?? lastPeriod(book.now(), zone);
  let paid = await book.paid();
  let stub = await book.stub();
  const hours = (minutes: number) => (minutes % 60 === 0 ? String(minutes / 60) : String(Math.round(minutes / 0.6) / 100));

  root.innerHTML = `
    ${header("Payday", sample, true)}
    ${balloon("", "", "This stub").replace("</section>", `${SIDE_TAIL}</section>`)}
    <ol class="panels" aria-label="Shifts on this stub"></ol>
    <form class="stub">
      <label class="field"><span>From</span><input type="date" name="start" value="${dateIn(period.start, zone)}" required></label>
      <label class="field"><span>To</span><input type="date" name="end" value="${dateIn(period.end - 1, zone)}" required></label>
      <label class="field"><span>Hours on the stub</span><input name="stub" inputmode="decimal" autocomplete="off" placeholder="80" value="${esc(stub)}"></label>
      <label class="field"><span>Paid hours a shift</span><input name="paid" inputmode="decimal" autocomplete="off" value="${hours(paid)}"></label>
    </form>
    <div class="say"><p role="status"></p></div>
    <div class="main"><button type="button" data-does="send">Send to payroll</button></div>`;
  const form = root.querySelector("form")!;
  const get = (sel: string) => root.querySelector<HTMLElement>(sel)!;
  const value = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;

  const draw = () => {
    const typed = parseHours(stub);
    const c = book.check(period, paid, typed);
    get(".total").textContent = total(typed === null ? c.log : c.missing);
    get(".for").textContent = typed === null ? "on your log" : c.missing ? "missing from this stub" : "missing. It adds up.";
    get("[role=status]").innerHTML = c.shifts.length === 0 ? "No shifts in these dates." : typed === null
      ? "Type the hours on your stub."
      : `Your log says <span data-content>${total(c.log)}</span>. ${c.lunches ? `<span data-content>${c.lunches}\u00a0${c.lunches === 1 ? "lunch" : "lunches"}</span> you worked aren’t paid.` : ""}`;
    get(".panels").innerHTML = c.shifts.map((s) => panel(s, says)).join("");
    root.querySelector<HTMLButtonElement>("[data-does=send]")!.disabled = c.shifts.length === 0 || !book.page.get().ready;
  };
  form.oninput = () => {
    if (value("start") && value("end")) {
      const next = { start: midnight(value("start"), zone), end: midnight(dateIn(midnight(value("end"), zone) + 1.5 * 86_400, zone), zone) };
      if (next.end > next.start) period = next;
    }
    paid = parseHours(value("paid")) ?? paid;
    stub = value("stub");
    void book.keepStub(period, paid, stub);
    draw();
  };
  form.onsubmit = (e) => e.preventDefault();
  root.onclick = (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled || button.closest("dialog")) return;
    if (button.classList.contains("back")) return go("home");
    if (button.dataset.does === "send") void sendSheet(root, book, period, book.check(period, paid, null).shifts, open);
  };
  const stop = book.page.subscribe(draw);
  draw();
  return stop;
}

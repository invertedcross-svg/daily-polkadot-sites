// The first screen: 20 panels, one per shift, and the button that fills today's.

import { late, open, owed, shifts, worked, type Kind, type Shift } from "../domain/shifts.ts";
import type { Book } from "./book.ts";
import { CRUMBS, WHOLE } from "./sandwich.ts";
import { clockIn, LABELS, lunchOf, spoken, total } from "./words.ts";

const PANELS = 20;
const still = matchMedia("(prefers-reduced-motion: reduce)");

export function showFirst(root: HTMLElement, book: Book): void {
  const says = clockIn(book.zone);
  root.innerHTML = `
    <header><h1>Clocked On</h1>${book.sample ? "<p>Sample</p>" : ""}</header>
    <section class="balloon" aria-label="Owed">
      <p class="total" data-content></p>
      <p class="for">owed for lunches you worked</p>
      <svg class="tail" viewBox="0 0 40 24" aria-hidden="true"><path class="fill" d="M4 -1H34V2L29 18L4 2Z"/><path class="line" d="M0 2H4L29 18L34 2H38"/></svg>
      <svg class="tail wide" viewBox="0 0 44 70" aria-hidden="true"><path class="fill" d="M45 12H42L4 62L42 48H45Z"/><path class="line" d="M42 6V12L4 62L42 48V54"/></svg>
    </section>
    <ol class="panels" aria-label="Your last ${PANELS} shifts">${'<li><button type="button"></button></li>'.repeat(PANELS)}</ol>
    <ol class="week" aria-label="This week"></ol>
    <div class="say"><p role="status"></p></div>
    <div class="main"><button type="button"></button></div>
    <div class="rest"><button type="button"></button><button type="button"></button></div>`;
  const get = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const panels = [...root.querySelectorAll<HTMLButtonElement>(".panels button")];
  const main = get<HTMLButtonElement>(".main button");
  const [left, right] = [...root.querySelectorAll<HTMLButtonElement>(".rest button")] as [HTMLButtonElement, HTMLButtonElement];
  let looking: number | null = null; // the panel she tapped, by its place in the grid
  let landed = false; // the sandwich for the line being sent has come to rest

  const view = () => {
    const { written, sending } = book.page.get();
    const all = shifts(sending ? [...written, sending] : written);
    const from = Math.max(0, all.length - PANELS);
    return { all, seen: all.slice(from), now: all.length - 1 - from };
  };

  function draw() {
    const { written, sending, problem, ready } = book.page.get();
    const { all, seen, now } = view();
    const can = open(all, book.now());
    const today = all.at(-1);
    const next = can.includes("in"); // no shift is open

    get(".total").textContent = total(owed(sending && !landed ? shifts(written) : all));

    panels.forEach((panel, i) => {
      const shift = seen[i];
      const state = !shift ? "blank" : worked(shift) ? "worked" : shift.lunch ? "ate" : "waiting";
      const mark = state === "worked" ? WHOLE : state === "ate" ? CRUMBS : "";
      const note = shift && late(shift) ? '<span class="late" data-content>late</span>' : "";
      if (panel.dataset.state !== state) panel.innerHTML = mark + note;
      panel.dataset.state = state;
      panel.toggleAttribute("data-now", i === now || (all.length === 0 && i === 0));
      panel.setAttribute("aria-pressed", String(looking === i));
      panel.setAttribute("aria-label", shift ? `${says.day(shift.in.at)}. ${lunchOf(shift, says)}` : "No shift yet");
      panel.disabled = !shift;
    });

    const picked = looking === null ? undefined : seen[looking];
    get(".say p").innerHTML = problem ?? (picked ? data(`${says.weekday(picked.in.at)}. ${lunchOf(picked, says)}`) : line(today, all));

    // The main button never becomes a different action under a second tap: it goes quiet instead.
    const lead: Kind = next ? "in" : "no-lunch";
    main.textContent = next && book.sample && today ? "Start over" : !next && today?.lunch && !sending ? "Lunch logged" : LABELS[lead];
    main.dataset.does = next && book.sample && today ? "restart" : lead;
    main.disabled = !ready || sending !== null || (main.dataset.does !== "restart" && !can.includes(lead));
    left.textContent = LABELS["got-lunch"];
    left.dataset.does = "got-lunch";
    left.hidden = !can.includes("got-lunch");
    right.textContent = LABELS.out;
    right.dataset.does = "out";
    right.hidden = !can.includes("out");
    left.disabled = right.disabled = !ready || sending !== null;

    get(".week").innerHTML = seen.slice(-5).map((s) => `<li data-content><span>${says.weekday(s.in.at)}</span> <span>${lunchOf(s, says)}</span></li>`).join("");
  }

  const data = (text: string) => `<span data-content>${text}</span>`;

  function line(today: Shift | undefined, all: Shift[]): string {
    if (!today) return "No shifts yet. Tap when you start.";
    const waiting = book.page.get().sending !== null;
    if (today.out) return waiting ? "Sending…" : `Out at ${data(says.time(today.out.at))}. Nobody can change that.`;
    if (!today.lunch) return `Today, in at ${data(says.time(today.in.at))}`;
    if (waiting) return "Sending…";
    if (worked(today)) return `No lunch at ${data(says.short(today.lunch.at))}. That’s ${data(spoken(owed(all)))} they owe you.`;
    return `Got lunch at ${data(says.time(today.lunch.at))}. Nothing owed for today.`;
  }

  /** The sandwich lands from 24 px above in 3 hard steps, and the total swaps on the last one. */
  async function land() {
    const mark = panels[view().now]?.querySelector("svg");
    if (mark && !still.matches) {
      const beat = parseFloat(getComputedStyle(root).getPropertyValue("--beat"));
      await mark.animate([{ transform: "translateY(-24px)" }, { transform: "none" }], { duration: beat * 3, easing: "steps(3, end)" }).finished.catch(() => undefined);
    }
    landed = true;
    draw();
  }

  root.onclick = (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled) return;
    const at = panels.indexOf(button);
    if (at >= 0) {
      looking = looking === at || at === view().now ? null : at;
      draw();
      return;
    }
    if (button.dataset.does === "restart") return book.restart();
    looking = null;
    landed = false;
    void book.write(button.dataset.does as Kind);
    void land();
  };
  book.page.subscribe(draw);
  draw();
}

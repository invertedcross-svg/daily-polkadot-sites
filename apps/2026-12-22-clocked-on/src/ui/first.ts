// The first screen: 20 panels, one per shift, and the button that fills today's.

import { current, late, open, owed, shifts, worked, type Kind, type Shift } from "../domain/shifts.ts";
import { shown, type Book } from "../state/book.ts";
import type { Go } from "./go.ts";
import { header, SIDE_TAIL } from "./parts.ts";
import { CRUMBS, WHOLE } from "./sandwich.ts";
import { askSheet } from "./sheets.ts";
import { backedBy, clockIn, esc, LABELS, lunchOf, problem as problemWords, total } from "../words.ts";

const PANELS = 20;
const still = matchMedia("(prefers-reduced-motion: reduce)");

/** `note` is something to say first, such as the result of the screen she came from. */
export function showFirst(root: HTMLElement, book: Book, go: Go, note: string | null = null): () => void {
  const says = clockIn(book.d.zone);
  root.innerHTML = `
    ${header("Clocked On", book.d.sample)}
    <section class="balloon" aria-label="Owed">
      <p class="total" data-content></p>
      <p class="for">owed for lunches you worked</p>
      <svg class="tail" viewBox="0 0 40 24" aria-hidden="true"><path class="fill" d="M4 -1H34V2L29 18L4 2Z"/><path class="line" d="M0 2H4L29 18L34 2H38"/></svg>
      ${SIDE_TAIL}
    </section>
    <ol class="panels" aria-label="Your last ${PANELS} shifts">${'<li><button type="button"></button></li>'.repeat(PANELS)}</ol>
    <ol class="week" aria-label="This week"></ol>
    <div class="say"><p role="status"></p></div>
    <div class="main"><button type="button"></button></div>
    <div class="rest"><button type="button"></button><button type="button"></button></div>
    <nav class="also" aria-label="More to do"><button type="button" data-go="late"></button><button type="button" data-go="payday">Check a pay stub</button><button type="button" data-go="more">More</button></nav>`;
  const get = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const panels = [...root.querySelectorAll<HTMLButtonElement>(".panels button")];
  const main = get<HTMLButtonElement>(".main button");
  const [left, right] = [...root.querySelectorAll<HTMLButtonElement>(".rest button")] as [HTMLButtonElement, HTMLButtonElement];
  let looking: number | null = null; // the panel she tapped, by its place in the grid
  let moving: Animation | null = null;
  let who: string | null = null; // the coworker who backed her up before
  const meet = () => void book.d.backup.pair().then((p) => { who = p?.name ?? null; draw(); });
  meet();
  let quiet = false; // just after a line, so a second tap can't press what the button turned into
  let landed = false; // the sandwich for the line being sent has come to rest

  const view = () => {
    const all = shown(book.page.get());
    const from = Math.max(0, all.length - PANELS);
    // The line being sent can belong to an earlier day, when it is a late one.
    const sending = book.page.get().sending;
    const filling = sending ? all.findIndex((s) => s.lunch === sending) : -1;
    return { all, seen: all.slice(from), now: all.length - 1 - from, filling: filling - from };
  };

  function draw() {
    const { written, sending, problem, ready, loading } = book.page.get();
    const { all, seen, now } = view();
    const can = open(all, book.now());
    const today = all.at(-1);
    const next = can.includes("in"); // no shift is open
    const reading = loading && written.length === 0 && !ready;

    get(".total").textContent = reading ? "\u00a0" : total(owed(sending && !landed ? shifts(written) : all));

    panels.forEach((panel, i) => {
      const shift = seen[i];
      const state = !shift ? "blank" : worked(shift) ? "worked" : shift.lunch ? "ate" : "waiting";
      const mark = state === "worked" ? WHOLE : state === "ate" ? CRUMBS : "";
      const isNow = i === now || (all.length === 0 && i === 0);
      const strip = shift && late(shift) ? "added late" : "";
      if (panel.dataset.state !== state || panel.dataset.strip !== strip) panel.innerHTML = mark + (strip ? `<span class="strip" data-content>${strip}</span>` : "");
      panel.dataset.state = state;
      panel.dataset.strip = strip;
      panel.toggleAttribute("data-now", isNow);
      panel.setAttribute("aria-pressed", String(looking === i));
      panel.setAttribute("aria-label", shift ? `${isNow ? "today, " : ""}${says.day(shift.at)}. ${lunchOf(shift, says)}. ${backedBy(shift)}`.trim() : isNow ? "today, no shift yet" : "No shift yet");
      panel.disabled = !shift;
    });

    const picked = looking === null ? undefined : seen[looking];
    const say = get(".say p");
    // The line sits under the panel it talks about.
    const about = picked ? looking! : now;
    say.dataset.side = !problem && !note && about >= 0 && about % 5 > 2 ? "right" : "left";
    say.innerHTML = note && !picked ? esc(note) : problem ? problemWords(problem, says) : picked ? data(`${says.day(picked.at)}. ${lunchOf(picked, says)}. ${esc(backedBy(picked))}`) : reading ? "Opening your log…" : line(today);

    // The main button is always the next thing to log, and stays off for a moment after each line.
    const lead: Kind = next ? "in" : can.includes("no-lunch") || sending ? "no-lunch" : "out";
    const over = next && book.d.sample && today;
    const does = problem?.what === "locked" ? "code" : problem?.what === "offline" ? "again" : over ? "restart" : lead;
    main.textContent = does === "code" ? "Enter the password" : does === "again" ? (loading ? "Reconnecting…" : `Reconnect to ${lead === "in" ? "clock in" : lead === "out" ? "clock out" : "log lunch"}`) : does === "restart" ? "Start over" : LABELS[lead];
    main.dataset.does = does;
    main.disabled = quiet || (does === lead ? !ready || sending !== null || !can.includes(lead) : does === "again" && loading);

    // Once lunch is in, the left button asks someone to back it up.
    const lunch = current(all, book.now())?.lunch;
    const { asked } = book.page.get();
    const asking = !!lunch && lunch.kind === "no-lunch" && !today?.backed;
    const isAsked = asking && asked?.index === lunch.index && asked.reached;
    left.textContent = !asking ? LABELS["got-lunch"] : isAsked ? "Ask someone else" : who ? `Ask ${first(who)} to confirm` : "Link for a coworker";
    left.dataset.does = isAsked ? "ask-other" : asking ? "ask" : "got-lunch";
    left.hidden = does === "again" || !(asking || can.includes("got-lunch"));
    right.textContent = LABELS.out;
    right.dataset.does = "out";
    right.hidden = does === "again" || lead === "out" || !can.includes("out");
    left.disabled = !ready || sending !== null;
    right.disabled = !ready || sending !== null;

    // Someone with a log and a new phone signs in here. Nobody is asked to before they tap.
    const away = !book.d.sample && !book.page.get().who && !loading;
    const side = get<HTMLButtonElement>(".also button");
    side.textContent = away ? "Open my log" : "Log a past lunch";
    side.dataset.go = away ? "find" : "late";
    // Offered only when they can do something: a late lunch needs a signal, a pay stub needs shifts.
    side.hidden = does === "again";
    get("[data-go=payday]").hidden = all.length === 0;

    get(".week").innerHTML = seen.slice(-5).map((s) => `<li data-content><span>${says.weekday(s.at)}</span> <span>${esc(`${lunchOf(s, says)}${s.backed ? `. ${backedBy(s)}` : ""}`)}</span></li>`).join("");
  }

  const data = (text: string) => `<span data-content>${text}</span>`;
  const first = (name: string | null) => (name ?? "").split(" ")[0]!;

  function line(today: Shift | undefined): string {
    if (!today) return "Each square is a shift.";
    if (book.page.get().sending !== null) return "Sending…";
    if (today.out) return `Out at ${data(says.time(today.out.at))}. Nobody can change that.`;
    if (!today.lunch) return "";
    if (today.backed) return data(`${esc(first(today.backed.name))} backs you up.`);
    if (late(today)) return data(`${lunchOf(today, says)}.`);
    const { asked } = book.page.get();
    if (asked?.index === today.lunch.index && asked.reached) return data(`Asked ${esc(first(asked.name))}.`);
    if (worked(today)) return `No lunch at ${data(says.time(today.lunch.at))}.`;
    return `Got lunch at ${data(says.time(today.lunch.at))}.`;
  }

  /** The sandwich lands from 24 px above in 3 hard steps, and the total swaps on the last one. */
  async function land() {
    const { filling } = view();
    const mark = panels[filling]?.querySelector("svg");
    if (mark && !still.matches) {
      // The build may write 100ms as .1s.
      const set = getComputedStyle(root).getPropertyValue("--beat").trim();
      const beat = parseFloat(set) * (set.endsWith("ms") ? 1 : 1000);
      moving = mark.animate([{ transform: "translateY(-24px)" }, { transform: "none" }], { duration: beat * 3, easing: "steps(3, end)" });
      await moving.finished.catch(() => undefined);
    }
    landed = true;
    draw();
  }

  root.onclick = (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled || button.closest("dialog")) return;
    moving?.finish(); // a tap skips to the end
    const to = button.dataset.go;
    if (to === "late" || to === "payday" || to === "more") return go(to);
    note = null;
    if (to === "find") return void book.find();
    const at = panels.indexOf(button);
    if (at >= 0) {
      looking = looking === at ? null : at;
      draw();
      return;
    }
    const does = button.dataset.does;
    if (does === "restart") return go("restart");
    if (does === "code") return go("more");
    if (does === "again") return void book.load();
    looking = null;
    if (does === "ask") return void askSheet(root, book, who === null ? null : first(who)).then(meet);
    if (does === "ask-other") return void askSheet(root, book, null, true).then(meet);
    landed = false;
    quiet = true;
    void book.write(does as Kind).finally(() => setTimeout(() => { quiet = false; draw(); }, 700));
    void land();
  };
  const stop = book.page.subscribe(draw);
  draw();
  return stop;
}

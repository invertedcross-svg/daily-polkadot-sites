// The first screen: 20 panels, one per shift, and the button that fills today's.

import { canReopen, current, isLunch, late, open, owed, shifts, worked, type Kind, type Shift } from "../domain/shifts.ts";
import { shown, type Book } from "../state/book.ts";
import type { Go } from "./go.ts";
import { balloon, header, PANELS, picture, stateOf, told as inWords } from "./parts.ts";
import { BITTEN, WHOLE } from "./sandwich.ts";
import { askSheet, fixSheet, keepSheet } from "./sheets.ts";
import { offerFor, type Known, type Offer } from "../state/offer.ts";
import { reminder } from "../state/reminder.ts";
import { backedBy, clockIn, esc, first, LABELS, lunchOf, problem as problemWords, SAY, total } from "../words.ts";

const still = matchMedia("(prefers-reduced-motion: reduce)");

/** `note` is something to say first, such as the result of the screen she came from. */
export function showFirst(root: HTMLElement, book: Book, go: Go, note: string | null = null): () => void {
  const says = clockIn(book.d.zone);
  root.innerHTML = `
    ${header("Clocked On", book.d.sample)}
    ${balloon("", "owed for lunches you worked", "Owed")}
    <ol class="panels" aria-label="Your last ${PANELS} shifts">${'<li><button type="button"></button></li>'.repeat(PANELS)}</ol>
    <ol class="week" aria-label="This week"></ol>
    <div class="say"><p role="status"></p><button type="button" class="wrong" data-does="fix">${SAY.wrong}</button></div>
    <div class="main"><button type="button"></button></div>
    <div class="rest"><button type="button"></button><button type="button"></button></div>
    <ul class="key" hidden><li><span class="panel" data-state="worked">${WHOLE}</span>${LABELS["no-lunch"]}</li><li><span class="panel" data-state="ate">${BITTEN}</span>${LABELS["got-lunch"]}</li></ul>
    <div class="offer" hidden></div>
    <nav class="also" aria-label="More to do"><button type="button" data-go="late"></button><button type="button" data-go="payday">Pay stub</button><button type="button" data-go="more">More</button></nav>`;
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
  let known: Known | null = null; // what the offer under the buttons depends on
  let told: string | null = null; // what came of the last offer she took
  const learn = async () => {
    const { kv } = book.d;
    known = { chat: (await kv.get<boolean>("chat-shown")) === true, remind: await reminder(kv), kept: await book.kept() };
    draw();
  };
  void learn();

  const view = () => {
    const all = shown(book.page.get());
    // Today is always the last panel, where the balloon points. A new log has blank ones ahead of it.
    const from = all.length ? all.length - PANELS : 1 - PANELS;
    // The line being sent can belong to an earlier day, when it is a late one.
    const sending = book.page.get().sending;
    const filling = sending ? all.findIndex((s) => s.lunch === sending) : -1;
    return { all, seen: Array.from({ length: PANELS }, (_, i) => all[from + i]), now: PANELS - 1, filling: filling < 0 ? -1 : filling - from };
  };

  function draw() {
    const { written, sending, problem, ready, loading, held } = book.page.get();
    const { all, seen, now } = view();
    const can = open(all, book.now());
    const today = all.at(-1);
    const next = can.includes("in"); // no shift is open
    const reading = loading && written.length === 0 && !ready;

    get(".total").textContent = reading ? "\u00a0" : total(owed(sending && !landed ? shifts(written) : all));

    panels.forEach((panel, i) => {
      const shift = seen[i];
      const isNow = i === now;
      // A lunch that waits for a signal shows with no color: it isn't in the log yet.
      const waits = isNow && held && shift && !shift.lunch;
      const state = !shift ? "blank" : waits ? "held" : stateOf(shift);
      // The day of the month, so the squares read as days to tap.
      const inside = (waits ? (held.kind === "no-lunch" ? WHOLE : BITTEN) : shift ? picture(shift) : "") + (shift ? `<span class="number" data-content aria-hidden="true">${says.number(shift.at)}</span>` : "");
      const looks = `${state} ${inside.length} ${shift?.at}`;
      if (panel.dataset.looks !== looks) panel.innerHTML = inside;
      panel.dataset.state = state;
      panel.dataset.looks = looks;
      panel.toggleAttribute("data-now", isNow);
      panel.setAttribute("aria-pressed", String(looking === i));
      panel.setAttribute("aria-label", shift ? `${isNow ? "today, " : ""}${says.day(shift.at)}. ${lunchOf(shift, says)}. ${backedBy(shift)}`.trim() : isNow ? "today, no shift yet" : "No shift yet");
      panel.disabled = !shift;
    });

    const picked = looking === null ? undefined : seen[looking];
    const say = get(".say p");
    say.innerHTML = note && !picked ? esc(note) : picked && held ? about(picked) : held ? waiting(held) : canHold() ? "No signal. Tap anyway: it sends later." : problem ? problemWords(problem, says) : picked ? about(picked) : reading ? "Opening your log…" : line(today);

    // One tap can be put right, once: the lunch of the shift the line talks about, or an "out" just now.
    const shift = picked ?? today;
    get(".wrong").style.visibility = quiet ? "hidden" : ""; // its place is kept, so the line beside it breaks once
    get(".wrong").hidden = !ready || sending !== null || problem !== null || (note !== null && !picked) || !shift || !(shift.lunch ? !shift.fixed : shift === today && canReopen(all, book.now()));

    // The main button is always the next thing to log, and stays off for a moment after each line.
    const lead: Kind = next ? "in" : can.includes("no-lunch") || sending ? "no-lunch" : "out";
    const does = problem?.what === "locked" ? "code" : problem?.what === "offline" && !canHold() ? "again" : lead;
    face(main, does === "code" ? "Enter the password" : does === "again" ? (loading ? "Reconnecting…" : held ? "Reconnect to send" : `Reconnect to ${lead === "in" ? "clock in" : "clock out"}`) : LABELS[lead], does === "no-lunch" ? WHOLE : "");
    main.dataset.does = does;
    main.disabled = quiet || (does === lead ? !(ready || canHold()) || sending !== null || !can.includes(lead) : does === "again" && loading);

    // Once lunch is in, the left button asks someone to back it up.
    const lunch = current(all, book.now())?.lunch;
    const { asked } = book.page.get();
    const asking = !sending && !!lunch && lunch.kind === "no-lunch" && !today?.backed;
    const isAsked = asking && asked?.index === lunch.index && asked.reached;
    face(left, !asking ? LABELS["got-lunch"] : isAsked ? "Ask someone else" : who ? `Ask ${first(who)} to confirm` : "Link for a coworker", asking ? "" : BITTEN);
    left.dataset.does = isAsked ? "ask-other" : asking ? "ask" : "got-lunch";
    left.hidden = does === "again" || !(asking || can.includes("got-lunch") || (sending && isLunch(sending.kind)));
    right.textContent = canHold() ? (loading ? "Reconnecting…" : "Reconnect") : LABELS.out;
    right.dataset.does = canHold() ? "again" : "out";
    right.hidden = does === "again" || lead === "out" || !can.includes("out");
    left.disabled = quiet || !(ready || canHold()) || sending !== null;
    right.disabled = quiet || (canHold() ? loading : !ready || sending !== null);
    get(".rest").hidden = left.hidden && right.hidden;
    get(".key").hidden = all.length > 0 || reading;

    // Someone with a log and a new phone signs in here. Nobody is asked to before they tap.
    const away = !book.d.sample && !book.page.get().who && !loading;
    const side = get<HTMLButtonElement>(".also button");
    side.textContent = away ? "Open my log" : "Past lunch";
    side.dataset.go = away ? "find" : "late";
    // Offered only when they can do something: a late lunch needs a signal, a pay stub needs shifts.
    side.hidden = problem?.what === "offline";
    get("[data-go=payday]").hidden = all.length === 0;

    // While a line goes out the offer stays where it is, switched off: nothing under her thumb moves.
    if (!sending) offer(known && ready ? offerFor(all, written.length, book.now(), known) : null);
    for (const x of get(".offer").querySelectorAll<HTMLInputElement | HTMLButtonElement>("button, input")) x.disabled = sending !== null;

    const week = all.slice(-5);
    get(".week").hidden = week.length === 0;
    get(".week").innerHTML = week.map((s) => `<li data-content><span>${says.weekday(s.at)}</span> <span>${inWords(s, says)}</span></li>`).join("");
  }

  const data = (text: string) => `<span data-content>${text}</span>`;
  const about = (s: Shift) => data(`${says.day(s.at)}. ${inWords(s, says)}${s.backed ? "" : "."}`);
  /** With no signal, today's lunch can still be tapped: it waits on the phone. */
  const canHold = (): boolean => {
    const p = book.page.get();
    return p.problem?.what === "offline" && !p.held && !p.sending && open(shown(p), book.now()).includes("no-lunch");
  };
  const waiting = (h: { kind: "no-lunch" | "got-lunch"; at: number }) => `${LABELS[h.kind]} at ${data(says.time(h.at))} is saved here. It sends once you’re back online.`;
  /** A button's words, with the picture its tap puts in today's panel. */
  const face = (button: HTMLElement, words: string, mark: string) => {
    if (button.dataset.words === words) return;
    button.dataset.words = words;
    button.innerHTML = `${mark && `<span class="mini">${mark}</span>`}<span>${esc(words)}</span>`;
  };

  function offer(what: Offer | null) {
    const box = get(".offer");
    const shows = told ?? what ?? "";
    box.hidden = shows === "";
    if (box.dataset.shows === shows) return;
    box.dataset.shows = shows;
    box.innerHTML = told ? `<p role="status">${told}</p>` : what === "chat" ? '<p>Next time, text “no lunch”</p><button type="button" class="plain" data-take="chat">Find the chat</button>'
      : what === "remind" ? '<label for="remind">Ask me about lunch at</label><input id="remind" type="time" value="12:45"><button type="button" class="plain" data-take="remind">Turn on</button>'
      : what === "keep" ? `<p>${SAY.wiped}</p><button type="button" class="plain" data-take="keep">${SAY.save}</button>` : "";
  }
  async function take(what: Offer) {
    if (what === "keep") { await keepSheet(root, book); return learn(); }
    if (what === "chat") {
      if (!(await book.d.openRoom())) told = book.d.sample ? "That works in the Polkadot app." : "Find Clocked On in your Polkadot app’s chats.";
      await book.d.kv.set("chat-shown", true);
    } else {
      const [h, m] = get<HTMLInputElement>("#remind").value.split(":").map(Number);
      if (h === undefined || m === undefined || Number.isNaN(h)) return;
      await book.remind(h * 60 + m);
      told = SAY.asks;
    }
    return learn();
  }

  function line(today: Shift | undefined): string {
    if (!today) return "Each square is a shift.";
    if (book.page.get().sending !== null) return "Sending…";
    if (today.out) return `Out at ${data(says.time(today.out.at))}. Payroll can’t edit that.`;
    if (!today.lunch) return about(today);
    if (today.backed) return data(`${esc(first(today.backed.name))} backs you up.`);
    if (late(today) || today.fixed) return data(`${inWords(today, says)}.`);
    const { asked } = book.page.get();
    if (asked?.index === today.lunch.index && asked.reached) return data(`Asked ${esc(first(asked.name ?? ""))}.`);
    if (worked(today)) return `No lunch at ${data(says.time(today.lunch.at))}. Payroll can’t edit that.`;
    return `Got lunch at ${data(says.time(today.lunch.at))}.`;
  }

  /** The sandwich lands from 24 px above in 3 hard steps, and the total swaps on the last one. */
  async function land() {
    const { filling } = view();
    const mark = panels[filling]?.querySelector("svg");
    if (mark && !still.matches) {
      moving = mark.animate([{ transform: "translateY(-24px)" }, { transform: "none" }], { duration: beatOf() * 3, easing: "steps(3, end)" });
      await moving.finished.catch(() => undefined);
    }
    landed = true;
    // The balloon takes the panel's yellow as the number changes, for four beats, and drops it at once.
    if (mark && !still.matches && book.page.get().sending?.kind === "no-lunch") {
      const box = get(".balloon");
      box.toggleAttribute("data-hit", true);
      setTimeout(() => box.removeAttribute("data-hit"), beatOf() * 4);
    }
    draw();
  }
  /** One hard step, in milliseconds. The build may write 100ms as .1s. */
  const beatOf = () => {
    const set = getComputedStyle(root).getPropertyValue("--beat").trim();
    return parseFloat(set) * (set.endsWith("ms") ? 1 : 1000);
  };

  root.onclick = (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled || button.closest("dialog")) return;
    moving?.finish(); // a tap skips to the end
    const to = button.dataset.go;
    if (to === "late" || to === "payday" || to === "more") return go(to);
    if (button.dataset.take) return void take(button.dataset.take as Offer);
    note = told = null;
    if (to === "find") return void book.find();
    const at = panels.indexOf(button);
    if (at >= 0) {
      looking = looking === at ? null : at;
      draw();
      return;
    }
    const does = button.dataset.does;
    if (does === "code") return go("more");
    if (does === "again") return void book.load();
    if (does === "fix") {
      const { all, seen } = view();
      const shift = looking === null ? all.at(-1) : seen[looking];
      return shift && void fixSheet(root, book, shift, shift === all.at(-1) && canReopen(all, book.now()));
    }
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

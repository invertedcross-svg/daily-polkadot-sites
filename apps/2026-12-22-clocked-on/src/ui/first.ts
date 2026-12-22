// The first screen: 20 panels, one per shift, and the button that fills today's.

import { canReopen, current, isLunch, late, open, owed, shifts, worked, type Kind, type Shift } from "../domain/shifts.ts";
import { ahead, shown, type Book, type Held } from "../state/book.ts";
import type { Go } from "./go.ts";
import { balloon, header, marks, newestFirst, PANELS, picture, spelled, stateOf, strip, told as inWords } from "./parts.ts";
import { BANG, BITTEN, WHOLE } from "./sandwich.ts";
import { askSheet, fixSheet, keepSheet, remindSheet } from "./sheets.ts";
import { offerFor, type Known, type Offer } from "../state/offer.ts";
import { reminder } from "../state/reminder.ts";
import { clockIn, esc, first, LABELS, problem as problemWords, SAY, stamp, total } from "../words.ts";

const still = matchMedia("(prefers-reduced-motion: reduce)");

/** `note` is something to say first, such as the result of the screen she came from. */
export function showFirst(root: HTMLElement, book: Book, go: Go, note: string | null = null): () => void {
  const says = clockIn(book.d.zone);
  root.innerHTML = `
    ${header("Clocked On", book.d.sample)}
    ${balloon("", "of lunches worked through", "Lunches worked through")}
    <ol class="panels" aria-label="Your last ${PANELS} shifts, newest week first">${'<li><button type="button" class="panel"></button></li>'.repeat(PANELS)}</ol>
    <ol class="week" aria-label="The shifts before"></ol>
    <div class="say"><p role="status"></p><button type="button" class="wrong"></button></div>
    <div class="main"><button type="button"></button></div>
    <div class="slot">
      <div class="rest"><button type="button"></button><button type="button"></button></div>
      <ul class="key" hidden><li><span class="panel" data-state="worked">${WHOLE}</span>${LABELS["no-lunch"]}</li><li><span class="panel" data-state="ate">${BITTEN}</span>${LABELS["got-lunch"]}</li></ul>
      <div class="offer" hidden></div>
    </div>
    <nav class="also" aria-label="More to do"><button type="button" data-go="late"></button><button type="button" data-go="payday">Pay stub</button><button type="button" data-go="more">More</button></nav>`;
  const get = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const panels = newestFirst([...root.querySelectorAll<HTMLButtonElement>(".panels button")]); // oldest to newest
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
    const all = ahead(book.page.get());
    // Today is always the last panel, where the balloon points. A new log has blank ones ahead of it.
    const from = all.length ? all.length - PANELS : 1 - PANELS;
    // The line being sent can belong to an earlier day, when it is a late one.
    const sending = book.page.get().sending;
    const filling = sending ? all.findIndex((s) => s.lunch === sending) : -1;
    return { all, seen: Array.from({ length: PANELS }, (_, i) => all[from + i]), now: PANELS - 1, filling: filling < 0 ? -1 : filling - from };
  };

  function draw() {
    const page = book.page.get();
    const { written, sending, problem, ready, loading, held } = page;
    const { all, seen, now } = view();
    const can = open(all, book.now());
    const today = all.at(-1);
    const next = can.includes("in"); // no shift is open
    const reading = loading && written.length === 0 && !ready;
    const offline = problem?.what === "offline"; // whatever she taps waits on the phone
    const failed = problem !== null && (problem.what === "not-sent" ? !problem.late && isLunch(problem.kind) : problem.what === "unsent" && isLunch(problem.kind));

    get(".total").textContent = reading ? "\u00a0" : total(owed(sending && !landed ? shifts(written) : shown(page)));
    get(".for").innerHTML = all.length || reading ? "of lunches worked through" : "of lunches worked through.<br>Nobody can edit the times.";

    panels.forEach((panel, i) => {
      const shift = seen[i];
      const isNow = i === now;
      // A lunch that waits for a signal shows with no color: it isn't in the log yet.
      const waits = held.length > 0 && !!shift?.lunch && shift.lunch !== sending && shift.lunch.index >= written.length;
      const missed = isNow && failed && !!shift && !shift.lunch;
      const state = !shift ? "blank" : waits ? "held" : stateOf(shift);
      const inside = (missed ? BANG : shift ? picture(shift) : "") + (shift ? strip(says.number(shift.at), marks(shift)) : isNow && !reading ? strip(says.number(book.now())) : "");
      const looks = `${state} ${inside.length} ${shift?.at}`;
      if (panel.dataset.looks !== looks) panel.innerHTML = inside;
      panel.dataset.state = state;
      panel.dataset.looks = looks;
      panel.toggleAttribute("data-now", isNow);
      panel.toggleAttribute("data-on", looking === i);
      panel.setAttribute("aria-pressed", String(looking === i));
      panel.setAttribute("aria-label", shift ? `${isNow ? "today, " : ""}${spelled(shift, says)}` : isNow ? `today, ${says.day(book.now())}. No shift yet` : "No shift yet");
      panel.disabled = !shift;
    });

    const picked = looking === null ? undefined : seen[looking];
    const bad = problem !== null && !picked && note === null;
    const say = get(".say");
    say.toggleAttribute("data-bad", bad);
    const words = note !== null && !picked ? esc(note) : picked ? about(picked) : sending ? "Sending…" : held.length && (offline || !problem) ? waiting(held.at(-1)!) : problem ? problemWords(problem, says) : reading ? "Opening your log…" : line(today);
    if (say.dataset.words !== words + bad) {
      say.dataset.words = words + bad;
      say.querySelector(".bang")?.remove();
      if (bad) say.insertAdjacentHTML("afterbegin", BANG);
      const p = say.querySelector("p")!;
      p.innerHTML = words;
      p.toggleAttribute("data-content", words.startsWith("<span data-content>") && words.endsWith("</span>")); // all of it is from her log
    }

    // One tap can be put right, once: the lunch of the shift the line talks about, or an "out" just now.
    // With no signal, the same place holds the way to look for one.
    const shift = picked ?? today;
    const wrong = get<HTMLButtonElement>(".wrong");
    wrong.textContent = offline ? (loading ? "Reconnecting…" : "Reconnect") : SAY.wrong;
    wrong.dataset.does = offline ? "again" : "fix";
    wrong.disabled = offline && loading;
    wrong.style.visibility = quiet && !offline ? "hidden" : ""; // its place is kept, so the line beside it breaks once
    wrong.hidden = !offline && (!ready || sending !== null || problem !== null || (note !== null && !picked) || !shift || !(shift.lunch ? !shift.fixed : shift === today && canReopen(all, book.now())));

    // The main button is always the next thing to log, and stays off for a moment after each line.
    const lead: Kind = next ? "in" : can.includes("no-lunch") || sending ? "no-lunch" : "out";
    const does = problem?.what === "locked" ? "code" : lead;
    face(main, does === "code" ? "Enter the password" : LABELS[lead], does === "no-lunch" ? WHOLE : "");
    main.dataset.does = does;
    main.disabled = quiet || (does === lead && (!(ready || offline) || sending !== null || !can.includes(lead)));

    // Once lunch is in, the left button asks someone to back it up.
    const lunch = current(all, book.now())?.lunch;
    const { asked } = book.page.get();
    const asking = !sending && !offline && !!lunch && lunch.kind === "no-lunch" && !today?.backed;
    const isAsked = asking && asked?.index === lunch.index && asked.reached;
    const askWords = isAsked ? "Link for someone else" : who ? `Ask ${first(who)} to confirm` : "Link for a coworker";
    face(left, asking ? askWords : LABELS["got-lunch"], asking ? "" : BITTEN);
    left.dataset.does = isAsked ? "ask-other" : asking ? "ask" : "got-lunch";
    left.hidden = !(asking || can.includes("got-lunch") || (sending && isLunch(sending.kind)));
    right.textContent = LABELS.out;
    right.dataset.does = "out";
    right.hidden = lead === "out" || !can.includes("out");
    left.disabled = right.disabled = quiet || !(ready || offline) || sending !== null;
    const answers = !left.hidden || !right.hidden;
    get(".rest").hidden = !answers;
    get(".key").hidden = all.length > 0 || reading || offline;

    // Someone with a log and a new phone signs in here. Nobody is asked to before they tap.
    const away = !book.d.sample && !book.page.get().who && !loading;
    const side = get<HTMLButtonElement>(".also button");
    side.textContent = away ? SAY.mine : "Past lunch";
    side.dataset.go = away ? "find" : "late";
    // Offered only when they can do something: a late lunch needs a signal, a pay stub needs shifts. The others keep their places.
    side.style.visibility = offline ? "hidden" : "";
    get("[data-go=payday]").style.visibility = all.length === 0 ? "hidden" : "";

    // One thing at a time under the main button: her answers, or what helps next.
    if (!sending) offer(held.length ? "held" : known && ready ? offerFor(all, written.length, book.now(), known) : null);
    if (answers) get(".offer").hidden = true;
    for (const x of get(".offer").querySelectorAll<HTMLButtonElement>("button")) x.disabled = sending !== null;

    // Today is in the line under the panels, so the list has the shifts before it.
    const week = all.slice(-5, -1);
    get(".week").hidden = week.length === 0;
    get(".week").innerHTML = week.map((s) => `<li data-content><span>${says.weekday(s.at)}</span> <span>${inWords(s, says)}</span></li>`).join("");
  }

  const data = (text: string) => `<span data-content>${text}</span>`;
  const about = (s: Shift) => data(`${says.day(s.at)}. ${inWords(s, says)}.`);
  const waiting = (h: Held) => `${LABELS[h.kind]} at ${data(says.time(h.at))} is saved here.`;
  /** A button's words, with the picture its tap puts in today's panel. */
  const face = (button: HTMLElement, words: string, mark: string) => {
    if (button.dataset.words === words) return;
    button.dataset.words = words;
    button.innerHTML = `${mark && `<span class="mini">${mark}</span>`}<span>${esc(words)}</span>`;
  };

  function offer(what: Offer | "held" | null) {
    const box = get(".offer");
    const shows = told ?? what ?? "";
    box.hidden = shows === "";
    if (box.dataset.shows === shows) return;
    box.dataset.shows = shows;
    const one = (words: string, take: Offer, label: string) => `<p>${words}</p><button type="button" class="plain" data-take="${take}">${label}</button>`;
    box.innerHTML = told ? `<p role="status">${told}</p>` : what === "held" ? "<p>It sends while Clocked On is open and you have a signal.</p>"
      : what === "chat" ? one("Next time, text “no lunch”", what, "Find the chat")
      : what === "remind" ? one("Get asked at lunchtime", what, SAY.remind)
      : what === "keep" ? one(SAY.wiped, what, SAY.save) : "";
  }
  async function take(what: Offer) {
    if (what === "keep") await keepSheet(root, book);
    else if (what === "remind") { if (await remindSheet(root, book)) told = SAY.asks; }
    else {
      if (!(await book.d.openRoom())) told = book.d.sample ? "That works in the Polkadot app." : "Find Clocked On in your Polkadot app’s chats.";
      await book.d.kv.set("chat-shown", true);
    }
    return learn();
  }

  function line(today: Shift | undefined): string {
    if (!today) return "Each square is a shift. Clock in to start today’s.";
    if (today.out) return `${data(stamp("Out", today.out, says))}. Payroll can’t edit that.`;
    if (!today.lunch) return about(today);
    if (today.backed || late(today) || today.fixed) return data(`${inWords(today, says)}.`);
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
    const words = button.textContent ?? "";
    if (does === "ask") return void askSheet(root, book, words, who === null ? null : first(who)).then(meet);
    if (does === "ask-other") return void askSheet(root, book, words, null, true).then(meet);
    landed = false;
    quiet = true;
    void book.write(does as Kind).finally(() => setTimeout(() => { quiet = false; draw(); }, 700));
    void land();
  };
  const stop = book.page.subscribe(draw);
  draw();
  return stop;
}

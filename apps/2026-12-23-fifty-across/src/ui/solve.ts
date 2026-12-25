// The puzzle in hand. Until the rest is opened it is one crossword in two windows, with the price in
// the gap between them. Then the halves are one window, in one frame, and the gray comes off row by row.

import type { Listing } from "../chain/fifty.ts";
import { answersIn, enter, erase, inHand, isDone, isPacked, morning, pickUp, show as showLetter, step, tap, turn, type as typeIn, wrongs, type Board, type Hand, type Marks } from "../domain/play.ts";
import { boardFor } from "../state/library.ts";
import type { Shop } from "../state/shop.ts";
import { data, h, put, type Kid } from "./dom.ts";
import { frame } from "./frame.ts";
import { chatDialog, cluesDialog } from "./clues.ts";
import { clueLists, gridRows, type Rows } from "./grid.ts";
import { payDialog } from "./pay.ts";
import { art } from "./pixels.ts";
import type { Sky } from "./sky.ts";
import { finishersDialog, namesWindow, signForm } from "./sign.ts";
import { first, lasted, money, nth, count } from "../words.ts";

export interface Screen { el: HTMLElement; stop(): void }

const KEYS = ["QWERTYUIOP", "ASDFGHJKL", "?ZXCVBNM<"];
/** The hand stays where it was when the halves join, and when the puzzle is opened again. */
const hands = new Map<number, Hand>();

export function solveScreen(shop: Shop, l: Listing, sky: Sky, leave: () => void, openChat: () => Promise<boolean>): Screen {
  const el = h("div.solve");
  let board: Board, hand: Hand, rows: Rows[] = [], lists: ReturnType<typeof clueLists>[] = [];
  let clue: HTMLElement, gap: HTMLElement, flagged: ReadonlySet<number> = new Set(), gapKey = "", whole: boolean | null = null, sheet = false;

  const marks = (): Marks => shop.state.get().marks[l.id]!;
  const go = (next: Hand) => { hand = next; hands.set(l.id, hand); patch(); };
  const press = (key: string) => {
    if (sheet) return;
    const m = marks();
    const next = key === "<" ? erase(board, m, hand) : key === "?" ? showLetter(board, m, hand) : typeIn(board, m, hand, key);
    if (flagged.size) flagged = new Set([...flagged].filter((i) => next.marks.letters[i] === m.letters[i]));
    hand = next.hand;
    hands.set(l.id, hand);
    if (next.marks === m) patch(); else shop.write(l.id, next.marks);
  };

  const onKey = (e: KeyboardEvent) => {
    if (sheet || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
    const arrow = ({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (arrow) { e.preventDefault(); go(step(board, hand, ...arrow)); if (el.contains(document.activeElement)) for (const r of rows) r.focus(hand.cell); return; }
    if (e.key === "Backspace") { e.preventDefault(); press("<"); return; }
    if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); press(e.key.toUpperCase()); }
  };

  /** Builds the windows. Runs when the puzzle arrives and when the halves join. */
  function build(b: Board) {
    const book = shop.state.get().books[l.id]!, front = book.front!, height = b.shape.length / b.width;
    const joins = whole === false && !!book.whole;
    whole = !!book.whole;
    board = b;
    hand = hands.get(l.id) ?? pickUp(b, marks());
    if (whole && inHand(b, hand).cells.some((i) => i >= front.cut * b.width)) hand = enter(b, marks(), inHand(b, hand));
    hands.set(l.id, hand);
    clue = h("p.clue", { "aria-live": "polite" });
    const all = h("button.tool", { "aria-label": "All the clues", "data-does": "clues", onclick: () => { sheet = true; cluesDialog(l.title, board, marks(), hand, front.cut, book.whole, pick, () => { sheet = false; }); } }, art("list"));
    gap = h("div.gap");
    gapKey = "";
    const onTap = (cell: number) => go(tap(board, hand, cell));
    const pick = (id: string) => { const a = board.answers.find((x) => x.id === id); if (a) go(enter(board, marks(), a)); };
    const top = gridRows(b, 0, whole ? height : front.cut, whole ? "The puzzle" : "The free half", onTap);
    const beside = clueLists(b, whole ? "all" : "free", front.cut, pick);
    rows = [top];
    lists = [beside];
    const upper = frame({ name: "top", label: l.title, close: { label: "Back to the puzzles", run: leave }, tool: all, level: 1 }, [data(l.title), ", by ", data(l.by)],
      h("div.play", {},
        h("div.board", {},
          h("div.bar2", {},
            h("button", { "aria-label": "Previous clue", onclick: () => go(turn(board, marks(), hand, -1)) }, art("left")),
            clue,
            h("button", { "aria-label": "Next clue", onclick: () => go(turn(board, marks(), hand, 1)) }, art("right"))),
          top.el),
        beside.el));
    const parts: Kid[] = [upper.el, gap];
    if (!whole) {
      const below = gridRows(b, front.cut, height, "The locked half", null), sealed = clueLists(b, "rest", front.cut, pick);
      rows.push(below);
      lists.push(sealed);
      const helper = front.helper;
      const lower = frame({ name: "rest", label: "The rest of the puzzle, locked" },
        [money(l.price - l.share), " to ", data(first(l.by)), l.share > 0n && [", ", money(l.share), " to ", helper ? data(first(helper)) : "a helper"]].flat(),
        h("div.play", {}, h("div.board", {}, below.el), sealed.el));
      lower.el.classList.add("locked");
      parts.push(lower.el);
    }
    parts.push(keyboard());
    put(el, ...parts);
    el.classList.toggle("whole", whole);
    el.style.setProperty("--w", String(b.width));
    if (joins) {
      // Half a second to a second in all, however tall the grid.
      const step = Math.min(190, 950 / (height - front.cut));
      [...top.el.children].forEach((x, i) => { const y = Math.floor(i / b.width) - front.cut; if (y >= 0 && x.classList.contains("cell")) { x.classList.add("lifts"); (x as HTMLElement).style.setProperty("--after", `${Math.round((y + 1) * step)}ms`); } });
    }
    patch();
  }

  function keyboard(): HTMLElement {
    const named: Record<string, string> = { "?": "Hint: show this letter", "<": "Erase" };
    return h("div.keys", { role: "group", "aria-label": "Letters" }, ...KEYS.map((r) => h("div", {}, ...[...r].map((k) =>
      h(k === "?" ? "button.wide.word" : k in named ? "button.wide" : "button", { "data-k": k === "<" ? "" : k === "?" ? "Hint" : k, "aria-label": named[k] ?? k, onclick: () => press(k) }, k === "<" && art("erase"))))));
  }

  /** What the gap says. It is rebuilt only when that changes, so a button is never swapped under a thumb. */
  function fillGap() {
    const s = shop.state.get(), m = marks(), done = isDone(board, m), bad = isPacked(board, m) && !done && whole ? wrongs(board, m).length : 0;
    const signed = s.signed.includes(l.id), place = (s.finishers[l.id] ?? []).findIndex((f) => f.who === s.me) + 1;
    const now = shop.listing(l.id) ?? l, follows = s.following.includes(l.maker);
    const paid = !whole && s.opened.includes(l.id);
    const key = paid ? "paid" : !whole ? `buy ${now.shelved}` : done ? `done ${signed} ${place} ${follows}` : bad ? `bad ${bad} ${flagged.size > 0}` : `in ${answersIn(board, m)} ${s.net}`;
    if (key === gapKey) return;
    gapKey = key;
    el.classList.toggle("done", done && !!whole);
    if (paid) {
      put(gap, h("p.note", { role: "status" }, "Paid. Fetching the rest."), h("button", { "data-does": "again", onclick: () => void shop.bring(l.id, true) }, "Fetch again"));
    } else if (!whole) {
      put(gap, now.shelved
        ? h("p.note", {}, data(first(l.by)), " has taken the rest off sale.")
        : h("button.go.price", { "data-does": "open", onclick: () => { sheet = true; payDialog(shop, now, () => { sheet = false; }); } }, h("b", { "aria-label": money(l.price) }, ...priced(l.price)), h("span", {}, "Open the rest")));
    } else if (done && signed) {
      put(gap, h("p.note", { role: "status" }, "Signed. ", place > 0 && ["You’re the ", nth(place), " to finish."].join("")),
        h("div.beside", {}, namesWindow(shop, now)),
        h("button", { "data-does": "names", onclick: () => { sheet = true; finishersDialog(shop, now, () => { sheet = false; }); } }, "Who finished"),
        follows ? h("p.note", { role: "status" }, `Following ${first(l.by)}. You’ll hear when the next one is up.`) : h("button.go", { "data-does": "follow", onclick: () => void shop.followMaker(l.maker) }, `Follow ${first(l.by)}`));
    } else if (done) {
      const since = s.since[l.id] ?? 0, words = ["Finished", since > 0 && ` in ${lasted(shop.now() - since)}`];
      if (s.made.includes(l.id) || l.helper === s.me) put(gap, h("p.note", { role: "status" }, ...words, "."));
      else put(gap, signForm(shop, now, words));
    } else if (bad) {
      put(gap, h("p.note", { role: "status" }, count(bad, "square is", "squares are"), " wrong."),
        flagged.size === 0 && h("button.go", { "data-does": "wrong", onclick: () => { flagged = new Set(wrongs(board, marks())); gapKey = ""; patch(); } }, bad === 1 ? "Show it" : "Show them"));
    } else put(gap, h("p.note", {}, `${answersIn(board, m)} of ${count(board.answers.length, "answer")} in.${s.net === "offline" ? " No network." : ""}`),
      s.net !== "offline" && h("button", { "data-does": "chat", onclick: () => { sheet = true; chatDialog(openChat, () => { sheet = false; }); } }, "Solve by chat"));
  }

  function patch() {
    const m = marks(), a = inHand(board, hand), over = !!whole && isDone(board, m), held = over ? null : hand;
    for (const r of rows) r.update(board, m, held, flagged);
    for (const x of lists) x.update(board, m, held, flagged);
    const key = over ? "over" : `${a.id} ${board.clues[a.id] ?? ""}`;
    if (clue.dataset.id !== key) { clue.dataset.id = key; put(clue, over ? "Every answer is in." : h("span", {}, data(a.id, "b"), " ", data(board.clues[a.id] ?? ""))); }
    fillGap();
    // Everything free in this answer is in, and it goes on under the lock.
    gap.querySelector(".price")?.classList.toggle("due", a.cells.some((i) => i >= board.open) && a.cells.every((i) => i >= board.open || m.letters[i]));
    light();
  }
  const light = () => {
    if (!el.isConnected) return;
    const box = gap.getBoundingClientRect(), wide = innerWidth >= 900;
    const m = morning(board, marks()), px = wide ? 3 : 2;
    // The sun stays in the gap: it climbs from the gap's lower edge to its middle, and the land falls away under it.
    const beside = wide && el.classList.contains("done");
    const sun = beside ? innerHeight * 0.62 : box.top + scrollY + Math.min(box.height, 180) * (0.74 - 0.24 * m);
    sky.set(m, { x: box.left + box.width * (wide ? 0.8 : 0.9), y: sun + (62 * m - 14) * px, sun, house: beside });
  };

  const draw = () => {
    const s = shop.state.get(), book = s.books[l.id], b = book && boardFor(book);
    if (!b || !s.marks[l.id]) return;
    if (whole !== !!book.whole) build(b); else patch();
  };
  const stops = [shop.state.subscribe(draw), shop.follow(l.id)];
  document.addEventListener("keydown", onKey);
  const size = new ResizeObserver(() => { for (const x of lists) x.reveal(); light(); });
  size.observe(el);
  draw();
  if (shop.state.get().signed.includes(l.id)) void shop.names(l.id);
  return { el, stop: () => { for (const f of stops) f(); size.disconnect(); document.removeEventListener("keydown", onKey); } };
}

/** The price as a poster sets it: the sign small beside the figure. */
export function priced(units: bigint): Kid[] {
  const s = money(units);
  return s.endsWith("¢") ? [s.slice(0, -1), h("sup", {}, "¢")] : [h("sup", {}, "$"), s.slice(1)];
}

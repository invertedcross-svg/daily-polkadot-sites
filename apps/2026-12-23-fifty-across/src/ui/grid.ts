// The squares of a crossword, or some of its rows. Built once, then patched on every key.

import { inHand, isWhite, type Board, type Hand, type Marks } from "../domain/play.ts";
import { data, h } from "./dom.ts";

export interface Rows { el: HTMLElement; update(b: Board, m: Marks, hand: Hand | null, wrong: ReadonlySet<number>): void; focus(cell: number): void }

export function gridRows(b: Board, from: number, to: number, label: string, onTap: ((cell: number) => void) | null): Rows {
  const w = b.width, numbers = new Map(b.answers.map((a) => [a.cells[0]!, a.n]));
  const cells = new Map<number, HTMLElement>();
  const el = h("div.grid", { role: "group", "aria-label": label, style: `--w:${w}` });
  for (let i = from * w; i < to * w; i++) {
    if (!isWhite(b, i)) { el.append(h("i.black")); continue; }
    const n = numbers.get(i), locked = i >= b.open;
    const letter = !locked && h("b", { "data-content": true });
    const cell = locked || !onTap ? h("span.cell", { "data-n": n }, letter) : h("button.cell", { "data-n": n, tabindex: -1, onclick: () => onTap(i) }, letter);
    if (locked) { cell.classList.add("locked"); cell.setAttribute("aria-hidden", "true"); }
    cells.set(i, cell);
    el.append(cell);
  }
  const was = new Map<number, string>();
  return {
    el,
    focus: (cell) => cells.get(cell)?.focus({ preventScroll: true }),
    update(board, m, hand, wrong) {
      const lit = new Set(hand ? inHand(board, hand).cells : []);
      for (const [i, cell] of cells) {
        const letter = m.letters[i] ?? "", here = hand?.cell === i;
        const now = `${letter}${lit.has(i) ? "l" : ""}${here ? "h" : ""}${wrong.has(i) ? "w" : ""}${m.shown.includes(i) ? "s" : ""}`;
        if (was.get(i) === now) continue;
        was.set(i, now);
        cell.classList.toggle("lit", lit.has(i));
        cell.classList.toggle("here", here);
        cell.classList.toggle("wrong", wrong.has(i));
        cell.classList.toggle("shown", m.shown.includes(i));
        const b2 = cell.querySelector("b");
        if (b2) b2.textContent = letter;
        if (cell instanceof HTMLButtonElement) {
          cell.tabIndex = here ? 0 : -1;
          const n = numbers.get(i);
          cell.setAttribute("aria-label", `${letter || "Empty"}${wrong.has(i) ? ", wrong" : ""}, row ${Math.floor(i / w) + 1}, column ${(i % w) + 1}${n ? `, number ${n}` : ""}`);
        }
      }
      // The keyboard's place goes with the hand, so the ring is never left on an old square.
      if (hand && el.contains(document.activeElement)) cells.get(hand.cell)?.focus({ preventScroll: true });
    },
  };
}

/** Scrolls a list so that a row is near its middle and the row at the top is whole. */
export function scrollToRow(list: HTMLElement, row: HTMLElement): void {
  list.style.paddingBottom = "";
  const under = list.querySelector("h3") ? 34 : 2;
  const end = list.scrollHeight - list.clientHeight;
  const want = Math.min(row.offsetTop - list.clientHeight / 2, end);
  const top = [...list.querySelectorAll<HTMLElement>("li")].find((x) => x.offsetTop - under >= want);
  const to = want <= 0 || !top ? 0 : top.offsetTop - under;
  // At the very end of a list, a little room below keeps the top row whole.
  if (to > end) list.style.paddingBottom = `${parseFloat(getComputedStyle(list).paddingBottom) + to - end}px`;
  list.scrollTop = to;
}

/** The clues as two lists. A locked one shows its number and how long its answer is. */
export function clueLists(b: Board, part: "free" | "rest" | "all", cut: number, pick: (id: string) => void): { el: HTMLElement; update(b: Board, m: Marks, hand: Hand | null, wrong?: ReadonlySet<number>): void; /** Scrolls the clue in hand into its list. Never scrolls the page. */ reveal(): void } {
  const items = new Map<string, HTMLElement>();
  const list = (dir: "across" | "down") => {
    const own = b.answers.filter((a) => a.dir === dir && (part === "all" || (a.cells[0]! < cut * b.width) === (part === "free")));
    return h("section", {}, h("h3", {}, dir === "across" ? "Across" : "Down"), h("ol", {}, ...own.map((a) => {
      const clue = b.clues[a.id], number = h("b", { "data-content": true }, a.n);
      const item = clue !== undefined
        ? h("li", {}, h("button", { onclick: () => pick(a.id) }, number, data(clue)))
        : h("li", {}, h("span.sealed", { role: "img", "aria-label": `${a.n} ${dir}, locked, ${a.cells.length} letters` }, number, h("i", { style: `--n:${a.cells.length}` })));
      items.set(a.id, item);
      return item;
    })));
  };
  const el = h("div.lists", { tabindex: -1 }, list("across"), list("down"));
  let at = "";
  const reveal = () => {
    const now = items.get(at), ol = now?.closest("ol");
    if (now && ol && (now.offsetTop < ol.scrollTop || now.offsetTop + now.offsetHeight > ol.scrollTop + ol.clientHeight)) scrollToRow(ol, now);
  };
  return {
    el, reveal,
    update(board, m, hand, wrong) {
      for (const a of board.answers) items.get(a.id)?.classList.toggle("full", a.cells.every((i) => m.letters[i] && !wrong?.has(i)));
      const id = hand ? inHand(board, hand).id : "";
      if (id === at) return;
      items.get(at)?.classList.remove("lit");
      items.get(at)?.querySelector("button")?.removeAttribute("aria-current");
      const now = items.get(id);
      now?.classList.add("lit");
      now?.querySelector("button")?.setAttribute("aria-current", "true");
      at = id;
      reveal();
    },
  };
}

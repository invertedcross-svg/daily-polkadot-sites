// All the clues at once, for a phone: the wide screen has them beside the grid.

import type { Board, Hand, Marks } from "../domain/play.ts";
import type { Puzzle } from "../domain/puzzle.ts";
import { toIpuz } from "../domain/puz.ts";
import { data, h } from "./dom.ts";
import { dialog } from "./frame.ts";
import { clueLists } from "./grid.ts";

export function cluesDialog(title: string, b: Board, m: Marks, hand: Hand, cut: number, whole: Puzzle | null, pick: (id: string) => void, gone: () => void): void {
  const free = clueLists(b, "all", cut, (id) => { d.close(); pick(id); });
  free.update(b, m, hand);
  const file = whole && URL.createObjectURL(new Blob([toIpuz(whole)], { type: "application/json" }));
  const d = dialog("clues", [data(title), ": clues"], `Clues of ${title}`, () => { if (file) URL.revokeObjectURL(file); gone(); }, free.el,
    file && h("div.buttons", {}, h("a.button", { href: file, download: `${title}.ipuz`, "data-does": "save" }, "Save as a file")));
  d.el.classList.add("clues");
  const lit = free.el.querySelector<HTMLElement>(".lit");
  if (lit) free.el.scrollTop = lit.offsetTop - free.el.clientHeight / 2; // only the list scrolls, never the window
}

/** The chat fills the same grid. Where the app cannot open the room by itself, this says where it is. */
export function chatDialog(open: () => Promise<boolean>, gone: () => void): void {
  void open().then((ok) => {
    if (ok) { gone(); return; }
    dialog("chat", ["Solve in the chat"], "Solve in the chat", gone,
      h("p", {}, "In the Polkadot app, go to Chats and look for Fifty Across. It asks a clue at a time and fills this same grid."),
      h("p", {}, "When someone whose puzzle you’ve opened puts up another, it tells you."));
  });
}

export function followDialog(by: string, notified: boolean, gone: () => void): void {
  dialog("follow", ["Following ", data(by)], `Following ${by}`, gone,
    h("p", {}, notified ? "You’ll get a notification when the next puzzle goes up." : "The app isn’t allowed to notify you, so look in Chats: the next puzzle shows up there."),
    h("p", {}, "Its first clue will be waiting in Chats, under Fifty Across."));
}

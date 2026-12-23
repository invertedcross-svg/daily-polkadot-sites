// Putting a puzzle up. The maker's side is one window, and the other shows what a solver will see,
// changing as the maker decides. The button between them puts it on the shelf.

import { MAX_NAME } from "../chain/fifty.ts";
import type { Hex } from "../chain/ports.ts";
import { ICE_CREAM_VAN } from "../demo/puzzles.ts";
import { readFile, type Read } from "../domain/puz.ts";
import { answersOf, cutsOf, frontOf, runsOn, shapeOf, usualCut, type Puzzle } from "../domain/puzzle.ts";
import type { NewPuzzle, Shop } from "../state/shop.ts";
import { itemLink } from "../site.ts";
import { copyRow, row } from "./desk.ts";
import { data, h, put } from "./dom.ts";
import { dialog, frame } from "./frame.ts";
import { art } from "./pixels.ts";
import type { Sky } from "./sky.ts";
import { priced, type Screen } from "./solve.ts";
import { count, first, money, why } from "../words.ts";

const CENT = 10_000n;
const PRICES = [25n, 50n, 75n, 100n, 200n].map((c) => c * CENT);
const FAULTS: Record<Extract<Read, { ok: false }>["why"], string> = {
  unknown: "That isn’t a .puz or .ipuz file.",
  scrambled: "This file is locked in Across Lite. Unlock it there, then save it again.",
  "no-answers": "This file has no answers in it.",
  size: "Grids run from 5 to 15 squares a side.",
  ragged: "Its rows aren’t all the same length.",
  letters: "Every square takes one letter from A to Z.",
  clue: "Some answers have no clue.",
  loose: "Some squares aren’t in any answer.",
};

/** What the maker has decided so far. It stays while they look at something else. */
let draft: { puzzle: Puzzle; cut: number; price: bigint; helper: string; code: string; share: bigint } | null = null;

export function putUpScreen(shop: Shop, sky: Sky, go: (to: string) => void): Screen {
  const mine = h("div.mine"), theirs = h("div.theirs"), gap = h("div.gap");
  const take = (puzzle: Puzzle) => { draft = { puzzle, cut: usualCut(puzzle.rows), price: 50n * CENT, helper: "", code: "", share: 5n * CENT }; draw(); };
  const picker = h("input", { type: "file", id: "file", accept: ".puz,.ipuz,application/json", onchange: async () => {
    const f = picker.files?.[0];
    if (!f) return;
    const r = f.size > 200_000 ? ({ ok: false, why: "unknown" } as const) : readFile(new Uint8Array(await f.arrayBuffer()));
    picker.value = "";
    if (r.ok) take(r.puzzle); else { draft = null; draw(FAULTS[r.why]); }
  } });
  const choose = (words: string, main = false) => h(main ? "label.button.go" : "label.button", { for: "file" }, words);
  const sampleButton = () => shop.sample && h("button", { "data-does": "use-sample", onclick: () => take(ICE_CREAM_VAN) }, "Use “Ice Cream Van”");

  function helperOf(): NewPuzzle["helper"] | "bad" {
    if (!draft || (!draft.helper.trim() && !draft.code.trim())) return null;
    const who = draft.code.trim().toLowerCase(), name = draft.helper.trim();
    return /^0x[0-9a-f]{40}$/.test(who) && name && new TextEncoder().encode(name).length <= MAX_NAME && who !== shop.state.get().me ? { who: who as Hex, name, share: draft.share } : "bad";
  }
  const steps = (label: string, value: string, down: (() => void) | null, up: (() => void) | null) => h("div.steps", { role: "group", "aria-label": label },
    h("span", {}, label), h("button", { "aria-label": `${label}: fewer`, disabled: !down, onclick: down ?? undefined }, "−"), h("output", { "data-content": true }, value), h("button", { "aria-label": `${label}: more`, disabled: !up, onclick: up ?? undefined }, "+"));

  function draw(fault = "") {
    if (!draft) {
      put(mine, fault && h("div.say", { role: "alert" }, h("p.bad", {}, art("warn"), h("span", {}, fault))),
        h("p", {}, "Bring a puzzle from your crossword program, as a .puz or .ipuz file."), h("div.buttons", {}, choose("Choose a file", true), sampleButton()));
      put(gap);
      gap.hidden = true;
      put(theirs, preview(null));
      return;
    }
    gap.hidden = false;
    const d = draft, cuts = cutsOf(d.puzzle.rows), at = cuts.indexOf(d.cut), rows = d.puzzle.rows.length, p = PRICES.indexOf(d.price);
    const change = (c: Partial<typeof d>) => { draft = { ...d, ...draft, ...c }; draw(); };
    const share = [1n, 2n, 5n, 10n, 15n, 20n, 25n, 50n].map((c) => c * CENT).filter((x) => x < d.price), k = share.indexOf(d.share);
    const name = h("input", { id: "helper", value: d.helper, maxlength: MAX_NAME, "data-content": true, oninput: () => { draft!.helper = name.value; again(); } });
    const code = h("input", { id: "code", value: d.code, placeholder: "0x", spellcheck: "false", autocomplete: "off", "data-content": true, oninput: () => { draft!.code = code.value; again(); } });
    const helped = h("details", { open: d.helper !== "" || d.code !== "" }, h("summary", {}, "Split the money"),
      h("label", { for: "helper" }, "Who they are"), name, h("label", { for: "code" }, "Their code, from “Made by you”"), code,
      steps("Their share", money(d.share), k > 0 ? () => change({ share: share[k - 1]! }) : null, k >= 0 && k < share.length - 1 ? () => change({ share: share[k + 1]! }) : null));
    put(mine,
      h("p.title", {}, data(d.puzzle.title, "b"), h("span", {}, "by ", data(d.puzzle.by)), choose("Other file")),
      steps("Free rows", `${d.cut} of ${rows}`, at > 0 ? () => change({ cut: cuts[at - 1]! }) : null, at >= 0 && at < cuts.length - 1 ? () => change({ cut: cuts[at + 1]! }) : null),
      steps("Price", money(d.price), p > 0 ? () => { const price = PRICES[p - 1]!; change({ price, share: d.share < price ? d.share : price / 5n }); } : null, p < PRICES.length - 1 ? () => change({ price: PRICES[p + 1]! }) : null),
      helped);
    again();
  }
  /** Only the solver's side and the button: a field being typed in is never redrawn. */
  function again() {
    const d = draft!, helper = helperOf(), none = cutsOf(d.puzzle.rows).length === 0;
    put(gap, h("button.go.wide", { "data-does": "put-up", disabled: helper === "bad" || none, onclick: () => { if (helper !== "bad") confirmDialog(shop, { puzzle: d.puzzle, cut: d.cut, price: d.price, helper }, go); } }, "Put it up"),
      none ? h("p.note", {}, "No answer runs across a cut in this grid.") : helper === "bad" && h("p.note", {}, "The helper’s name or code isn’t complete."));
    put(theirs, preview({ puzzle: d.puzzle, cut: d.cut, price: d.price, helper: helper === "bad" ? null : helper }));
  }
  const el = h("div.put-up-screen", {}, picker,
    frame({ name: "mine", label: "Put up a puzzle", close: { label: "Back to the puzzles", run: () => go("shelf") }, level: 1 }, ["Put up a puzzle"], mine).el,
    gap,
    frame({ name: "theirs", label: "What solvers see" }, ["What solvers see"], theirs).el);
  if (shop.sample && !draft && shop.state.get().made.length === 0 && location.hash === "#demo=put-up") take(ICE_CREAM_VAN); else draw();
  sky.set(0.7, { x: innerWidth * 0.84, y: innerHeight * (innerWidth >= 900 ? 0.8 : 0.5) });
  return { el, stop: () => undefined };
}

/** The puzzle as somebody who has not paid will find it. */
function preview(n: NewPuzzle | null): HTMLElement {
  const rows = n?.puzzle.rows ?? [".......", ".......", ".......", ".......", ".......", ".......", "......."], cut = n?.cut ?? 3;
  const shape = shapeOf(rows), w = shape[0]!.length, answers = answersOf(shape);
  // One answer in hand that runs on into the locked half, as a solver finds it.
  const on = new Set(n ? answers.find((a) => runsOn(a, w, cut))?.cells : []), numbers = new Map(n ? answers.map((a) => [a.cells[0]!, a.n]) : []);
  const part = (from: number, to: number) => h("div.grid", { style: `--w:${w}`, "aria-hidden": "true" }, ...shape.slice(from, to).flatMap((r, y) => [...r].map((c, x) => {
    const i = (from + y) * w + x;
    return c === "#" ? h("i.black") : h(`span.cell${from + y >= cut ? ".locked" : ""}${on.has(i) ? ".lit" : ""}` as "span.cell", { "data-n": numbers.get(i) });
  })));
  const clues = n ? Object.keys(frontOf(n.puzzle, cut).clues).length : 0;
  return h("div.preview", { style: `--w:${w};--rows:${rows.length}` },
    h("div.halves", {}, part(0, cut),
      n ? h("p.seam", {}, h("b", { "data-content": true }, ...priced(n.price)), "Open the rest") : h("p.seam", {}, "Open the rest"),
      n && h("p.to", {}, money(n.price - (n.helper?.share ?? 0n)), " to ", data(first(n.puzzle.by)), n.helper && `, ${money(n.helper.share)} to `, n.helper && data(first(n.helper.name))),
      part(cut, rows.length)),
    n && h("p.facts", {}, `${count(clues, "clue")} free, ${answers.length - clues} locked`));
}

function confirmDialog(shop: Shop, n: NewPuzzle, go: (to: string) => void) {
  const say = h("div.say", { role: "status" }), body = h("div.buttons");
  const yes = h("button.go", { "data-does": "put-up-yes", onclick: () => void shop.putUp(n) }, "Put it up");
  const no = h("button", { onclick: () => d.close() }, "Not now");
  put(body, yes, no);
  const stop = shop.putting.subscribe(() => show());
  const rows = h("dl.rows", {},
    row("To you", `${money(n.price - (n.helper?.share ?? 0n))} a sale`, true),
    n.helper && row(h("span", {}, "To ", data(first(n.helper.name))), money(n.helper.share)));
  const small = h("p", {}, "The price and the clues can’t be changed later. It expires in about two weeks, and you can put it back as often as you like.");
  const d = dialog("put-up", ["Put up ", data(n.puzzle.title)], `Put up ${n.puzzle.title}`, () => { stop(); shop.putting.set(() => ({ at: "idle" })); }, rows, small, say, body);
  function show() {
    const s = shop.putting.get();
    yes.disabled = s.at === "file" || s.at === "listing";
    no.disabled = yes.disabled;
    if (s.at === "file") put(say, h("p", {}, "1 of 2: storing the file. Approve it in the app."));
    else if (s.at === "listing") put(say, h("p", {}, "2 of 2: putting it on the shelf. Approve it in the app."));
    else if (s.at === "failed") {
      put(say, h("p.bad", {}, art("warn"), h("span", {}, h("b", {}, s.sent === "unknown" ? "It may still go up." : "It isn’t up."), " ", why(s.failure))));
      yes.textContent = "Try again";
    } else if (s.at === "done") {
      draft = null;
      rows.remove();
      small.remove();
      put(d.title, data(n.puzzle.title), " is up");
      put(say);
      say.after(h("div.plain", { role: "status" }, "This link opens the free half."), copyRow(itemLink("p", s.id)));
      put(body, h("button.go", { "data-does": "see", onclick: () => { d.close(); go("desk"); } }, "See it"));
    } else put(say);
  }
}

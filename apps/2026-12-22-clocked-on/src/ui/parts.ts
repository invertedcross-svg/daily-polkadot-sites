// Pieces that more than one screen uses.

import { BACKED, BITTEN, CHANGED, LATE, WHOLE } from "./sandwich.ts";
import { late, worked, type Shift } from "../domain/shifts.ts";
import { backedBy, esc, lunchOf, type Says } from "../words.ts";

export const header = (title: string, sample: boolean, back = false): string =>
  `<header><h1>${title}</h1>${sample ? "<p>Sample log</p>" : ""}${back ? '<button type="button" class="back">Back</button>' : ""}</header>`;

/** `side` is where the thing it talks about stands on a wide screen. */
export const balloon = (big: string, line: string, label: string, side: "left" | "right" = "left"): string =>
  `<section class="balloon" data-side="${side}" aria-label="${label}"><p class="total" data-content>${big}</p><p class="for">${line}</p>${TAIL}${SIDE_TAIL}</section>`;
const TAIL = '<svg class="tail" viewBox="0 0 40 24" aria-hidden="true"><path class="fill" d="M4 -1H34V2L29 18L4 2Z"/><path class="line" d="M0 2H4L29 18L34 2H38"/></svg>';

/** On a wide screen the balloon stands beside what it talks about, and points at it. */
const SIDE_TAIL = '<svg class="tail wide" viewBox="0 0 44 70" aria-hidden="true"><path class="fill" d="M45 12H42L4 62L42 48H45Z"/><path class="line" d="M42 6V12L4 62L42 48V54"/></svg>';

/** "worked", "ate", or "waiting" for a shift with no lunch logged. */
export const stateOf = (s: Shift): "worked" | "ate" | "waiting" => (worked(s) ? "worked" : s.lunch ? "ate" : "waiting");
/** The sandwich in a shift's panel, or what is left of it. */
export const picture = (s: Shift): string => (worked(s) ? WHOLE : s.lunch ? BITTEN : "");
/** Small marks beside the date: logged late or changed, and backed up. */
export const marks = (s: Shift): string => (s.fixed ? CHANGED : late(s) ? LATE : "") + (s.backed ? BACKED : "");
/** The date under a panel's picture. Every square in the product has the same one: the day of the month. */
export const strip = (date: string, beside = ""): string => `<span class="strip" data-content aria-hidden="true">${date}${beside}</span>`;

/** The same in words, with each small mark ahead of the words it stands for. That is where the marks are explained. */
export function told(s: Shift, says: Says, between = ". "): string {
  const said = esc(lunchOf(s, says));
  const beside = (mark: string, word: string) => `, <span class="together">${mark} ${word}</span>`; // a mark never ends a line alone
  const marked = s.fixed ? said.replace(", changed", beside(CHANGED, "changed")) : said.replace(/, (added late|no signal,?)/, (_, word: string) => beside(LATE, word));
  return s.backed ? `${marked}${between}<span class="together">${BACKED} ${esc(backedBy(s)).replace(/ |$/, "</span>$&")}` : marked;
}

/** A shift in words, for someone who can't see its panel. */
export const spelled = (s: Shift, says: Says): string => esc([says.day(s.at), lunchOf(s, says), backedBy(s)].filter(Boolean).join(". "));
/** One shift as a small picture beside its own words. */
export const tile = (s: Shift): string => `<div class="panel" data-state="${stateOf(s)}" aria-hidden="true">${picture(s)}</div>`;

/** Shifts in the grid of the first screen. */
export const PANELS = 20;
const ROW = 5;
/** Rows of five with the newest on top, so the balloon's tail touches today. Done twice, it undoes itself. */
export const newestFirst = <T>(cells: readonly T[]): T[] =>
  Array.from({ length: Math.ceil(cells.length / ROW) }, (_, i) => cells.slice(i * ROW, i * ROW + ROW)).reverse().flat();
/** Her last shifts, to look at: blank ones ahead of the first, the heavy outline on the last. */
export const board = (all: readonly Shift[], says: Says): string => {
  const seen = all.slice(-PANELS);
  return newestFirst([...Array<string>(PANELS - seen.length).fill('<li><div class="panel"></div></li>'), ...seen.map((s, i) =>
    `<li><div class="panel" data-state="${stateOf(s)}"${i === seen.length - 1 ? " data-now" : ""} role="img" aria-label="${spelled(s, says)}">${picture(s)}${strip(says.number(s.at), marks(s))}</div></li>`)]).join("");
};

/** One day drawn large: the thing the screen is about. */
export const large = (state: string, inside: string, date = ""): string =>
  `<div class="pic large panel" data-state="${state}">${inside}${date && strip(date)}</div>`;

const arrow = (d: string) => `<svg viewBox="0 0 12 20" aria-hidden="true"><path d="${d}"/></svg>`;
/** A row of times to tap, half an hour apart, written as the log writes them. The arrows bring the ones before and after. */
export function times(box: HTMLElement, o: { at: number; label(minute: number): string; fits?(minute: number): boolean; on(minute: number): void }): void {
  const STEP = 30;
  let at = o.at, middle = o.at;
  const fits = (m: number) => o.fits?.(m) ?? true;
  const draw = () => {
    box.innerHTML = `<button type="button" class="plain" data-move="-3" aria-label="Earlier">${arrow("M9 3L3 10L9 17")}</button>${[-1, 0, 1].map((n) => {
      const m = middle + n * STEP;
      return `<button type="button" class="plain" data-at="${m}" aria-pressed="${m === at}"${fits(m) ? "" : " disabled"}><span data-content>${o.label(m)}</span></button>`;
    }).join("")}<button type="button" class="plain" data-move="3" aria-label="Later"${fits(middle + 2 * STEP) ? "" : " disabled"}>${arrow("M3 3L9 10L3 17")}</button>`;
  };
  box.onclick = (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!button || button.disabled) return;
    e.stopPropagation();
    const { move, at: picked } = button.dataset;
    // A new row brings its own pick, so the time that counts is always one she can see.
    if (move) at = [middle += Number(move) * STEP, middle - STEP, middle + STEP].find(fits) ?? at;
    else at = Number(picked);
    draw();
    box.querySelector<HTMLButtonElement>(move ? `[data-move="${move}"]` : `[data-at="${at}"]`)?.focus();
    o.on(at);
  };
  draw();
}

export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the frame may block it */ }
  const box = document.createElement("textarea");
  box.value = text;
  (document.querySelector("dialog[open]") ?? document.body).append(box);
  box.select();
  const ok = document.execCommand("copy");
  box.remove();
  return ok;
}

/** Hands a text file to the browser. */
export function saveFile(name: string, text: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Lets her pick a file and gives its text. */
export function pickFile(on: (text: string) => void): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".txt,text/plain";
  input.onchange = () => { const file = input.files?.[0]; if (file) void file.text().then(on); };
  input.click();
}

/** A dialog that closes on Escape and on a tap beside it, and gives focus back. */
export function sheet(root: HTMLElement, title: string, body: string): { box: HTMLDialogElement; closed: Promise<void> } {
  const box = document.createElement("dialog");
  box.setAttribute("aria-labelledby", "sheet-title");
  box.innerHTML = `<h2 id="sheet-title" tabindex="-1" autofocus>${title}</h2>${body}`;
  root.append(box);
  const closed = new Promise<void>((r) => { box.onclose = () => { box.remove(); r(); }; });
  box.addEventListener("click", (e) => { if (e.target === box || (e.target as Element).closest("[data-close]")) box.close(); });
  box.showModal();
  return { box, closed };
}

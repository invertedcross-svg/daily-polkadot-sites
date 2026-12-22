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
/** What a shift's panel holds: the sandwich, and a small mark when it was logged late or is backed up. */
export const picture = (s: Shift): string => (worked(s) ? WHOLE : s.lunch ? BITTEN : "") + (s.fixed ? CHANGED : late(s) ? LATE : "") + (s.backed ? BACKED : "");

/** The same in words, with each small mark ahead of the words it stands for. That is where the marks are explained. */
export function told(s: Shift, says: Says, between = ". "): string {
  const said = esc(lunchOf(s, says));
  const marked = s.fixed ? said.replace(", changed", `, ${CHANGED} changed`) : said.replace(/, (added late|no signal)/, `, ${LATE} $1`);
  return s.backed ? `${marked}${between}${BACKED} ${esc(backedBy(s))}` : marked;
}

/** One shift as a picture: the same panels as the first screen, not to be tapped. */
export const tile = (s: Shift, says: Says, inside = ""): string =>
  `<div class="panel" data-state="${stateOf(s)}" role="img" aria-label="${esc(`${says.day(s.at)}. ${lunchOf(s, says)}. ${backedBy(s)}`.trim())}">${picture(s)}${inside}</div>`;
/** The same with its date. `now` gives it the heavy outline. */
export const panel = (s: Shift, says: Says, now = false): string =>
  `<li${now ? " data-now" : ""}>${tile(s, says, `<span class="strip" data-content aria-hidden="true">${says.date(s.at)}</span>`)}</li>`;

/** Shifts in the grid of the first screen: the newest in the last panel, blank ones ahead of the first. */
export const PANELS = 20;
export const board = (all: readonly Shift[], says: Says, now: Shift | null = null): string => {
  const seen = all.slice(-PANELS);
  return '<li><div class="panel"></div></li>'.repeat(PANELS - seen.length) + seen.map((s) => panel(s, says, s === now)).join("");
};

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

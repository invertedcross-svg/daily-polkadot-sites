// Pieces that more than one screen uses.

import { CRUMBS, WHOLE } from "./sandwich.ts";
import { worked, type Shift } from "../domain/shifts.ts";
import { esc, lunchOf, type Says } from "../words.ts";

export const header = (title: string, sample: boolean, back = false): string =>
  `<header><h1>${title}</h1>${sample ? "<p>Sample log</p>" : ""}${back ? '<button type="button" class="back">Back</button>' : ""}</header>`;

export const balloon = (big: string, line: string, label: string): string =>
  `<section class="balloon" aria-label="${label}"><p class="total" data-content>${big}</p><p class="for">${line}</p>${TAIL}</section>`;
export const TAIL = '<svg class="tail" viewBox="0 0 40 24" aria-hidden="true"><path class="fill" d="M4 -1H34V2L29 18L4 2Z"/><path class="line" d="M0 2H4L29 18L34 2H38"/></svg>';

/** On a wide screen the balloon stands beside the panels and points at them. */
export const SIDE_TAIL = '<svg class="tail wide" viewBox="0 0 44 70" aria-hidden="true"><path class="fill" d="M45 12H42L4 62L42 48H45Z"/><path class="line" d="M42 6V12L4 62L42 48V54"/></svg>';

/** One shift as a picture with its date: the same panels as the first screen, not to be tapped. */
export function panel(s: Shift, says: Says): string {
  const state = worked(s) ? "worked" : s.lunch ? "ate" : "waiting";
  return `<li><div class="panel" data-state="${state}" role="img" aria-label="${esc(`${says.day(s.at)}. ${lunchOf(s, says)}`)}">${state === "worked" ? WHOLE : state === "ate" ? CRUMBS : ""}<span class="strip" data-content aria-hidden="true">${says.date(s.at)}</span></div></li>`;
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

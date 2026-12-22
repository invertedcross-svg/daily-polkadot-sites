// The rest: her copies, the reminder and her other phone.

import { shifts } from "../domain/shifts.ts";
import type { Book } from "../state/book.ts";
import type { Go } from "./go.ts";
import { board, copy, header, pickFile } from "./parts.ts";
import { keepSheet, remindSheet } from "./sheets.ts";
import { clockIn, SAY } from "../words.ts";

export async function showMore(root: HTMLElement, book: Book, go: Go, openCopy: (text: string) => void): Promise<() => void> {
  const says = clockIn(book.d.zone);
  const locked = book.page.get().problem?.what === "locked";
  root.innerHTML = `
    ${header("More", book.d.sample, true)}
    <ol class="panels pic" aria-label="Your last shifts, newest week first">${board(shifts(book.page.get().written), says)}</ol>
    <div class="side"><ul class="things">
      <li><span>${SAY.wiped}</span><button type="button" class="plain" data-does="save">${SAY.save}</button></li>
      <li><span>Check a saved copy</span><button type="button" class="plain" data-does="open">${SAY.open}</button></li>
      <li><span>Get asked at lunchtime</span><button type="button" class="plain" data-does="remind">${SAY.remind}</button></li>
      <li><span>Use another phone</span><button type="button" class="plain" data-does="code">Copy log password</button></li>
      <li><label for="code">Log password</label><span class="with"><input id="code" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="plain" data-does="use">Open the log</button></span></li>
    </ul>
    <div class="say"><p role="status"></p></div></div>`;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const code = root.querySelector<HTMLInputElement>("#code")!;
  if (locked) code.focus();
  root.onclick = async (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled || button.closest("dialog")) return;
    if (button.classList.contains("back")) return go("home");
    const does = button.dataset.does;
    if (does === "remind") {
      const on = await remindSheet(root, book);
      if (on !== null) status.textContent = on ? SAY.asks : "You won’t be asked.";
    }
    if (does === "save") await keepSheet(root, book);
    if (does === "open") pickFile(openCopy);
    if (does === "code") status.textContent = (await copy(await book.code())) ? "Copied. Anyone with this password can read your log." : SAY.uncopied;
    if (does === "use") {
      status.textContent = "Looking…";
      await book.find();
      if (book.page.get().written.length || (await book.useCode(code.value))) return go("home", "Your log is open.");
      status.textContent = "That password doesn’t open this log.";
    }
  };
  return () => undefined;
}

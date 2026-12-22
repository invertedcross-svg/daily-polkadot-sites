// The rest: her copies, her other phone, and the reminder once it is on. The first screen offers it.

import { shifts } from "../domain/shifts.ts";
import type { Book } from "../state/book.ts";
import { reminder } from "../state/reminder.ts";
import type { Go } from "./go.ts";
import { board, copy, header, pickFile } from "./parts.ts";
import { keepSheet } from "./sheets.ts";
import { clockIn, SAY } from "../words.ts";

const pad = (n: number) => String(n).padStart(2, "0");

export async function showMore(root: HTMLElement, book: Book, go: Go, openCopy: (text: string) => void): Promise<() => void> {
  const says = clockIn(book.d.zone);
  const at = await reminder(book.d.kv);
  const locked = book.page.get().problem?.what === "locked";
  root.innerHTML = `
    ${header("More", book.d.sample, true)}
    <ol class="panels pic" aria-label="Your last shifts">${board(shifts(book.page.get().written), says)}</ol>
    <div class="side"><ul class="things">
      ${at === null ? "" : `<li><label for="remind">Ask me about lunch at</label><span class="with"><input id="remind" type="time" value="${pad(Math.floor(at / 60))}:${pad(at % 60)}"><button type="button" class="plain" data-does="remind">Turn off</button></span></li>`}
      <li><span>${SAY.wiped}</span><button type="button" class="plain" data-does="save">${SAY.save}</button></li>
      <li><span>Was a saved file changed?</span><button type="button" class="plain" data-does="open">${SAY.open}</button></li>
      <li><span>Move to a new phone</span><button type="button" class="plain" data-does="code">Copy log password</button></li>
      <li><label for="code">Password from your old phone</label><span class="with"><input id="code" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="plain" data-does="use">Open the log</button></span></li>
    </ul>
    <div class="say"><p role="status"></p></div></div>`;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const time = root.querySelector<HTMLInputElement>("#remind"), code = root.querySelector<HTMLInputElement>("#code")!;
  if (locked) code.focus();
  if (time) time.onchange = async () => {
    const [h, m] = time.value.split(":").map(Number);
    if (h === undefined || m === undefined || Number.isNaN(h)) return;
    await book.remind(h * 60 + m);
    status.textContent = SAY.asks;
  };
  root.onclick = async (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled || button.closest("dialog")) return;
    if (button.classList.contains("back")) return go("home");
    const does = button.dataset.does;
    if (does === "remind") {
      await book.remind(null);
      button.closest("li")!.remove();
      status.textContent = "You won’t be asked.";
    }
    if (does === "save") await keepSheet(root, book);
    if (does === "open") pickFile(openCopy);
    if (does === "code") status.textContent = (await copy(await book.code())) ? "Copied. Anyone with this password can read your log." : SAY.uncopied;
    if (does === "use") {
      status.textContent = "Looking…";
      await book.find();
      if (book.page.get().written.length || (await book.useCode(code.value))) return go("home", "Your log is open.");
      status.textContent = "That password doesn’t open this log. Check it.";
    }
  };
  return () => undefined;
}

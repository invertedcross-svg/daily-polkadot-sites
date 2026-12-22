// The rest: her copies, the reminder and her other phone.

import type { Book } from "../state/book.ts";
import type { Go } from "./go.ts";
import { copy, header, pickFile } from "./parts.ts";
import { keepSheet, remindSheet } from "./sheets.ts";
import { SAY } from "../words.ts";

export async function showMore(root: HTMLElement, book: Book, go: Go, openCopy: (text: string) => void): Promise<() => void> {
  const locked = book.page.get().problem?.what === "locked";
  root.innerHTML = `
    ${header("More", book.d.sample, true)}
    <div class="things">
      <section><div><h2>Keep your log</h2><p>${SAY.wiped}.</p></div>
        <div class="does"><button type="button" class="plain" data-does="save">${SAY.save}</button><button type="button" class="plain" data-does="open">${SAY.open}</button></div></section>
      <section><div><h2>Lunchtime</h2><p>Get asked each shift.</p></div>
        <div class="does"><button type="button" class="plain" data-does="remind">${SAY.remind}</button></div></section>
      <section><div><h2>Another device</h2></div>
        <div class="does"><button type="button" class="plain" data-does="code">Copy log password</button>
        <label for="code">Log password</label><span class="with"><input id="code" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="plain" data-does="use" disabled>Open the log</button></span></div></section>
    </div>
    <div class="say"><p role="status"></p></div>`;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const code = root.querySelector<HTMLInputElement>("#code")!;
  const use = root.querySelector<HTMLButtonElement>("[data-does=use]")!;
  code.oninput = () => { use.disabled = !code.value.trim(); };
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

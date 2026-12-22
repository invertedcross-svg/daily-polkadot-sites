// The rest: a nudge at lunch, the chat, a copy to keep, and her other phone.

import { toFile } from "../domain/record.ts";
import { shifts } from "../domain/shifts.ts";
import type { Book } from "../state/book.ts";
import { reminder, setReminder } from "../state/reminder.ts";
import type { Go } from "./go.ts";
import { copy, header, pickFile, saveFile } from "./parts.ts";
import { clockIn, copyText } from "../words.ts";

const pad = (n: number) => String(n).padStart(2, "0");

export async function showMore(root: HTMLElement, book: Book, go: Go, openCopy: (text: string) => void): Promise<() => void> {
  const says = clockIn(book.d.zone);
  const at = await reminder(book.d.kv);
  const locked = book.page.get().problem?.what === "locked";
  root.innerHTML = `
    ${header("More", book.d.sample, true)}
    <ul class="things">
      <li><label for="remind">Ask me about lunch at</label><span class="with"><input id="remind" type="time" value="${at === null ? "12:45" : `${pad(Math.floor(at / 60))}:${pad(at % 60)}`}"><button type="button" class="plain" data-does="remind" aria-pressed="${at !== null}">${at === null ? "Turn on" : "Turn off"}</button></span></li>
      <li><span>Text “no&nbsp;lunch” instead</span><button type="button" class="plain" data-does="chat">Open Polkadot chat</button></li>
      <li><span>In this trial run, logs can be lost.</span><button type="button" class="plain" data-does="save">Save my log</button></li>
      <li><span>Was a saved file changed?</span><button type="button" class="plain" data-does="open">Open clocked-on.txt</button></li>
      <li><span>Move to a new phone</span><button type="button" class="plain" data-does="code">Copy log password</button></li>
      <li><label for="code">Password from your old phone</label><span class="with"><input id="code" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="plain" data-does="use">Open the log</button></span></li>
    </ul>
    <div class="say"><p role="status"></p></div>`;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const time = root.querySelector<HTMLInputElement>("#remind")!, code = root.querySelector<HTMLInputElement>("#code")!;
  if (locked) code.focus();
  const save = async () => {
    const { written } = book.page.get();
    if (!written.length) return "Nothing to save yet. Clock in first.";
    const period = { start: Math.min(...shifts(written).map((s) => s.at)), end: book.now() + 1 };
    const r = await book.record(period, (await book.name()) || "My log");
    if (!r) return "Your log isn’t open. Enter its password first.";
    saveFile("clocked-on.txt", toFile(r, copyText(r.name, shifts(written), period.start, period.end, says)));
    return "Saved. Anyone with the file can read it.";
  };
  // A new time counts at once while the reminder is on.
  time.onchange = async () => {
    if (root.querySelector("[data-does=remind]")?.getAttribute("aria-pressed") !== "true" || !time.value) return;
    const [h, m] = time.value.split(":").map(Number) as [number, number];
    await setReminder(book.d.kv, h * 60 + m);
    status.textContent = "You’ll be asked on days you clock in.";
  };
  root.onclick = async (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled) return;
    if (button.classList.contains("back")) return go("home");
    const does = button.dataset.does;
    if (does === "remind") {
      const [h, m] = time.value.split(":").map(Number);
      const on = button.getAttribute("aria-pressed") !== "true" && h !== undefined && m !== undefined;
      await setReminder(book.d.kv, on ? h * 60 + m : null);
      button.setAttribute("aria-pressed", String(on));
      button.textContent = on ? "Turn off" : "Turn on";
      status.textContent = on ? "You’ll be asked on days you clock in." : "You won’t be asked.";
    }
    if (does === "chat" && !(await book.d.openRoom())) status.textContent = "Look for Clocked On in the Polkadot app’s chats.";
    if (does === "save") status.textContent = await save();
    if (does === "open") pickFile(openCopy);
    if (does === "code") status.textContent = (await copy(await book.code())) ? "Copied. Anyone with this password can read your log." : "The password didn’t copy. Try again.";
    if (does === "use") {
      status.textContent = "Looking…";
      await book.find();
      if (book.page.get().written.length) return go("home", "Your log is open.");
      if (await book.useCode(code.value)) return go("home", "Your log is open.");
      status.textContent = "That password doesn’t open this log. Check it and try again.";
    }
  };
  return () => undefined;
}

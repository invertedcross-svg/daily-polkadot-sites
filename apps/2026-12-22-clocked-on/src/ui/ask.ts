// The coworker's side: one question about one lunch.

import { itemUrl } from "../site.ts";
import type { Incoming } from "../state/backup.ts";
import type { Book } from "../state/book.ts";
import type { Go } from "./go.ts";
import { balloon, copy, header } from "./parts.ts";
import { clockIn, esc } from "../words.ts";

export async function showAsk(root: HTMLElement, book: Book, go: Go, i: Incoming): Promise<() => void> {
  const says = clockIn(book.d.zone);
  const name = await book.name();
  root.innerHTML = `
    ${header("Back up a coworker", book.d.sample, true)}
    ${balloon(says.short(i.ask.at), `<span data-content>${esc(i.ask.name)}</span>:<br>“I worked through lunch”`, "The question")}
    <p class="sum" data-content>${says.day(i.ask.at)}</p>
    <label class="field full"><span>Your name</span><input name="name" autocomplete="name" maxlength="28" value="${esc(name)}"></label>
    <div class="say"><p role="status">It’s free. Your name goes in this log for good, and payroll may see it.</p></div>
    <div class="main"><button type="button" data-does="yes">Yes, I saw it</button></div>
    <div class="rest"><button type="button" data-does="pass">I can’t say</button></div>`;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const input = root.querySelector("input")!;
  const [yes, pass] = [...root.querySelectorAll<HTMLButtonElement>(".main button, .rest button")] as [HTMLButtonElement, HTMLButtonElement];
  let link: string | null = null;
  root.onclick = async (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled) return;
    if (button.classList.contains("back")) return go("home");
    if (button === pass) { await book.d.backup.pass(i); return go("home"); }
    if (button !== yes) return;
    if (link) { status.textContent = (await copy(itemUrl(link))) ? "Copied. Send it back." : "The link didn’t copy. Try again."; return; }
    if (!input.value.trim()) { status.textContent = "Add your name first."; return input.focus(); }
    yes.disabled = true;
    const sent = await book.answer(i, input.value);
    if (!sent) { yes.disabled = false; status.textContent = "Add your name first."; return; }
    input.disabled = true;
    pass.hidden = true;
    if (sent.reached) { yes.textContent = "Sent"; status.innerHTML = `<span data-content>${esc(i.ask.name)}</span> has your yes.`; return; }
    link = sent.hash;
    yes.disabled = false;
    yes.textContent = "Copy the link";
    status.textContent = "Signed. Send this link back to finish.";
  };
  return () => undefined;
}

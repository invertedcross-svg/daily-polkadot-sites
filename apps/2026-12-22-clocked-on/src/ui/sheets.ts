// The two review steps: asking a coworker, and handing over a record. Each says what goes out, who
// sees it and what can't be taken back, before anything is sent.

import { itemUrl } from "../site.ts";
import { toChainError } from "../chain/errors.ts";
import type { Period } from "../domain/payday.ts";
import { toFile } from "../domain/record.ts";
import type { Shift } from "../domain/shifts.ts";
import type { Book } from "../state/book.ts";
import type { GoLink } from "./go.ts";
import { copy, saveFile, sheet } from "./parts.ts";
import { clockIn, copyText, day, esc, failed } from "../words.ts";

const field = (name: string) => `<label class="field full"><span>Your name</span><input name="name" autocomplete="name" maxlength="28" value="${esc(name)}"></label>`;

const fact = (label: string, value: string) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;

/** `known` is true when someone has backed her up before: then the question goes straight to that phone. */
export async function askSheet(root: HTMLElement, book: Book, known: boolean): Promise<void> {
  const name = await book.name();
  if (known && name) {
    await book.ask(name);
    if (book.page.get().asked?.reached) return;
  }
  const { box, closed } = sheet(root, "Ask a coworker", `
    ${field(name)}
    <dl class="facts">${fact("They see", "Your name, this lunch, and the time of every line in your log")}${fact("Their yes", "Stays in your log for good, on a public test network called Paseo")}${fact("Cost", "Free")}</dl>
    <p role="status"></p>
    <button type="button" class="big" data-does="copy">Copy the link</button><button type="button" class="plain" data-close>Close</button>`);
  const input = box.querySelector("input")!, status = box.querySelector<HTMLElement>("[role=status]")!;
  box.querySelector<HTMLButtonElement>("[data-does=copy]")!.onclick = async () => {
    if (!input.value.trim()) { status.textContent = "Add your name first."; return input.focus(); }
    await book.ask(input.value.trim());
    const hash = book.page.get().asked?.hash;
    status.textContent = hash && (await copy(itemUrl(hash))) ? "Copied. Send it to one coworker." : "The link didn’t copy. Try again.";
  };
  return closed;
}

/** Makes the link payroll opens, or a file. */
export async function sendSheet(root: HTMLElement, book: Book, period: Period, all: Shift[], open: GoLink): Promise<void> {
  const says = clockIn(book.d.zone);
  const { box, closed } = sheet(root, `Link to ${all.length} shifts`, `
    ${field(await book.name())}
    <dl class="facts">
      ${fact("Who sees it", "Anyone with the link, nobody else")}
      ${fact("Shifts", `${day(says, period.start, period.end)}, lunch or not`)}
      ${fact("Kept", "About 2 weeks, on a public test network called Paseo")}
      ${fact("Also shows", "The time of every line in your log, even new ones")}
      ${fact("Cost", "Free")}
    </dl>
    <p class="final">You can’t take it back.</p>
    <p role="status"></p>
    <button type="button" class="big" data-does="link">Make the link</button>
    <div class="pair"><button type="button" class="plain" data-does="file">Save as a file</button><button type="button" class="plain" data-close>Cancel</button></div>`);
  const input = box.querySelector("input")!, status = box.querySelector<HTMLElement>("[role=status]")!;
  const big = box.querySelector<HTMLButtonElement>(".big")!;
  let hash: string | null = null; // the link, once it is made
  const record = async () => {
    if (!input.value.trim()) { status.textContent = "Add your name first."; input.focus(); return null; }
    return book.record(period, input.value.trim());
  };
  box.querySelector<HTMLButtonElement>("[data-does=file]")!.onclick = async () => {
    if (hash) { box.close(); return open(hash); }
    const r = await record();
    if (r) { saveFile("clocked-on.txt", toFile(r, copyText(r.name, all, period.start, period.end, says))); status.textContent = "Saved. Anyone with the file can read it."; }
  };
  big.onclick = async () => {
    if (hash) {
      if (book.d.sample) { status.textContent = "A sample link can’t be sent. See payroll’s view instead."; return; }
      status.textContent = (await copy(itemUrl(hash))) ? "Copied." : "The link didn’t copy. Try again.";
      return;
    }
    const r = await record();
    if (!r) return;
    big.disabled = true;
    status.textContent = "Making the link…";
    try {
      const link = await book.send(r);
      hash = link.hash;
      box.querySelector("h2")!.textContent = "Your link is ready";
      box.querySelector(".facts")!.remove();
      box.querySelector(".final")!.remove();
      box.querySelector(".field")!.remove();
      status.innerHTML = `It works until <span data-content>${says.date(link.until)}</span>.`;
      big.textContent = "Copy the link";
      box.querySelector<HTMLButtonElement>("[data-does=file]")!.textContent = "See payroll’s view";
      box.querySelector<HTMLButtonElement>("[data-close]")!.textContent = "Done";
    } catch (e) {
      const { failure, sent } = toChainError(e);
      status.textContent = failure.code === "submit" || failure.code === "timeout" ? "That didn’t send. Try again, or save it as a file." : failed(failure, sent, "out");
    }
    big.disabled = false;
  };
  return closed;
}

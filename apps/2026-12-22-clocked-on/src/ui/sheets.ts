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

/** `known` is true when someone has backed her up before: then the question goes straight to that phone. */
export async function askSheet(root: HTMLElement, book: Book, known: boolean): Promise<void> {
  const name = await book.name();
  if (known && name) {
    await book.ask(name);
    if (book.page.get().asked?.reached) return;
  }
  const { box, closed } = sheet(root, "Ask a coworker", `
    ${field(name)}
    <ul class="facts"><li>Your coworker sees your name, this one lunch, and your Paseo account.</li><li>It’s free. A yes goes in your log with your next entry, for good.</li></ul>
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
  const { box, closed } = sheet(root, `Send ${all.length} shifts`, `
    ${field(await book.name())}
    <ul class="facts">
      <li>Anyone with the link can read ${day(says, period.start, period.end)}: every shift, lunch or not.</li>
      <li>They also see your Paseo account, so they can tell when you write in it.</li>
      <li>It’s stored on Paseo, a public test network, for about two weeks. It’s free, and you can’t take it back.</li>
    </ul>
    <p role="status"></p>
    <button type="button" class="big" data-does="link">Make the link</button>
    <div class="pair"><button type="button" class="plain" data-does="file">Save a copy</button><button type="button" class="plain" data-close>Cancel</button></div>`);
  const input = box.querySelector("input")!, status = box.querySelector<HTMLElement>("[role=status]")!;
  const big = box.querySelector<HTMLButtonElement>(".big")!;
  const record = async () => {
    if (!input.value.trim()) { status.textContent = "Add your name first."; input.focus(); return null; }
    return book.record(period, input.value.trim());
  };
  box.querySelector<HTMLButtonElement>("[data-does=file]")!.onclick = async () => {
    const r = await record();
    if (r) { saveFile("clocked-on.txt", toFile(r, copyText(r.name, all, period.start, period.end, says))); status.textContent = "Saved. It opens here even if the network is reset."; }
  };
  let hash: string | null = null;
  big.onclick = async () => {
    if (hash) {
      if (book.d.sample) { box.close(); return open(hash); }
      status.textContent = (await copy(itemUrl(hash))) ? "Copied." : "The link didn’t copy. Try again.";
      return;
    }
    const r = await record();
    if (!r) return;
    big.disabled = true;
    status.textContent = "Sealing and storing…";
    try {
      const link = await book.send(r);
      hash = link.hash;
      box.querySelector("h2")!.textContent = "The link is ready";
      box.querySelector(".facts")!.remove();
      box.querySelector(".field")!.remove();
      status.innerHTML = `It opens until <span data-content>${says.date(link.until)}</span>. After that, make a new one.`;
      big.textContent = book.d.sample ? "Open as Anita" : "Copy the link";
      box.querySelector<HTMLButtonElement>("[data-close]")!.textContent = "Done";
    } catch (e) {
      const { failure, sent } = toChainError(e);
      status.textContent = failure.code === "submit" || failure.code === "timeout" ? "The record wasn’t stored. Try again, or save a copy." : failed(failure, sent, "out");
    }
    big.disabled = false;
  };
  return closed;
}

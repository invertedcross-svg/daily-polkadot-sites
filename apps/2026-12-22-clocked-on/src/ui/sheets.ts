// The two review steps: asking a coworker, and handing over a record. Each says what goes out, who
// sees it and what can't be taken back, before anything is sent.

import { itemUrl } from "../site.ts";
import { toChainError } from "../chain/errors.ts";
import type { Period } from "../domain/payday.ts";
import { toFile } from "../domain/record.ts";
import { other, shifts, type Lunch, type Shift } from "../domain/shifts.ts";
import { KEPT, type Book } from "../state/book.ts";
import type { GoLink } from "./go.ts";
import { reminder } from "../state/reminder.ts";
import { copy, saveFile, sheet, times } from "./parts.ts";
import { clockIn, copyText, day, esc, failed, LABELS, lunchOf, SAY } from "../words.ts";

const field = (name: string) => `<label class="field full"><span>Your name</span><input name="name" autocomplete="name" maxlength="28" value="${esc(name)}"></label>`;

const NO_SEND = "A sample link can’t be sent.";

const fact = (label: string, value: string) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;

/** A sheet carries the words of the button that opened it. `known` is whoever backed her up before: the question goes straight to that phone, and only if it can't does this open. */
export async function askSheet(root: HTMLElement, book: Book, title: string, known: string | null, someoneNew = false): Promise<void> {
  const name = await book.name();
  if (known && name) {
    await book.ask(name);
    if (book.page.get().asked?.reached) return;
  }
  const { box, closed } = sheet(root, esc(title), `
    ${field(name)}
    <dl class="facts">${fact("They see", "Your name, this lunch, and when you log later")}${fact("Their yes", "Stays in your log, on a public test network")}${fact("Payroll sees", "The name they type, and if their account signed")}${fact("Cost", "Free")}</dl>
    <p role="status">${known && name ? `That didn’t reach ${esc(known)}. Send this link instead.` : ""}</p>
    <button type="button" class="big" data-does="copy">Copy the link</button><button type="button" class="plain" data-close>Close</button>`);
  const input = box.querySelector("input")!, status = box.querySelector<HTMLElement>("[role=status]")!;
  box.querySelector<HTMLButtonElement>("[data-does=copy]")!.onclick = async () => {
    if (!input.value.trim()) { status.textContent = SAY.name; return input.focus(); }
    if (book.d.sample) { status.textContent = NO_SEND; return; }
    if (someoneNew) { await book.d.backup.forget(); someoneNew = false; }
    await book.ask(input.value.trim());
    const hash = book.page.get().asked?.hash;
    status.textContent = hash && (await copy(itemUrl(hash))) ? `Copied. Send it to ${known ?? "one coworker"}.` : SAY.uncopied;
  };
  return closed;
}

/** Puts a wrong tap right. Both answers stay in the log, and she is told so first. */
export async function fixSheet(root: HTMLElement, book: Book, shift: Shift, reopen: boolean): Promise<void> {
  const says = clockIn(book.d.zone);
  const { lunch, out } = shift;
  const swap = lunch && !shift.fixed ? other(lunch.kind) : null;
  const { box, closed } = sheet(root, SAY.wrong, `
    <dl class="facts">${fact("Logged", `<span data-content>${says.day(shift.at)}. ${esc(lunchOf(shift, says))}${reopen && out ? `. Out at ${says.time(out.at)}` : ""}</span>`)}${swap ? fact("Payroll sees", "Both answers, and when you changed it") + fact("Undo", "No") : ""}</dl>
    <p role="status"></p>
    ${swap ? `<button type="button" class="big" data-does="${swap}">Change to “${LABELS[swap].toLowerCase()}”</button>` : ""}${reopen ? `<button type="button" class="${swap ? "plain" : "big"}" data-does="in">I’m still at work</button>` : ""}<button type="button" class="plain" data-close>Close</button>`);
  box.onclick = (e) => {
    const does = (e.target as Element).closest<HTMLElement>("button")?.dataset.does as Lunch | "in" | undefined;
    if (!does) return;
    box.close();
    void book.fix(does, does === "in" ? out!.index : lunch!.index);
  };
  return closed;
}

/** When to ask about lunch on each shift. True once it is on, false once it is off, null when she left it. */
export async function remindSheet(root: HTMLElement, book: Book): Promise<boolean | null> {
  const says = clockIn("UTC"), on = await reminder(book.d.kv);
  let at = on ?? 750, result: boolean | null = null;
  const { box, closed } = sheet(root, SAY.remind, `
    <p class="when" id="ask-at">Each shift at about</p><div class="times" role="group" aria-labelledby="ask-at"></div>
    <button type="button" class="big" data-does="on">Turn on</button>
    <div class="pair">${on === null ? "" : '<button type="button" class="plain" data-does="off">Turn off</button>'}<button type="button" class="plain" data-close>Close</button></div>`);
  times(box.querySelector<HTMLElement>(".times")!, { at, label: (m) => says.time((((m % 1440) + 1440) % 1440) * 60), on: (m) => { at = ((m % 1440) + 1440) % 1440; } });
  box.onclick = async (e) => {
    const does = (e.target as Element).closest<HTMLElement>("button")?.dataset.does;
    if (!does) return;
    result = does === "on";
    await book.remind(result ? at : null);
    box.close();
  };
  await closed;
  return result;
}

/** The name and the shifts of her whole log so far, as a record. Null when the log isn't open. */
async function whole(book: Book) {
  const all = shifts(book.page.get().written);
  const period = { start: Math.min(...all.map((s) => s.at)), end: book.now() + 1 };
  const r = all.length ? await book.record(period, (await book.name()) || "My log") : null;
  return r && { r, all, period };
}

/** A copy that outlives the test network: a file that can be checked, or words to paste somewhere. */
export async function keepSheet(root: HTMLElement, book: Book): Promise<void> {
  const says = clockIn(book.d.zone);
  const { box, closed } = sheet(root, SAY.save, `
    <dl class="facts">${fact("Why", "It’s on a public test network, which can be wiped")}${fact("File", "Can be checked against the log")}${fact("Text", "Words to email yourself")}${fact("After a wipe", "Nobody can check it, but an email keeps its date")}</dl>
    <p role="status"></p>
    <button type="button" class="big" data-does="file">Save the file</button>
    <div class="pair"><button type="button" class="plain" data-does="text">Copy as text</button><button type="button" class="plain" data-close>Close</button></div>`);
  const status = box.querySelector<HTMLElement>("[role=status]")!;
  box.onclick = async (e) => {
    const does = (e.target as Element).closest<HTMLElement>("button")?.dataset.does;
    if (!does) return;
    const w = await whole(book);
    if (!w) { status.textContent = "Clock in first."; return; }
    const words = copyText(w.r.name, w.all, w.period.start, w.period.end, says, does === "file");
    if (does === "file") saveFile("clocked-on.txt", toFile(w.r, words));
    else if (!(await copy(words))) { status.textContent = SAY.uncopied; return; }
    await book.keep();
    status.textContent = does === "file" ? SAY.saved : SAY.copied;
  };
  return closed;
}

/** Makes the link payroll opens, a file, or words with nothing to follow. */
export async function sendSheet(root: HTMLElement, book: Book, period: Period, all: Shift[], open: GoLink): Promise<void> {
  const says = clockIn(book.d.zone);
  const { box, closed } = sheet(root, "Make a payroll link", `
    ${field(await book.name())}
    <dl class="facts">
      ${fact("They read", `All ${all.length} shifts, <span data-content>${day(says, period.start, period.end)}</span>`)}
      ${fact("After that", "They can see when you log, but not what, and you can’t turn that off")}
      ${fact("Works until", `<span data-content>${says.date(book.now() + KEPT)}</span>, on a public test network`)}
      ${fact("Cost", "Free")}
      ${fact("As text", "Only these dates, but it can’t be checked")}
    </dl>
    <p role="status"></p>
    <button type="button" class="big" data-does="link">Make the link</button>
    <div class="pair"><button type="button" class="plain" data-does="text">Copy as text</button><button type="button" class="plain" data-close>Close</button></div>`);
  const input = box.querySelector("input")!, status = box.querySelector<HTMLElement>("[role=status]")!;
  const big = box.querySelector<HTMLButtonElement>(".big")!;
  let hash: string | null = null; // the link, once it is made
  const record = async () => {
    if (!input.value.trim()) { status.textContent = SAY.name; input.focus(); return null; }
    return book.record(period, input.value.trim());
  };
  const second = box.querySelector<HTMLButtonElement>("[data-does=text]")!;
  let made: Awaited<ReturnType<typeof record>> = null;
  second.onclick = async () => {
    if (hash) { box.close(); return open(hash); }
    const r = await record();
    if (r) status.textContent = (await copy(copyText(r.name, all, period.start, period.end, says, false))) ? SAY.copied : SAY.uncopied;
  };
  big.onclick = async () => {
    if (hash) {
      if (book.d.sample) { status.textContent = NO_SEND; return; }
      status.textContent = (await copy(itemUrl(hash))) ? "Copied." : SAY.uncopied;
      return;
    }
    const r = (made = await record());
    if (!r) return;
    big.disabled = true;
    status.textContent = "Making the link…";
    try {
      const link = await book.send(r);
      hash = link.hash;
      box.querySelector("h2")!.textContent = "Your payroll link";
      box.querySelector(".facts")!.remove();
      box.querySelector(".field")!.remove();
      status.innerHTML = `It works until <span data-content>${says.date(link.until)}</span>.`;
      big.textContent = "Copy the link";
      second.textContent = "See payroll’s view";
      const done = box.querySelector<HTMLButtonElement>("[data-close]")!;
      const file = Object.assign(document.createElement("button"), { type: "button", className: "plain", textContent: "Save the file" });
      file.onclick = () => { saveFile("clocked-on.txt", toFile(made!, copyText(made!.name, all, period.start, period.end, says))); status.textContent = SAY.saved; };
      done.before(file);
      box.querySelector(".pair")!.after(done);
    } catch (e) {
      const { failure, sent } = toChainError(e);
      status.textContent = failed(failure, sent, "out");
    }
    big.disabled = false;
  };
  return closed;
}

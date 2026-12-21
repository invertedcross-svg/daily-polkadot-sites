// What payroll sees when the link opens: the hours, every shift in the dates, and what the check found.

import { owed, worked } from "../domain/shifts.ts";
import type { Book, Opened } from "../state/book.ts";
import type { Go } from "./go.ts";
import { balloon, header, pickFile, TAIL } from "./parts.ts";
import { backedBy, clockIn, day, esc, FAULTS, lunchOf, total } from "../words.ts";

export async function showRecord(root: HTMLElement, book: Book, go: Go, find: () => Promise<Opened>): Promise<() => void> {
  root.innerHTML = `${header("Clocked On", book.d.sample)}<div class="say"><p role="status">Opening the record…</p></div>`;
  const got = await find();
  const says = clockIn(got.state === "open" ? got.record.zone : book.d.zone);

  if (got.state === "open") {
    const { record: r, shifts: all, fault, checked } = got;
    const verdict = fault ? FAULTS[fault] : checked ? "Checked: nothing here was changed, and no line is left out." : "This copy is whole. Open it online to check it against the log.";
    root.innerHTML = `
      ${header("Clocked On", book.d.sample)}
      <section class="balloon" aria-label="Owed"><p class="total" data-content>${total(owed(all))}</p><p class="for" >owed to <span data-content>${esc(r.name)}</span></p>${TAIL}</section>
      <p class="sum"><span data-content>${all.filter(worked).length} of ${all.length}</span> lunches worked, <span data-content>${day(says, r.start, r.end)}</span></p>
      <p class="verdict" role="status" ${fault ? 'data-fault=""' : ""}>${verdict}</p>
      <ol class="rows" aria-label="Every shift">${all.map((s) => `<li data-content data-state="${worked(s) ? "worked" : s.lunch ? "ate" : "waiting"}"><span>${says.day(s.at)}</span> <span>${esc(`${lunchOf(s, says)}${s.backed ? `. ${backedBy(s)}` : ""}`)}</span></li>`).join("")}</ol>
      <p class="sum">Times show when each line was written.</p>`;
  } else {
    const [big, line, next] = got.state === "gone" ? ["Closed", `This link stopped opening on ${says.date(got.until)}`, "Ask for a new link, or open a saved copy."]
      : got.state === "cut" ? ["Cut off", "Part of this link is missing", "Copy the whole link and open it again."]
      : ["Offline", "The record didn’t load", "Check your connection, then try again."];
    root.innerHTML = `
      ${header("Clocked On", book.d.sample)}
      ${balloon(big, line, "This link").replace("data-content", "")}
      <div class="say"><p role="status">${next}</p></div>
      ${got.state === "offline" ? '<div class="main"><button type="button" data-does="again">Try again</button></div>' : ""}
      <div class="${got.state === "offline" ? "rest" : "main"}"><button type="button" data-does="file">Open a saved copy</button></div>`;
  }
  root.onclick = (e) => {
    const does = (e.target as Element).closest<HTMLElement>("button")?.dataset.does;
    if (does === "again") void showRecord(root, book, go, find);
    if (does === "file") pickFile((text) => void showRecord(root, book, go, () => book.openFile(text)));
  };
  return () => undefined;
}

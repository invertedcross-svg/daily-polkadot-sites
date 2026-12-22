// What payroll sees when the link opens: the hours, every shift in the dates, and what the check found.

import { late, owed, worked } from "../domain/shifts.ts";
import type { Book, Opened } from "../state/book.ts";
import type { Go } from "./go.ts";
import { balloon, header, pickFile, TAIL } from "./parts.ts";
import { backedBy, clockIn, esc, FAULTS, lunchOf, total } from "../words.ts";

/** `back` is where she came from. Someone who opened a link has nowhere to go back to. */
export async function showRecord(root: HTMLElement, book: Book, go: Go, find: () => Promise<Opened>, back: (() => void) | null = null): Promise<() => void> {
  root.innerHTML = `${header("Clocked On", book.d.sample, back !== null)}<div class="say"><p role="status">Opening the record…</p></div>`;
  const got = await find();
  const says = clockIn(got.state === "open" ? got.record.zone : book.d.zone);

  if (got.state === "open") {
    const { record: r, shifts: all, fault, checked } = got;
    const verdict = fault ? FAULTS[fault] : checked ? `All ${all.length} shifts are here, exactly as logged.` : "No changes found. Go online to check it against the log.";
    root.innerHTML = `
      ${header("Clocked On", book.d.sample, back !== null)}
      <section class="balloon" aria-label="Owed"><p class="total" data-content>${total(owed(all))}</p><p class="for" >owed to <span data-content>${esc(r.name)}</span></p>${TAIL}</section>
      <p class="sum"><span data-content>${all.filter(worked).length} of ${all.length}</span> lunches worked through</p>
      <p class="verdict" role="status" ${fault ? 'data-fault=""' : ""}>${verdict}</p>
      <ol class="rows" aria-label="Every shift">${all.map((s) => `<li data-content data-state="${worked(s) ? "worked" : s.lunch ? "ate" : "waiting"}"><span>${says.day(s.at)}</span> <span>${esc(`${lunchOf(s, says)}${s.backed ? `. ${backedBy(s)}` : ""}`)}</span></li>`).join("")}</ol>
      <p class="sum">Each time is when it was logged${all.some(late) ? ", except “about” times" : ""}.</p>`;
  } else {
    const [big, line, next] = got.state === "gone" ? [says.date(got.until), "was this link’s last day", "Ask whoever sent it for a new one."]
      : got.state === "cut" ? ["Cut off", "Part of this link is missing", "Copy the whole link and open it again."]
      : ["Offline", "The record didn’t load", "Check your connection, then try again."];
    root.innerHTML = `
      ${header("Clocked On", book.d.sample, back !== null)}
      ${balloon(big, line, "This link").replace("data-content", "")}
      <div class="say"><p role="status">${next}</p></div>
      ${got.state === "offline" ? '<div class="main"><button type="button" data-does="again">Try again</button></div>' : ""}
      <div class="${got.state === "offline" ? "rest" : "main"}"><button type="button" data-does="file">Open clocked-on.txt</button></div>`;
  }
  root.onclick = (e) => {
    if ((e.target as Element).closest(".back")) return back?.();
    const does = (e.target as Element).closest<HTMLElement>("button")?.dataset.does;
    if (does === "again") void showRecord(root, book, go, find, back);
    if (does === "file") pickFile((text) => void showRecord(root, book, go, () => book.openFile(text), back));
  };
  return () => undefined;
}

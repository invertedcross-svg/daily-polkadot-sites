// What payroll sees when the link opens: the hours, every shift in the dates, what the check found, and
// why any of it can be believed.

import contracts from "../../contracts/deployments.json" with { type: "json" };
import { ADDRESS } from "../chain/contract.ts";
import { toFile } from "../domain/record.ts";
import { late, owed, worked } from "../domain/shifts.ts";
import type { Book, Opened } from "../state/book.ts";
import type { Go } from "./go.ts";
import { balloon, header, pickFile, saveFile, tile } from "./parts.ts";
import { GONE } from "./sandwich.ts";
import { backedBy, clockIn, copyText, esc, FAULTS, first, lunchOf, SAY, total, vouched } from "../words.ts";

type Open = Extract<Opened, { state: "open" }>;

const verdictOf = ({ fault, checked, shifts: all }: Open, again: string | null): string =>
  fault ? FAULTS[fault] : checked === "yes" ? (again ? `Checked again at ${again}. All ${all.length} shifts match.` : `All ${all.length} shifts are here, exactly as logged.`)
  : checked === "gone" ? "This copy’s log is gone, so it can’t be checked."
  : "Not checked yet. Go online, then check again.";

/** `back` is where she came from. Someone who opened a link has nowhere to go back to. */
export async function showRecord(root: HTMLElement, book: Book, go: Go, find: () => Promise<Opened>, back: (() => void) | null = null): Promise<() => void> {
  root.innerHTML = `${header("Clocked On", book.d.sample, back !== null)}<div class="say"><p role="status">Opening the record…</p></div>`;
  const got = await find();
  const says = clockIn(got.state === "open" ? got.record.zone : book.d.zone);

  if (got.state === "open") {
    const { record: r, shifts: all } = got;
    const who = `<span data-content>${esc(first(r.name))}</span>`;
    const backed = all.filter((s) => s.backed).length;
    root.innerHTML = `
      ${header("Clocked On", book.d.sample, back !== null)}
      <div class="side">
        ${balloon(total(owed(all)), `owed to <span data-content>${esc(r.name)}</span>`, "Owed", "right")}
        <p class="sum"><span data-content>${all.filter(worked).length} of ${all.length}</span> lunches worked through${backed ? `, <span data-content>${backed}</span> backed up` : ""}</p>
        <p class="verdict" role="status"></p>
        <p class="why">A public test network set each time as it came in. ${who} can’t change one, and neither can we.</p>
        <div class="pair"><button type="button" class="plain" data-does="check">Check again</button><button type="button" class="plain" data-does="keep">${SAY.save}</button></div>
        ${got.until === null ? "" : `<p class="sum">This link ends <span data-content>${says.date(got.until)}</span>. A saved copy stays.</p>`}
      </div>
      <ol class="rows" aria-label="Every shift">${all.map((s) => `<li data-content>${tile(s, says)}<span>${says.day(s.at)}</span> <span>${esc(lunchOf(s, says))}${s.backed ? `<br>${esc(backedBy(s))}` : ""}</span></li>`).join("")}</ol>
      <div class="notes">
        ${vouched(all, r.name).map((line) => `<p data-content>${esc(line)}</p>`).join("")}
        ${all.some(late) ? `<p>“About” times are ${who}’s own.</p>` : ""}
        <details><summary>${book.d.sample ? "Where a real log is" : "Check it without us"}</summary><dl class="facts">
          <div><dt>Network</dt><dd data-content>Paseo Asset Hub, ${esc(contracts.rpc)}</dd></div>
          <div><dt>Contract</dt><dd data-content>${ADDRESS}</dd></div>
          <div><dt>Call</dt><dd data-content>linesOf(${esc(r.who)}, ${r.from}, ${r.lines.length})</dd></div>
        </dl></details>
      </div>`;
    const tell = (o: Open, again: string | null) => {
      const verdict = root.querySelector<HTMLElement>(".verdict")!;
      verdict.textContent = verdictOf(o, again);
      verdict.toggleAttribute("data-fault", o.fault !== null);
      root.querySelector<HTMLElement>(".why")!.hidden = o.checked !== "yes" || o.fault !== null;
    };
    tell(got, null);
    root.onclick = async (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("button");
      if (!button || button.disabled) return;
      if (button.classList.contains("back")) return back?.();
      if (button.dataset.does === "keep") return saveFile("clocked-on.txt", toFile(r, copyText(r.name, all, r.start, r.end, says)));
      if (button.dataset.does !== "check") return;
      button.disabled = true;
      root.querySelector(".verdict")!.textContent = "Checking…";
      const next = await book.recheck(r);
      if (!button.isConnected) return;
      tell(next, says.time(book.now()));
      button.disabled = false;
    };
    return () => undefined;
  }

  const [big, line, next] = got.state === "gone" ? [says.date(got.until), "was this link’s last day", "Ask whoever sent it for a new one."]
    : got.state === "cut" ? ["Cut off", "Part of this link is missing", "Copy the whole link and open it again."]
    : ["Offline", "The record didn’t load", "Check your connection."];
  root.innerHTML = `
    ${header("Clocked On", book.d.sample, back !== null)}
    <div class="pic one"><div class="panel">${GONE}</div></div>
    <div class="side">
      ${balloon(big, line, "This link").replace("data-content", "")}
      <div class="say"><p role="status">${next}</p></div>
      ${got.state === "offline" ? '<div class="main"><button type="button" data-does="again">Try again</button></div>' : ""}
      <div class="${got.state === "offline" ? "rest" : "main"}"><button type="button" data-does="file">${SAY.open}</button></div>
    </div>`;
  root.onclick = (e) => {
    if ((e.target as Element).closest(".back")) return back?.();
    const does = (e.target as Element).closest<HTMLElement>("button")?.dataset.does;
    if (does === "again") void showRecord(root, book, go, find, back);
    if (does === "file") pickFile((text) => void showRecord(root, book, go, () => book.openFile(text), back));
  };
  return () => undefined;
}

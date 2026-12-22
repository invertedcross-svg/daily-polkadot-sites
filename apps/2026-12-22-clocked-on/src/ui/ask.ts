// The coworker's side: one question about one lunch.

import { itemUrl } from "../site.ts";
import type { Incoming } from "../state/backup.ts";
import type { Book } from "../state/book.ts";
import type { Go } from "./go.ts";
import { balloon, copy, header, large } from "./parts.ts";
import { WHOLE } from "./sandwich.ts";
import { clockIn, esc, first, SAY } from "../words.ts";

export async function showAsk(root: HTMLElement, book: Book, go: Go, i: Incoming): Promise<() => void> {
  const says = clockIn(book.d.zone);
  const name = await book.name();
  root.innerHTML = `
    ${header("Back up a coworker", book.d.sample, true)}
    ${large("worked", WHOLE, says.day(i.ask.at))}
    <div class="side">
      ${balloon(says.time(i.ask.at), `<span data-content>${esc(i.ask.name)}</span>:<br>“I worked through lunch”`, "The question").replace("</p><svg", '</p><p class="logged"></p><svg')}
      <label class="field full"><span>Your name</span><input name="name" autocomplete="name" maxlength="28" value="${esc(name)}"></label>
      <div class="say"><p role="status">You can’t undo this. Payroll may see your name.</p></div>
      <div class="main"><button type="button" data-does="yes">Yes, I saw it</button></div>
      <div class="rest"><button type="button" data-does="pass">Say nothing</button></div>
    </div>`;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const input = root.querySelector("input")!;
  const [yes, pass] = [...root.querySelectorAll<HTMLButtonElement>(".main button, .rest button")] as [HTMLButtonElement, HTMLButtonElement];
  let link: string | null = null;
  let plain = false; // his account didn't sign, and he has been told what is left without it
  let done = false; // his yes is with her, and the main button is his own way on
  let off = false; // nobody should say yes to this one

  const refuse = (why: string) => { off = true; yes.disabled = input.disabled = true; status.textContent = why; };
  // Her own link opened on her own phone. Another phone or browser can't be told apart, and the yes says so.
  const own = () => { if (!off && !book.d.sample && book.page.get().who === i.ask.who) refuse("This is your lunch. A coworker has to say yes."); };
  const stop = book.page.subscribe(own);
  own();
  // The link only claims a time. The network has the real one.
  void book.loggedAt(i).then((at) => {
    if (at === null) return refuse("That log has no such lunch. Don’t back it up.");
    if (at !== undefined) root.querySelector(".logged")!.innerHTML = says.time(at) === says.time(i.ask.at) && says.day(at) === says.day(i.ask.at) ? "The log has the same time."
      : `Logged at <span data-content>${says.time(at)}${says.day(at) === says.day(i.ask.at) ? "" : `, ${says.date(at)}`}</span>`;
  });

  root.onclick = async (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled) return;
    if (button.classList.contains("back")) return go("home");
    if (button === (link ? pass : done ? yes : null)) return go("home");
    if (button === pass) { await book.d.backup.pass(i); return go("home"); }
    if (button !== yes) return;
    if (link) { status.textContent = (await copy(itemUrl(link))) ? "Copied. Send it back." : SAY.uncopied; return; }
    if (!input.value.trim()) { status.textContent = SAY.name; return input.focus(); }
    yes.disabled = true;
    status.textContent = "Say yes if the app asks you to sign.";
    const sent = await book.answer(i, input.value, plain);
    if (off) return;
    if (!sent) { yes.disabled = false; status.textContent = SAY.name; return; }
    if (sent === "unsigned") {
      plain = true;
      yes.disabled = false;
      yes.textContent = "Send unsigned";
      status.textContent = "Your account didn’t sign. Unsigned, it’s only a typed name.";
      return;
    }
    input.disabled = true;
    // Whoever saw her lose a lunch may lose his own: the way on is his log.
    const onward = !book.d.sample && book.page.get().written.length ? SAY.mine : SAY.start;
    if (sent.reached) {
      done = true;
      root.querySelector<HTMLElement>(".rest")!.hidden = true;
      // What went out, line by line: his receipt.
      const row = (what: string, is: string) => `<div><dt>${what}</dt><dd data-content>${is}</dd></div>`;
      root.querySelector(".field")!.outerHTML = `<dl class="told">${row("Lunch", `${says.date(i.ask.at)}, ${says.time(i.ask.at)}`)}${row("Name", esc(sent.yes.name))}${row("Signed by", sent.yes.account ? "Your account" : "Nobody")}</dl>`;
      root.querySelector(".logged")!.remove();
      root.querySelector(".total")!.textContent = "Sent";
      root.querySelector(".for")!.innerHTML = `<span data-content>${esc(first(i.ask.name))}</span> has your yes`;
      status.textContent = "Do you lose lunches too?";
      yes.textContent = onward;
      yes.disabled = false;
      return;
    }
    link = sent.hash;
    yes.disabled = false;
    yes.textContent = "Copy the link";
    pass.textContent = onward;
    status.textContent = "Send this link back to finish.";
  };
  return stop;
}

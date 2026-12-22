// The coworker's side: one question about one lunch.

import { itemUrl } from "../site.ts";
import type { Shift } from "../domain/shifts.ts";
import type { Incoming } from "../state/backup.ts";
import type { Book } from "../state/book.ts";
import type { Go } from "./go.ts";
import { balloon, copy, header, tile } from "./parts.ts";
import { BACKED } from "./sandwich.ts";
import { clockIn, esc, first, SAY } from "../words.ts";

export async function showAsk(root: HTMLElement, book: Book, go: Go, i: Incoming): Promise<() => void> {
  const says = clockIn(book.d.zone);
  const name = await book.name();
  const lunch = { kind: "no-lunch", about: null, yes: null, index: i.ask.index, at: i.ask.at } as const;
  const shift: Shift = { at: i.ask.at, in: null, lunch, out: null, backed: null };
  root.innerHTML = `
    ${header("Back up a coworker", book.d.sample, true)}
    <div class="pic one">${tile(shift, says)}<p><span data-content>${says.day(i.ask.at)}</span><br><span class="logged"></span></p></div>
    <div class="side">
      ${balloon(says.time(i.ask.at), `<span data-content>${esc(i.ask.name)}</span>:<br>“I worked through lunch”`, "The question")}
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
  let off = false; // nobody should say yes to this one

  const refuse = (why: string) => { off = true; yes.disabled = input.disabled = true; status.textContent = why; };
  // Her own link opened on her own phone. Another phone or browser can't be told apart, and the yes says so.
  const own = () => { if (!off && !book.d.sample && book.page.get().who === i.ask.who) refuse("This is your own lunch. A coworker has to say yes."); };
  const stop = book.page.subscribe(own);
  own();
  // The link only claims a time. The network has the real one.
  void book.loggedAt(i).then((at) => {
    if (at === null) return refuse("That log has no such lunch. Don’t back it up.");
    if (at !== undefined) root.querySelector(".logged")!.innerHTML = `Logged at <span data-content>${says.time(at)}${says.day(at) === says.day(i.ask.at) ? "" : `, ${says.date(at)}`}</span>`;
  });

  root.onclick = async (e) => {
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled) return;
    if (button.classList.contains("back")) return go("home");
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
    pass.hidden = true;
    if (sent.reached) {
      // Nothing left to press or type, so nothing looks as if there were.
      root.querySelector(".field")!.remove();
      root.querySelector(".say")!.before(root.querySelector(".main")!);
      root.querySelector(".main")!.innerHTML = `<p class="done">${BACKED}Sent</p>`;
      status.innerHTML = `<span data-content>${esc(first(i.ask.name))}</span> has your yes${sent.yes.account ? ", signed by your account" : ""} as <span data-content>${esc(sent.yes.name)}</span>.`;
      return;
    }
    link = sent.hash;
    yes.disabled = false;
    yes.textContent = "Copy the link";
    status.textContent = "Send this link back to finish.";
  };
  return stop;
}

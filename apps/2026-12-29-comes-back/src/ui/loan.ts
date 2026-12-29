// One loan, from where each of its people stands, and the list of all of them.

import { acceptCall, answerCall, backCall, claimCall, decideCall, fineCall, type Mine } from "../chain/deposits.ts";
import type { Call } from "../chain/ports.ts";
import { parseCash } from "../domain/cash.ts";
import { ANSWER, NOBODY, SETTLE, dueAt, gone, roleOf, stageOf, waitsFor } from "../domain/deposit.ts";
import { tidy, lendHash } from "../domain/link.ts";
import { asAgreed, capital, money, namesOf, whose } from "../domain/say.ts";
import type { Told } from "../domain/seal.ts";
import { dayTime, inline } from "../domain/when.ts";
import { el, said } from "./el.ts";
import { copy, go, mark, marks, quiet, sentence, sums, type Ctx, type Shown } from "./parts.ts";
import { photoButton, picture } from "./photo.ts";
import { tideLine } from "./tide.ts";
import { cash } from "./words.ts";

const WORDS_MAX = 160;
type Kid = Parameters<typeof el>[2];
const note = (text: string) => el("p", { class: "note" }, text);
const rowLine = (hot: boolean, turn: number) => tideLine(hot ? 0.35 : 0.5, hot ? 4 : 1.5, false, turn);

export class LoanPage {
  private c: Ctx;
  private id = 0;
  /** The sum being picked: an answer, a decision, or a claim. */
  private sum: bigint | null = null;
  private text = "";
  private words = "";
  private photo: Uint8Array | null = null;
  private open: string | null = null;
  private told: Told | null | undefined;
  private toldFor = "";
  private shot: HTMLImageElement | null = null;
  private set = "";
  /** The money has just gone home, and the water covers the page. */
  flood = false;
  onAgain: (thing: string, amount: bigint) => void = () => undefined;

  constructor(c: Ctx) { this.c = c; }

  show(id: number): void { [this.id, this.sum, this.text, this.words, this.photo, this.open, this.set, this.flood, this.told, this.toldFor, this.shot] = [id, null, "", "", null, null, "", false, undefined, "", null]; }
  private pick = (v: bigint) => { this.sum = v; this.text = money(v); this.c.draw(); };
  private typed = (t: string) => { this.text = t; this.sum = parseCash(t); this.c.draw(); };
  /** What the lender said with a claim. It is fetched once, when it is first on screen. */
  private why(m: Mine): Kid {
    if (this.toldFor !== m.loan.note) {
      this.toldFor = m.loan.note;
      this.told = undefined;
      void this.c.w.claimOf(m.loan).then((t) => { this.told = t; this.shot = t?.after ? picture(t.after, t.words) : null; this.c.draw(); });
    }
    if (this.told === undefined) return el("p", { class: "note" }, "Fetching the photo");
    if (this.told === null) return el("p", { class: "note" }, "Open the first link again to see why.");
    return [el("p", { class: "note" }, el("q", { "data-content": true }, this.told.words)), this.shot ? el("div", { class: "shot" }, this.shot) : null];
  }

  private ask(title: string, rows: [string, string][], yes: string, call: Call | (() => Promise<Call>), home: boolean, photo = false): void {
    this.c.sheet.open({
      title, yes, photo, rows: [...rows, ["Network", "Paseo, a test network"], ["Fee", "Covered by the app"]],
      call: async () => (typeof call === "function" ? call() : call),
      done: async () => { this.flood = home; await this.c.w.look(); this.sum = null; this.c.go({ at: "loan", id: this.id }); },
    });
  }

  loan(m: Mine | null): Shown {
    const { w } = this.c, { me, now, book, mine } = w.state.get();
    if (!m) return mine === null ? { sea: [el("p", { class: "say", role: "status" }, "Looking")], sand: [] } : { sea: [el("p", { class: "say" }, "This loan isn’t yours to see."), go("Your loans", () => this.c.go({ at: "loans" }))], sand: [] };
    const { loan: l, id } = m, role = roleOf(l, me), stage = stageOf(l, now), n = namesOf(book, l);
    const [L, B, D] = [said(capital(n.lender)), said(capital(n.borrower)), said(capital(n.decider))];
    const due = dueAt(l), when = inline(due, now), inIt = l.claim > 0n ? l.claim : l.amount, alone = l.decider === NOBODY;
    const big = (v: bigint) => el("p", { class: "big", "data-content": true }, money(v));
    const line = (...k: Kid[]) => el("p", { class: "line" }, ...k);
    const thing = said(n.thing);
    const past = mark(dayTime(l.lockedAt, now), [role === "borrower" ? "You" : B.cloneNode(true), " put ", said(money(l.amount)), " down"]);
    const claimed = l.claim > 0n ? mark(dayTime(l.claimedAt, now), [role === "lender" ? "You" : L.cloneNode(true), " asked for ", said(money(l.claim))]) : null;
    const comes = mark(dayTime(due, now), [...(l.claim > 0n ? ["If nobody agrees, back to "] : [said(money(inIt)), " back to "]), role === "borrower" ? "you" : B.cloneNode(true)], true);
    const show = (sea: Kid[], sand: Kid[], more: Partial<Shown> = {}): Shown => ({ sea, sand, gone: gone(l, now), ...more });

    if (stage === "done") {
      const kept = l.amount - l.paid;
      const lent = role === "lender";
      const what = role === "decider" ? [big(l.paid), line("went to ", L, ", and ", said(money(l.claim - l.paid)), " to ", B, ".")]
        : lent && l.paid > 0n ? [big(l.paid), line("is yours, for ", thing, ". The rest is home with ", B, ".")]
        : [big(kept), line(lent ? ["is home with ", B, "."] : ["is home with you."])];
      return { sea: [...what, lent && n.sure ? go(["Lend ", thing.cloneNode(true), " again"], () => this.onAgain(n.thing, l.amount)) : go("Your loans", () => this.c.go({ at: "loans" }))], sand: [marks(past, claimed, l.paid === 0n ? mark("Home", "All of it", true) : mark("Settled", role === "borrower" ? [said(money(l.paid)), " to ", L] : null, true))], over: true };
    }
    if (stage === "due") {
      const mineAgain = role === "borrower";
      const send = () => this.ask(mineAgain ? `Take ${money(inIt)} back?` : `Send ${n.borrower} ${money(inIt)}?`, [["To", mineAgain ? "You" : capital(n.borrower)], ["Amount", cash(inIt)]], mineAgain ? "Take it back" : "Send it", backCall(id), true);
      return show([big(inIt), line(mineAgain ? "is yours again." : ["is ", said(whose(capital(n.borrower))), " again."]), mineAgain ? note("It waits here until you take it.") : null, mineAgain || role === "lender" ? go(mineAgain ? "Take it back" : ["Send it to ", B.cloneNode(true)], send) : null], [marks(mark(dayTime(due, now), "It’s time", true))]);
    }
    if (role === "lender") {
      if (stage === "held") {
        const wrong = !asAgreed(book, l);
        return show([big(l.amount), wrong ? el("p", { class: "line", role: "alert" }, "This isn’t what your link said. Don’t hand it over.") : line("for ", thing, " goes back to ", B, "."),
          go(["Fine, send ", said(money(l.amount)), " back"], () => this.ask(`Send ${money(l.amount)} back?`, [["To", capital(n.borrower)], ["Amount", cash(l.amount)], ["After this", "You can’t claim any of it"]], "Send it back", fineCall(id), true)),
          quiet("Something’s wrong", () => { this.show(id); this.c.go({ at: "claim", id }); })], [marks(mark(dayTime(due, now), "Your last chance to ask for any of it", true))]);
      }
      if (stage === "open" && l.offer > 0n) return show([big(l.offer), line("is what ", B, " offers of your ", said(money(l.claim)), "."),
        this.why(m), go(["Take ", said(money(l.offer))], () => this.ask(`Take ${money(l.offer)}?`, [["To you", cash(l.offer)], [`To ${n.borrower}`, cash(l.claim - l.offer)], ["After this", "It’s over"]], `Take ${money(l.offer)}`, acceptCall(id, l.offer), l.offer < l.amount))],
        [marks(alone ? null : mark("If you wait", [D, " picks the sum"]), comes)]);
      return show([big(l.claim), line(stage === "open" ? [B, " says no."] : ["is what you asked ", B, " for."]), this.why(m)], [marks(alone ? null : mark(stage === "open" ? "Now" : dayTime(l.claimedAt + ANSWER, now), [D, stage === "open" ? " picks the sum" : " may step in"]), comes)]);
    }
    if (role === "borrower") {
      if (stage === "held") return show([big(l.amount), line("for ", thing, " comes back to you."),
        this.set ? el("p", { class: "status", role: "status" }, this.set) : go("Remind me", () => void this.c.remind(`Comes Back: your ${money(l.amount)} is yours again.`, due, id).then((ok) => { this.set = ok ? "Set." : "The app said no. The chat tells you too."; this.c.draw(); }))], [marks(mark(dayTime(due, now), "It’s yours again", true))]);
      if (stage === "open") return show([big(l.offer), line(l.offer > 0n ? ["is your offer. ", L, " can take it", alone ? "." : [", or ", D, " picks the sum."]] : ["is your answer.", alone ? null : [" ", D, " picks the sum."]]), this.why(m)], [marks(comes)]);
      const v = this.sum, bad = v === null || v > l.claim;
      const send = () => this.ask(v === l.claim ? `Pay ${n.lender} ${money(v)}?` : v ? `Offer ${n.lender} ${money(v)}?` : `Tell ${n.lender} no?`,
        v === l.claim ? [[`To ${n.lender}`, cash(v)], ["After this", "It’s over"]] : [["If it’s taken", `${money(l.claim - v!)} is yours`], ["If not", alone ? `All ${money(l.claim)} is yours ${when}` : `${capital(n.decider)} picks the sum`]],
        v === l.claim ? `Pay ${money(v)}` : v ? `Offer ${money(v)}` : "Say no", answerCall(id, v!), false);
      return show([big(l.claim), line("is what ", L, " asks for."), this.why(m)],
        [sums({ most: l.claim, now: v, text: this.text, label: "What’s fair?", tap: this.pick, typed: this.typed }), go(bad ? "Pick a sum" : v === l.claim ? ["Pay ", said(money(v))] : v ? ["Offer ", said(money(v))] : "Pay nothing", bad ? null : send), l.claim < l.amount ? el("p", { class: "small" }, "The other ", said(money(l.amount - l.claim)), " is back with you.") : null, el("p", { class: "small" }, alone ? ["No answer? It’s yours too ", said(when), "."] : ["No answer by ", said(inline(l.claimedAt + ANSWER, now)), "? ", D, " decides."])]);
    }
    if (role === "decider") {
      if (stage === "held") return show([big(l.amount), line("is held for ", L, ". You pick the sum if it goes wrong.")], [marks(comes)]);
      if (stage === "asked" && now < l.claimedAt + ANSWER) return show([big(l.claim), line("is what ", L, " asks for. ", B, " answers first."), this.why(m)], [marks(mark(dayTime(l.claimedAt + ANSWER, now), "Then you can settle it"), comes)]);
      const v = this.sum, bad = v === null || v > l.claim;
      const settle = () => this.ask(`Settle at ${money(v!)}?`, [[`To ${n.lender}`, cash(v!)], [`To ${n.borrower}`, cash(l.claim - v!)], ["After this", "It’s final"]], `Settle at ${money(v!)}`, decideCall(id, v!), false);
      return show([big(l.claim), line("is what ", L, " asks for. ", B, stage === "asked" ? " didn’t answer." : l.offer > 0n ? [" offers ", said(money(l.offer)), "."] : " says no."), this.why(m)],
        [sums({ most: l.claim, now: v, text: this.text, also: l.offer, label: `What should ${n.lender} get?`, tap: this.pick, typed: this.typed }), go(bad ? "Pick a sum" : ["Settle at ", said(money(v))], bad ? null : settle), el("p", { class: "small" }, "It’s final. With no pick, it’s ", said(whose(capital(n.borrower))), " again ", said(when), ".")]);
    }
    return show([big(l.amount), line("is held until ", said(when), ".")], [marks(comes)]);
  }

  // ---------------------------------------------------------------- something's wrong

  claim(m: Mine | null): Shown {
    if (!m) return this.loan(null);
    const { now, book } = this.c.w.state.get(), { loan: l, id } = m, n = namesOf(book, l);
    const v = this.sum, bad = v === null || v === 0n || v > l.amount;
    const tap = (k: string) => { this.open = this.open === k ? null : k; this.c.draw(); document.getElementById(k === "sum" ? "sum" : "edit")?.focus(); };
    const next = () => {
      if (bad) { this.open = null; tap("sum"); return; }
      if (!this.words) { this.open = null; tap("why"); return; }
      this.ask(`Ask ${n.borrower} for ${money(v)}?`, [["Held on to", cash(v)], [`Back to ${n.borrower} now`, cash(l.amount - v)], ["You can claim", "Once"]], `Ask for ${money(v)}`,
        async () => { const note = await this.c.w.note(l, this.words, this.photo); if (!note) throw new Error("no link"); return claimCall(id, v, note); }, false, this.photo !== null || this.words.length > 30);
    };
    const editor = this.open === "sum" ? sums({ most: l.amount, now: v, text: this.text, label: "How much?", tap: this.pick, typed: this.typed })
      : el("form", { class: "edit", onsubmit: (e) => { e.preventDefault(); tap("why"); } }, el("label", { for: "edit" }, "What happened?"),
        el("div", { class: "field" }, el("input", { id: "edit", "data-key": "edit", autocomplete: "off", maxlength: WORDS_MAX, value: this.words, oninput: (e) => { this.words = tidy((e.target as HTMLInputElement).value, WORDS_MAX); this.c.draw(); } }), el("button", { type: "submit", class: "chip", "data-key": "ok" }, "OK")));
    const rest = bad ? null : l.amount - v;
    return {
      sea: [
        sentence(["Ask ", { data: n.borrower }, " for ", { key: "sum", label: "How much", text: v === null ? "how much" : money(v), empty: v === null }, " of the ", { data: money(l.amount) }, ". ", { key: "why", label: "What happened", text: this.words || "What happened?", empty: !this.words }], this.open, tap),
        this.photo ? el("div", { class: "shot" }, picture(this.photo, this.words || "The damage")) : null,
        go(bad ? "Pick a sum" : !this.words ? "Say what happened" : ["Ask for ", said(money(v))], next),
        photoButton(this.photo ? "Take another photo" : "Add a photo", (p) => { this.photo = p; this.c.draw(); }),
      ],
      sand: this.open ? [editor] : [marks(rest ? mark("Now", [said(money(rest)), " back to ", said(n.borrower)]) : null, mark(dayTime(now + SETTLE, now), ["If nobody agrees, back to ", said(n.borrower)], true))],
      gone: gone(l, now),
    };
  }

  // ---------------------------------------------------------------- all of them

  list(): Shown {
    const { w } = this.c, { mine, me, now, book, waiting, trouble } = w.state.get();
    const all = mine ?? [];
    const out = all.filter((m) => m.loan.state !== "done"), turn = out.filter((m) => waitsFor(m.loan, roleOf(m.loan, me), now)).length;
    const row = (m: Mine, i: number) => {
      const role = roleOf(m.loan, me), stage = stageOf(m.loan, now), n = namesOf(book, m.loan), hot = waitsFor(m.loan, role, now), l = m.loan;
      const what = stage === "done" ? (l.paid > 0n ? [said(money(l.paid)), " paid"] : "Back home") : stage === "due" ? "Home again" : hot ? "Waits for you" : stage === "held" ? said(dayTime(l.backAt, now)) : "Being settled";
      return el("li", { class: hot ? "mark strong" : stage === "done" ? "mark past" : "mark" }, rowLine(hot, i + 1), el("button", { type: "button", class: "loan", "data-key": `loan-${m.id}`, onclick: () => this.c.go({ at: "loan", id: m.id }) },
        el("b", { "data-content": true }, capital(n.thing)), el("b", { class: "end", "data-content": true }, l.claim > 0n && stage !== "done" ? `${money(l.claim)} of ${money(l.amount)}` : money(l.amount)),
        el("span", {}, role === "lender" ? "To " : role === "borrower" ? "From " : "You settle for ", said(role === "lender" ? n.borrower : n.lender)), el("span", { class: hot ? "end hot" : "end" }, what)));
    };
    return {
      sea: [
        trouble && !all.length ? el("p", { class: "say", role: "alert" }, "Can’t reach your loans. The money is safe.") : el("p", { class: "say" }, out.length ? [`${out.length} ${out.length === 1 ? "deposit" : "deposits"} out`, turn ? `, ${turn} ${turn === 1 ? "waits" : "wait"} for you.` : "."] : "Nothing out."),
        trouble && !all.length ? go("Try again", () => void w.look().then(() => this.c.draw())) : go("Lend something", () => this.c.go({ at: "write" })),
      ],
      sand: [el("ul", { class: "marks all" }, waiting.map((k, i) => el("li", { class: "mark" }, rowLine(false, i + 6), el("button", { type: "button", class: "loan", "data-key": `w-${k.offer.salt}`, onclick: () => void copy(this.c.linkTo(lendHash(k.offer, k.key))).then((ok) => { this.set = ok ? k.offer.salt : ""; this.c.draw(); }) },
        el("b", { "data-content": true }, capital(k.offer.thing)), el("b", { class: "end", "data-content": true }, money(k.offer.amount)), el("span", {}, "To ", said(k.offer.to)), el("span", { class: "end" }, this.set === k.offer.salt ? "Link copied" : "Not down yet")))), [...all].sort((a, b) => Number(waitsFor(b.loan, roleOf(b.loan, me), now)) - Number(waitsFor(a.loan, roleOf(a.loan, me), now)) || Number(a.loan.state === "done") - Number(b.loan.state === "done")).map(row))],
      gone: 0,
    };
  }
}

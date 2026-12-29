// What opens from a link: the borrower's side of the sentence, and the invitation to settle.

import { lockCall } from "../chain/deposits.ts";
import { toChainError, type Failure } from "../chain/errors.ts";
import { NOBODY } from "../domain/deposit.ts";
import { numberOf, readInvite, readLend, termsOf } from "../domain/link.ts";
import { capital, money, whose } from "../domain/say.ts";
import { dayTime, inline } from "../domain/when.ts";
import { APP_URL } from "../site.ts";
import { el, said } from "./el.ts";
import { copy, forBorrower, go, mark, marks, quiet, sentence, type Ctx, type Shown } from "./parts.ts";
import { picture } from "./photo.ts";
import { cash, trouble } from "./words.ts";

type Kid = Parameters<typeof el>[2];
const none = () => undefined;

export class LinkPage {
  private c: Ctx;
  private hash = "";
  /** The loan this link became: 0 for none yet, null while looking. */
  private used: number | null = null;
  private photo: HTMLImageElement | null = null;
  private who = false;
  private yes: { hash: string; address: string; heard: boolean } | null = null;
  private note = "";
  private stop: Failure | null = null;

  constructor(c: Ctx) { this.c = c; }

  show(hash: string): void {
    [this.hash, this.used, this.photo, this.who, this.yes, this.note, this.stop] = [hash, null, null, false, null, "", null];
    const r = readLend(hash);
    if (!r || r === "bad" || !this.c.inApp) return;
    void this.c.w.used(r.offer).then((id) => {
      if (this.hash !== hash) return;
      this.used = id;
      const m = id ? this.c.w.find(id) : null;
      if (m) this.c.go({ at: "loan", id }); else this.c.draw();
    }).catch((e: unknown) => { this.stop = toChainError(e).failure; this.c.draw(); });
    void this.c.w.firstPhoto(r.offer).then((p) => { if (p && this.hash === hash) { this.photo = picture(p, `${capital(r.offer.thing)}, before`); this.c.draw(); } }).catch(none);
  }
  private broken(text: Kid, sand: Kid[] = []): Shown {
    return { sea: [el("p", { class: "say", role: "alert" }, text), go("Your loans", () => this.c.go({ at: this.c.w.state.get().mine?.length ? "loans" : "write" }))], sand, gone: sand.length ? 1 : 0 };
  }

  // ---------------------------------------------------------------- the borrower

  join(): Shown {
    const r = readLend(this.hash);
    if (!r || r === "bad") return this.broken("Part of this link is missing. Ask for it again.");
    const { offer: o } = r, { w } = this.c, { me, now } = w.state.get();
    const day = inline(o.backAt, now || o.backAt - 86400);
    if (!this.c.inApp) return { sea: [sentence(forBorrower(o, Math.floor(Date.now() / 1000)), null, none), el("a", { class: "go", href: `${APP_URL}${this.hash}` }, "Open the Polkadot app")], sand: [marks(mark(dayTime(o.backAt, Math.floor(Date.now() / 1000)), "Back to you", true))] };
    if (this.used) return this.broken(["Someone already used this link. Ask ", said(o.from), " for a new one."], [marks(mark(dayTime(o.backAt, now), "Back to whoever paid", true))]);
    if (now && o.backAt <= now) return this.broken(["This link ran out ", said(day), ". Ask ", said(o.from), " for a new one."], [marks(mark(dayTime(o.backAt, now), ["Too late to lend ", said(o.thing)], true))]);
    if (me === o.lender) return this.broken(["This is your own link. Send it to ", said(o.to), "."]);
    const lock = () => this.c.sheet.open({
      title: `Put ${money(o.amount)} down?`, yes: `Put down ${money(o.amount)}`,
      rows: [["Amount", cash(o.amount)], ["Held by", `Neither of you: a contract on Paseo, a test network`], ["Yours again", capital(day)], [`${capital(o.from)} is paid if`, o.decider === NOBODY ? "You agree" : `You agree or ${o.judge} decides`], ["Fee", "Covered by the app"]],
      call: async () => { await w.account(); return lockCall({ lender: o.lender, decider: o.decider, amount: o.amount, backAt: o.backAt, terms: termsOf(o) }); },
      done: async () => { await w.open(this.hash); await w.look(); const id = await w.used(o).catch(() => 0); this.c.go(id ? { at: "loan", id } : { at: "loans" }); },
    });
    return {
      sea: [
        sentence(forBorrower(o, now), null, none),
        this.photo ? el("div", { class: "shot" }, this.photo) : null,
        this.stop ? el("p", { role: "alert", class: "status" }, trouble(this.stop)) : null,
        go(["Put down ", said(money(o.amount))], this.used === null ? null : lock),
        o.decider !== NOBODY ? quiet(["Who is ", said(o.judge), "?"], () => { this.who = !this.who; this.c.draw(); }, "who") : null,
      ],
      sand: [this.who ? el("div", { class: "edit" }, el("p", {}, said(o.from), " picked ", said(o.judge), " to settle it if you two can’t."), el("p", {}, "Don’t know ", said(o.judge), "? Ask for someone you both trust, before you pay."), el("p", {}, said(whose(o.judge)), " number: ", el("b", { "data-content": true }, numberOf(o.decider))))
        : marks(mark("Paid", [said(money(o.amount)), " locked"]), mark(dayTime(o.backAt, now), [said(money(o.amount)), " back to you"], true))],
      gone: 0,
    };
  }

  // ---------------------------------------------------------------- the person who settles

  invite(): Shown {
    const i = readInvite(this.hash);
    if (!i || i === "bad") return this.broken("Part of this link is missing. Ask for it again.");
    const { w } = this.c;
    const agree = async () => {
      try { this.yes = await w.agree(i); this.note = this.yes ? "" : trouble({ code: w.state.get().me === i.lender ? "unexpected" : "no-account", detail: "" } as Failure); } catch (e) { this.note = trouble(toChainError(e).failure); }
      this.c.draw();
    };
    if (this.yes) {
      const { hash, address, heard } = this.yes;
      return {
        sea: [el("p", { class: "say" }, heard ? [said(i.from), " knows. You’ll hear if there’s something to settle."] : ["Now tell ", said(i.from), "."]), go(["Copy your yes for ", said(i.from)], () => void copy(this.c.linkTo(hash)).then((ok) => { this.note = ok ? "Copied." : this.c.linkTo(hash); this.c.draw(); })), this.note ? el("p", { class: "status", role: "status" }, this.note) : null],
        sand: [marks(mark("Your number", el("b", { "data-content": true }, numberOf(address)), true)), el("p", { class: "small" }, said(i.from), " should see the same one.")], gone: 0,
      };
    }
    return {
      sea: [sentence([{ data: i.from }, " lends things out, with a deposit. If a loan goes wrong and they can’t agree, you pick the sum."], null, none), go("I’ll do it", () => void agree()), this.note ? el("p", { role: "alert", class: "status" }, this.note) : null],
      sand: [marks(mark("Until then", "Nothing to do"), mark("If they disagree", "You see both sides, and never hold the money", true))], gone: 0,
    };
  }
}

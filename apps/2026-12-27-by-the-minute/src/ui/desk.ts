// A seller's own page: who's asking now, and when nobody is, whether they're free and how to be found.

import { setOpenCall, type AskSeen, type PageSeen } from "../chain/minute.ts";
import { clock, minutes, money, price } from "../domain/words.ts";
import { pageLink } from "../site.ts";
import { callFrame, type CallWays } from "./call.ts";
import { h, type Child } from "./h.ts";
import { Instrument } from "./instrument.ts";
import { copier, go, plain, Screen, type Shell } from "./parts.ts";
import { opening, usual } from "./price.ts";
import { World } from "./world.ts";

export interface DeskWays extends CallWays { change(): void; people(): void; call(id: number): void; chat(): void }

export class Desk {
  readonly screen: Screen;
  private lines = new Instrument();
  private shape = new Instrument((n) => { this.minute = n; this.update(); });
  private minute = -1;
  private copy = copier();
  private told = "";
  /** The call this screen saw running: its two sums stay up until the seller turns away. */
  private on: number | null = null;
  private w: World;
  private ways: DeskWays;
  constructor(w: World, shell: Shell, ways: DeskWays) { this.w = w; this.ways = ways; this.screen = new Screen(shell); this.copy.on(() => this.update()); }

  update(): void {
    const { w, ways } = this, { page: p, asks } = w.state.get();
    if (!p) return;
    const a = World.first(asks, w.me(), w.now());
    const ended = a ? undefined : asks.find((x) => x.id === this.on && x.state === "over" && x.mins > 0);
    if (ended) return this.screen.draw(callFrame(w, p, ended, this.lines, { ...ways, desk: () => { this.on = null; this.update(); } }));
    if (a) {
      this.on = a.state === "running" ? a.id : null;
      const waiting = asks.filter((x) => x.state === "asked" && x.id !== a.id).length;
      const f = callFrame(w, p, a, this.lines, ways);
      this.screen.draw({ ...f, rest: [f.rest, waiting > 0 && h("p", { class: "row" }, `${waiting} more waiting`)] });
      return;
    }
    const { free, doing } = w.state.get(), open = p.open, isFree = free > w.now(), mine = p.owner === w.me();
    const done = asks.filter((x) => x.state === "over" && x.mins > 0), limit = usual(p.terms.rate);
    if (this.minute < 0) this.minute = opening(p.terms).minute;
    this.shape.set({ rate: p.terms.rate, free: p.terms.free, limit, minute: this.minute, from: `They put in ${money(limit)}`, to: "You earn", dark: "yours", white: "goes back" });
    const pick = (on: boolean, key: string, big: string, small: string) => h("button", { class: "key", type: "button", "data-key": key, disabled: doing !== null, "aria-pressed": String(isFree === on), onclick: () => void w.sayFree(on) }, h("b", null, big), h("span", null, small));
    const link = pageLink(p.id);
    this.screen.draw({
      title: !open ? "Your page is closed" : p.terms.walkIn ? "Nobody’s in" : "Are you free now?",
      known: h("p", { data: true }, `${p.terms.name}, ${price(p.terms)}`),
      answers: open && !p.terms.walkIn && h("div", { class: "keys tiles", role: "group", "aria-label": "Free now" }, pick(true, "free", "Yes", isFree ? `until ${clock(free)}` : "for an hour"), pick(false, "busy", "No", "they can still ask")),
      lines: done.length > 0 ? receipts(w, done, p.terms.walkIn ? "visit" : "call") : this.shape,
      act: open || !mine
        ? [go(w, "copy", this.copy.words("Copy my link"), () => void this.copy.copy(link)), this.copy.shown()]
        : go(w, "open", "Open it again", () => void w.send("open", () => setOpenCall(p.id, true))),
      rest: h("div", { class: "links" },
        mine && plain(w, "change", "Edit page", ways.change),
        mine && plain(w, "people", "Who can answer", ways.people),
        mine && open && plain(w, "close", "Close page", () => void w.send("close", () => setOpenCall(p.id, false))),
        plain(w, "chat", this.told || "Open the chat", () => { void w.chat().then((ok) => { if (!ok) { this.told = w.sample ? "Works in the Polkadot app" : "Look for By the Minute in Chats"; this.update(); } }); })),
    });
  }
}

function receipts(w: World, all: readonly AskSeen[], what: string): HTMLElement {
  const sum = all.reduce((x, a) => x + a.paid, 0n);
  return h("section", { class: "list" }, h("h2", null, `${money(sum)} from ${all.length} ${what}${all.length === 1 ? "" : "s"}`),
    h("ul", null, all.map((a): Child => h("li", { data: true }, h("span", null, w.caller(a)), h("span", null, clock(a.endedAt)), h("span", null, minutes(a.mins)), h("b", null, money(a.paid))))));
}

/** Somebody's page as they'd say it: for callers' screens. */
export const whose = (p: PageSeen): string => World.seller(p);

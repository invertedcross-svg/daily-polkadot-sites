// More than one person can answer a page. The owner sends an invite, the other person sends a reply,
// and the owner lets them in. Two links, one signature, and nobody can add themselves.

import { addPersonCall, removePersonCall, type PageSeen } from "../chain/minute.ts";
import { MOST_PEOPLE, type Person } from "../domain/meter.ts";
import { addLink, joinLink, type Joiner } from "../site.ts";
import { h, type Child } from "./h.ts";
import { copier, field, go, plain, Screen, type Shell } from "./parts.ts";
import type { Ask } from "./sheet.ts";
import { World } from "./world.ts";

/** Everyone who can answer a page. `more` is what stands beside a name. */
const list = (p: PageSeen, more: (x: Person, name: string, i: number) => Child, extra: Child = null, now = false): HTMLElement =>
  h("section", { class: "list" }, now ? h("h2", null, "Who answers now") : h("h2", { data: true }, p.terms.name), h("ul", null, p.people.map((x, i): Child => {
    const name = x.name || `Person ${i + 1}`;
    return h("li", null, h("span", { data: true }, name), x.who === p.owner ? h("span", null, "owner") : more(x, name, i));
  }), extra));

export class PeopleScreen {
  readonly screen: Screen;
  private copy = copier();
  private w: World;
  private ways: { ask(a: Ask): void };
  constructor(w: World, shell: Shell, ways: { ask(a: Ask): void }) { this.w = w; this.ways = ways; this.screen = new Screen(shell); this.copy.on(() => this.update()); }
  update(): void {
    const { w } = this, { page: p } = w.state.get();
    if (!p) return;
    const off = (who: string, name: string) => () => this.ways.ask({
      title: `Remove ${name}?`, rows: [["New calls", `${name} won’t see them`], ["Costs you", "Nothing"]], button: `Remove ${name}`,
      call: () => removePersonCall(p.id, who), done: () => void w.moved(),
    });
    this.screen.draw({
      title: "Who can answer?", known: h("p", null, "They read callers’ notes. You get the money."),
      lines: list(p, (x, name, i) => plain(w, `off${i}`, "Remove", off(x.who, name))),
      act: p.people.length >= MOST_PEOPLE ? h("p", null, `That’s all ${MOST_PEOPLE}. Remove someone first.`) : [go(w, "invite", this.copy.words("Copy an invite"), () => void this.copy.copy(joinLink(p.id))), this.copy.shown()],
      rest: h("p", { class: "row" }, "They open it and send you a link back."),
    });
  }
}

export class JoinScreen {
  readonly screen: Screen;
  private copy = copier();
  private name = "";
  private asked = false;
  private input: HTMLElement;
  private w: World;
  private ways: { desk(page: number): void };
  constructor(w: World, shell: Shell, ways: { desk(page: number): void }) {
    this.w = w; this.ways = ways; this.screen = new Screen(shell);
    this.copy.on(() => this.update());
    this.input = field({ id: "mine", label: "Your name", value: "", max: 24, auto: "given-name", on: (v) => { this.name = v; this.update(); } });
    void w.appName().then((n) => { const el = this.input.querySelector("input")!; if (el.value === "") { el.value = this.name = n; this.update(); } });
  }
  update(): void {
    const { w } = this, { page: p } = w.state.get();
    if (!p) return;
    const owner = p.people.find((x) => x.who === p.owner)?.name || "the owner";
    if (p.people.some((x) => x.who === w.me())) { this.screen.draw({ title: `You answer for ${p.terms.name}`, act: go(w, "desk", "Open the page", () => this.ways.desk(p.id)) }); return; }
    this.screen.draw({
      title: `Answer for ${p.terms.name}?`, known: h("p", null, `Callers’ notes come to you too. The money goes to ${owner}.`), answers: this.input, lines: this.others(p),
      act: [go(w, "reply", this.copy.words(`Copy link for ${owner}`), () => void this.reply(p.id), { off: this.name === "" }), this.copy.shown()],
      rest: h("p", { class: "row" }, this.asked ? "Sign in to the Polkadot app first." : `${owner} opens it and lets you in.`),
    });
  }
  /** Who is there already. On a phone the name and the button come first, and there is no room for more. */
  private others(p: PageSeen): HTMLElement { const el = list(p, () => h("span", null, "answers"), null, true); el.classList.add("beside"); return el; }
  private async reply(id: number): Promise<void> {
    const who = (await this.w.signIn().catch(() => null))?.me() ?? null;
    this.asked = who === null;
    if (who === null) { this.update(); return; }
    await this.copy.copy(addLink({ id, who, key: (await this.w.keys()).public, name: this.name }));
  }
}

export class AddScreen {
  readonly screen: Screen;
  private w: World;
  private x: Joiner;
  private done: () => void;
  constructor(w: World, x: Joiner, shell: Shell, done: () => void) { this.w = w; this.x = x; this.done = done; this.screen = new Screen(shell); }
  update(): void {
    const { w, x } = this, { page: p } = w.state.get();
    if (!p) return;
    const name = x.name || "this person";
    if (p.people.some((y) => y.who === x.who)) { this.screen.draw({ title: `${name} can answer`, known: h("p", { data: true }, p.terms.name), act: go(w, "people", "See who can", this.done) }); return; }
    if (w.me() !== p.owner) { this.screen.draw({ title: "This is for the owner", known: h("p", null, `Only the owner of ${p.terms.name} can let people in.`), act: go(w, "me", "Sign in", () => void w.signIn().then(() => w.read())) }); return; }
    this.screen.draw({
      title: `Let ${name} answer?`, known: h("p", null, `${name} will read callers’ notes for ${p.terms.name}. The money still goes to you.`),
      lines: list(p, () => h("span", null, "answers"), h("li", null, h("span", { data: true }, name), h("span", null, "not yet")), true),
      act: go(w, "add", `Let ${name} in`, () => void w.send("add", () => addPersonCall(p.id, x)).then((ok) => { if (ok) this.done(); }), { also: plain(w, "no", "Not now", this.done) }),
    });
  }
}

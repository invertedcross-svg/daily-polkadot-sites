// Who is at a piano now, and the way in for someone who plays.

import { clockPm, trouble } from "../domain/words.ts";
import { Board, link, type Row } from "./board.ts";
import { fill } from "./h.ts";
import type { World } from "./world.ts";

export class Home extends Board {
  private w: World;
  private to: { night(id: number): void; setup(): void; how(): void; sample(): void };
  constructor(w: World, to: { night(id: number): void; setup(): void; how(): void; sample(): void }) {
    super();
    this.w = w;
    this.to = to;
    this.el.dataset.role = "home";
  }
  tick(): void { /* nothing here moves by itself */ }
  update(): void {
    const { open, trouble: bad } = this.w.state.get();
    const nights = open ?? [];
    if (bad) this.sign("No answer from", "The line");
    else this.sign(nights.length ? "Playing right now" : "Nobody is playing", nights.length ? `${nights.length} ${nights.length === 1 ? "piano" : "pianos"}` : "right now");
    this.drawRows(nights.slice(0, 4).map((n): Row => ({ key: `n${n.id}`, title: `${n.name}, ${n.place}`, right: `to ${clockPm(n.closesAt)}`, weight: 0, mark: "song", tap: () => this.to.night(n.id), label: `${n.name} at ${n.place}, until ${clockPm(n.closesAt)}` })));
    this.drawPanel(bad ? { title: "No answer", sub: trouble(bad), big: "", keys: [{ key: "act", text: "Try again", tone: "go", tap: () => void this.w.read() }] }
      : { title: "Do you play?", sub: "Guests put money on songs. You play what you like.", big: "", keys: [{ key: "act", text: "Open a night", tone: "go", tap: this.to.setup }] });
    this.branch.hidden = true;
    fill(this.nav, link("sample", "See a sample night", this.to.sample), link("how", "How it works", this.to.how));
    this.draw();
  }
}

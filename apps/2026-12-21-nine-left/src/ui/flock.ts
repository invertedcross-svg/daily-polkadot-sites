// The birds. On the student's side one large engraving stands for each class still hers. On the
// teacher's side a small white one stands for each person in the room.

import { calm, el, FLIGHT } from "./el.ts";

type Kind = "crane" | "heron" | "flamingo";
/** Width over height, so a bird keeps its room before its picture arrives. */
const SHAPE: Record<Kind, number> = { crane: 562 / 820, heron: 533 / 820, flamingo: 599 / 820 };

/**
 * Where each stands, back to front, in a scene 390 wide and 404 high. `turn` is the order they came:
 * the highest leaves first, and the first is the last one left. Every head stands clear of the next,
 * so the birds can be counted.
 */
const STANDS: readonly { turn: number; kind: Kind; x: number; foot: number; tall: number; flip?: true }[] = [
  { turn: 10, kind: "heron", x: 86, foot: -40, tall: 292 },
  { turn: 11, kind: "heron", x: 123, foot: -40, tall: 300, flip: true },
  { turn: 4, kind: "crane", x: -9, foot: -30, tall: 322, flip: true },
  { turn: 5, kind: "crane", x: 173, foot: -30, tall: 334 },
  { turn: 1, kind: "heron", x: -53, foot: -26, tall: 366, flip: true },
  { turn: 2, kind: "heron", x: 218, foot: -24, tall: 350 },
  { turn: 0, kind: "crane", x: 0, foot: -14, tall: 386 },
  { turn: 6, kind: "flamingo", x: 10, foot: -8, tall: 204 },
  { turn: 3, kind: "flamingo", x: 207, foot: -8, tall: 236, flip: true },
  { turn: 7, kind: "heron", x: 24, foot: -2, tall: 246 },
  { turn: 8, kind: "heron", x: 240, foot: 0, tall: 214, flip: true },
  { turn: 9, kind: "crane", x: 98, foot: 0, tall: 284 },
];

export class Flock {
  /** The outer box says the birds may be cut by the screen's edge; the inner one cuts them. */
  readonly el = el("div", { class: "flock", "aria-hidden": "true" });
  private birds: { turn: number; img: HTMLImageElement }[];
  private shown: number | null = null;

  constructor() {
    this.birds = STANDS.map((b) => ({
      turn: b.turn,
      img: el("img", {
        class: "bird", alt: "", src: `./photos/${b.kind}-ink.webp`, draggable: "false", decoding: "async",
        style: `--x:${b.x - 195 + (b.tall * SHAPE[b.kind]) / 2};--foot:${b.foot};--tall:${b.tall};--wide:${b.tall * SHAPE[b.kind]};--flip:${b.flip ? -1 : 1};--tone:${b.turn % 3}`,
      }),
    }));
    this.el.append(el("div", {}, this.birds.map((b) => b.img)));
  }

  /**
   * `n` birds stand here. `ghosts` more are drawn as shapes: classes that could be bought. When one
   * fewer stands than before, it slides out under the line first.
   */
  show(n: number, ghosts = 0): void {
    const before = this.shown;
    this.shown = n;
    this.el.style.setProperty("--shift", String(ghosts ? 0 : [0, 64, 88][n] ?? 0)); // one or two stand in the middle
    for (const { turn, img } of this.birds) {
      const goes = before !== null && turn === n && turn < before && !calm();
      img.classList.toggle("ghost", turn >= n && turn < n + ghosts);
      if (goes) {
        img.classList.add("goes");
        setTimeout(() => { img.classList.remove("goes"); img.hidden = turn >= (this.shown ?? 0) + ghosts; }, FLIGHT);
      } else if (!img.classList.contains("goes")) img.hidden = turn >= n + ghosts;
    }
  }
  /** The one that leaves next. */
  next(): HTMLImageElement | null { return this.birds.find((b) => b.turn === (this.shown ?? 0) - 1)?.img ?? null; }
  ready(): Promise<unknown> { return Promise.all(this.birds.filter((b) => !b.img.hidden).map((b) => b.img.decode().catch(() => undefined))); }
}

const ROW: readonly Kind[] = ["crane", "heron", "crane", "heron", "crane", "crane", "heron", "crane", "crane", "heron", "crane", "heron"];

/**
 * The room: a white bird for everyone here, the last of them pink when it is yours, a dark shape for
 * every mat still free, and at the end a pale one for each person on the way.
 */
export class Room {
  readonly el = el("div", { class: "room", "aria-hidden": "true" });
  private was: number | null = null;

  /** `slides`: the newest arrival comes in over the line, after the one on the other side has left. */
  show(here: number, coming: number, mats: number, slides = false, you = false): void {
    const spots = Math.min(mats, 24);
    this.el.classList.toggle("two", spots > 12);
    const look = (i: number) => `mat ${i < here ? (you && i === here - 1 ? "in you" : "in") : i >= spots - coming ? "coming" : "free"}`;
    const lands = slides && this.was !== null && here === this.was + 1 && !calm() ? here - 1 : -1;
    if (this.was === here && this.el.childElementCount === spots && lands < 0) {
      [...this.el.children].forEach((m, i) => { m.className = look(i) + (m.classList.contains("lands") ? " lands" : ""); });
      return;
    }
    this.was = here;
    this.el.replaceChildren(...Array.from({ length: spots }, (_, i) =>
      el("span", { class: look(i) + (i === lands ? " lands" : "") }, el("i", { class: `mark ${ROW[i % ROW.length]}${i % 4 === 1 ? " flip" : ""}` }))));
  }
}

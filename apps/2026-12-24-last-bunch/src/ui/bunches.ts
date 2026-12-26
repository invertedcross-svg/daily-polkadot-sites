// The table: one clay flower for each bunch that is left, and a dent where one has gone.

import { h, still } from "./h.ts";

export class Bunches {
  readonly el = h("ul", { class: "bunches", "aria-hidden": "true" });
  private items: HTMLElement[] = [];
  private was = -1;

  /** `mine` is the place in the list of the person's own yes, or -1. Bunches go from the end. */
  set(count: number, left: number, mine: number): void {
    if (this.items.length !== count) {
      this.items = Array.from({ length: count }, (_, i) => h("li", { class: `f${(i * 7) % 3}`, style: `--turn:${((i * 47) % 50) - 25}deg` }, h("b"), h("i")));
      this.el.replaceChildren(...this.items);
      this.el.dataset.size = count <= 14 ? "7" : count <= 30 ? "10" : "15";
      this.was = -1;
    }
    this.items.forEach((li, i) => {
      const here = i < left;
      const goes = !here && this.was > i && !still();
      li.classList.toggle("gone", !here);
      li.classList.toggle("mine", !here && mine >= 0 && i === count - 1 - mine);
      if (goes) (li.lastElementChild as HTMLElement).animate([{ opacity: 1, transform: "rotate(var(--turn)) scale(1)" }, { opacity: 0, transform: "rotate(var(--turn)) translateY(-28px) scale(1.25)" }], { duration: 320, easing: "cubic-bezier(.3,0,.2,1)" });
    });
    this.was = left;
  }
}

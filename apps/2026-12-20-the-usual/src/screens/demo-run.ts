// The sample week, as a person moves through it: which moment it is (Wednesday evening, Thursday's
// cutoff, Saturday's pickup, after pickup) and whose eyes they're looking through (Mira, a
// regular; Ines, the baker; Sam, a neighbour with no usual yet). Moving forward plays the next
// part of the scenario on the same in-memory week, so the screens can redraw in place and the
// punch happens in front of the person. Moving back starts the week again.
//   #demo                      Wednesday, Mira
//   #demo=thursday             after the cutoff, Mira
//   #demo=thursday/ines        after the cutoff, Ines
//   #demo=saturday/ines        Saturday 9:12 am, Ines (Mira is at the door)
//   #demo=end/ines             11 am, collected
//   #demo=wednesday/sam        Wednesday, Sam (starting a usual)

import { h } from "../ui/dom.ts";
import { forgetCards } from "../ui/card.ts";
import { DEMO_CLOCK, buildDemo, demoClose, demoSaturday, demoThursday, type Demo } from "../demo.ts";
import { dayName, dateShort, clockTime } from "../domain/club.ts";
import type { Ctx, Screen, Where } from "../app.ts";

export const STAGES = ["wednesday", "thursday", "saturday", "end"] as const;
export type Stage = (typeof STAGES)[number];
export type View = "mira" | "ines" | "sam";
export interface Target { stage: Stage; view: View }

export function stageOf(hash: string): Target {
  const m = /^#demo(?:=([a-z]+)(?:\/([a-z]+))?)?$/.exec(hash);
  const stage = (STAGES as readonly string[]).includes(m?.[1] ?? "") ? (m![1] as Stage) : "wednesday";
  const view = (["mira", "ines", "sam"] as const).find((v) => v === m?.[2]) ?? "mira";
  return { stage, view };
}

export const hashOf = (t: Target) => (t.stage === "wednesday" && t.view === "mira" ? "#demo" : `#demo=${t.stage}${t.view === "mira" ? "" : `/${t.view}`}`);

const NEXT: Record<Stage, { to: Stage; label: string } | null> = {
  wednesday: { to: "thursday", label: "Skip ahead to Thursday 8 pm" },
  thursday: { to: "saturday", label: "Skip ahead to Saturday morning" },
  saturday: { to: "end", label: "Skip ahead to 11 am" },
  end: null,
};

export class DemoRun {
  d: Demo = buildDemo();
  stage: Stage = "wednesday";
  view: View = "mira";

  /** Moves the week to a moment. Returns true when it moved forward or stayed (a redraw in place is enough). */
  async goTo(t: Target): Promise<boolean> {
    const from = STAGES.indexOf(this.stage);
    const to = STAGES.indexOf(t.stage);
    let kept = true;
    if (to < from) {
      this.d = buildDemo();
      forgetCards();
      this.stage = "wednesday";
      kept = false;
    }
    while (STAGES.indexOf(this.stage) < to) {
      const next = STAGES[STAGES.indexOf(this.stage) + 1];
      if (next === "thursday") await demoThursday(this.d);
      if (next === "saturday") await demoSaturday(this.d);
      if (next === "end") await demoClose(this.d);
      this.stage = next;
    }
    if (t.view !== this.view) kept = false;
    this.view = t.view;
    this.d.club.as(this.d.who[t.view]);
    return kept;
  }

  where(): Where {
    return { backend: this.d.club, clock: DEMO_CLOCK, names: this.d.names, demo: this };
  }

  async screen(main: HTMLElement, ctx: Ctx): Promise<Screen & { kind: string }> {
    const where = this.where();
    const id = this.d.bakery.id;
    const s = this.view === "ines"
      ? new (await import("./bake.ts")).BakeScreen(main, ctx, where, id)
      : new (await import("./bakery.ts")).BakeryScreen(main, ctx, where, id);
    return Object.assign(s, { kind: `demo:${this.view}` });
  }

  /** The bar at the bottom of every sample screen: the moment, whose view, and the one way forward. */
  bar(): HTMLElement {
    const now = this.d.club.now();
    const moment = `${dayName(now, DEMO_CLOCK)} ${dateShort(now, DEMO_CLOCK)}, ${clockTime(now, DEMO_CLOCK)}`;
    const next = NEXT[this.stage];
    const views: { v: View; label: string }[] = [{ v: "mira", label: "Mira" }, { v: "ines", label: "Ines, the baker" }];
    if (this.stage === "wednesday") views.push({ v: "sam", label: "Sam" });
    return h("aside.demo-bar", { "aria-label": "Sample week" },
      h("div.demo-where",
        h("p.demo-moment", h("span.sr-only", "Sample week at Small Hours Bakery. It is "), moment),
        h("nav.demo-views", { "aria-label": "Whose view" },
          views.map(({ v, label }) => h("a.demo-view", { href: hashOf({ stage: this.stage, view: v }), "aria-current": v === this.view ? "true" : undefined }, label)),
        ),
      ),
      next
        ? h("a.btn.primary.demo-next", { href: hashOf({ stage: next.to, view: this.view === "sam" ? "mira" : this.view }), "data-act": "skip-ahead" }, next.label)
        : h("a.btn.ghost.demo-next", { href: "#demo", "data-act": "restart" }, "Start the week again"),
    );
  }
}

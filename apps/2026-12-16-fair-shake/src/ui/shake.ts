// The Shake: the week drawn as a court. Before the draw, everyone who entered sits in the ball
// drum; a ball is bigger for each week its player missed, because that puts them ahead. After
// the draw, the balls roll out of the drum in draw order: onto the court's places first, then
// onto the bench as the waiting list. With reduced motion they are simply there.

import { h, reduceMotion } from "./dom.ts";
import { initials } from "../screens/common.ts";
import type { EntryView, Phase } from "../chain/types.ts";

export interface CourtInput {
  phase: Phase | "none";
  places: number;
  order: readonly EntryView[]; // ranked first, then unranked entries
  me: string | null;
  teams?: Map<string, number>; // account -> team index, once teams are worked out
}

function ball(e: EntryView, me: string | null, team?: number): HTMLElement {
  const w = Math.min(e.missesBefore, 3);
  const mine = e.account === me;
  const label = `${e.nick}${mine ? " (you)" : ""}${e.missesBefore ? `, missed ${e.missesBefore} week${e.missesBefore === 1 ? "" : "s"}` : ""}`;
  return h("span.ball", {
    class: [mine ? "mine" : "", team !== undefined ? `team-${team}` : ""].join(" "),
    style: `--weight:${w}`,
    title: label,
    dataset: { account: e.account },
  },
    h("span.ball-face", { "aria-hidden": "true" }, initials(e.nick)),
    h("span.ball-name", e.nick, mine ? h("span.you", " · you") : null),
    e.missesBefore ? h("span.ball-miss", { "aria-hidden": "true" }, "+" + e.missesBefore) : null,
  );
}

export function court(c: CourtInput): HTMLElement {
  const drawnish = c.phase === "drawn" || c.phase === "settled";
  const ins = drawnish ? c.order.filter((e) => e.status === "in") : [];
  const waiting = drawnish ? c.order.filter((e) => e.status === "waiting") : [];
  const inDrum = drawnish ? [] : c.order.filter((e) => e.status === "entered");
  const free = Math.max(0, c.places - ins.length);

  const sum = drawnish
    ? `${ins.length} of ${c.places} places taken${waiting.length ? `, ${waiting.length} waiting` : ""}`
    : `${inDrum.length} in the drum for ${c.places} places`;

  const drum = h("div.drum", { class: c.phase === "sealed" ? "sealed" : drawnish ? "empty" : "" },
    h("div.drum-shell", { "aria-hidden": "true" }),
    h("ul.drum-balls", { "aria-label": "Entered" }, inDrum.map((e) => h("li", ball(e, c.me)))),
    c.phase === "sealed" ? h("span.drum-seal", "Sealed") : null,
    !drawnish && inDrum.length === 0 ? h("p.drum-empty", "Nobody has entered yet") : null,
  );

  const slots = h("ol.slots", { "aria-label": "Places on court" },
    ins.map((e) => h("li.slot.taken", ball(e, c.me, c.teams?.get(e.account)))),
    Array.from({ length: drawnish ? free : c.places }, () => h("li.slot.free", h("span.sr-only", "Free place"))),
  );

  return h("figure.shake", { "aria-label": sum, dataset: { phase: c.phase } },
    drum,
    h("div.floor",
      h("div.floor-lines", { "aria-hidden": "true" }),
      slots,
    ),
    h("div.bench", { hidden: !drawnish },
      h("p.bench-label", waiting.length ? "Waiting list, in order" : "Nobody waiting"),
      h("ol.bench-balls", waiting.map((e) => h("li", ball(e, c.me)))),
    ),
    h("figcaption.sr-only", sum),
  );
}

/** Roll the drawn balls out of the drum, in draw order. Resolves when they have landed. */
export async function play(fig: HTMLElement): Promise<void> {
  if (reduceMotion()) return;
  const drum = fig.querySelector<HTMLElement>(".drum");
  const balls = [...fig.querySelectorAll<HTMLElement>(".slot.taken .ball, .bench-balls .ball")];
  if (!drum || !balls.length) return;
  fig.classList.add("playing");
  const d = drum.getBoundingClientRect();
  const cx = d.left + d.width / 2, cy = d.top + d.height / 2;
  const shake = drum.animate([
    { transform: "rotate(0)" }, { transform: "rotate(-7deg)" }, { transform: "rotate(6deg)" },
    { transform: "rotate(-4deg)" }, { transform: "rotate(3deg)" }, { transform: "rotate(0)" },
  ], { duration: 700, easing: "ease-in-out" });
  for (const b of balls) b.style.opacity = "0";
  await shake.finished.catch(() => undefined);
  const step = Math.max(60, Math.min(150, 1800 / balls.length));
  const runs = balls.map((b, i) => {
    const r = b.getBoundingClientRect();
    const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    b.style.opacity = "";
    return b.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(0.5) rotate(-300deg)`, opacity: 0 },
      { opacity: 1, offset: 0.12 },
      { transform: "translate(0, 0) scale(1.08) rotate(0)", offset: 0.82 },
      { transform: "none", opacity: 1 },
    ], { duration: 720, delay: i * step, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" }).finished.catch(() => undefined);
  });
  await Promise.all(runs);
  fig.classList.remove("playing");
}

// The table: every team by place, read the way a host reads it out. Rows slide to their new
// places when marks arrive (FLIP), and the round's points roll in beside each total.

import { h, reduceMotion } from "./dom.ts";
import type { Quiz } from "../domain/quiz.ts";
import { standings, placeWords, popcount } from "../domain/score.ts";

export interface TableOpts {
  /** H160s whose row is "you". */
  me?: string | null;
  /** Highlight a team (the host's view: none). */
  showRound?: boolean;
  /** Payouts by team index, once finished. */
  won?: bigint[] | null;
  money?: (u: bigint) => string;
  compact?: boolean;
}

const lastRects = new Map<string, number>();

export function standingsTable(q: Quiz, o: TableOpts = {}): HTMLElement {
  const st = standings(q.teams.map((t) => ({ index: t.index, score: t.score })));
  const last = q.masks[q.markedRounds - 1];
  const list = h("ol.table", { "aria-label": q.markedRounds ? `The table after round ${q.markedRounds}` : "Teams so far" });
  for (const row of st) {
    const t = q.teams[row.index];
    const mine = !!o.me && !t.paper && t.who === o.me.toLowerCase();
    const tied = st.filter((x) => x.place === row.place).length > 1;
    const gained = last ? popcount(last[row.index] ?? 0) : null;
    const won = o.won?.[row.index] ?? 0n;
    list.append(h("li.row", { dataset: { key: `${q.id}:${row.index}` }, class: [mine ? "mine" : "", t.paper ? "paper-team" : ""].join(" ").trim() || undefined },
      h("span.place", { "aria-label": `${placeWords(row.place)}${tied ? ", tied" : ""}` }, placeWords(row.place)),
      h("span.who", h("span.name", t.name), h("span.sub", [mine ? "You" : null, t.paper ? "On paper" : null, `${t.players} ${t.players === 1 ? "player" : "players"}`].filter(Boolean).join(" · ")),
        won > 0n && o.money ? h("span.won", `Wins ${o.money(won)}`) : null),
      o.showRound !== false && gained !== null ? h("span.gain", { "aria-label": `${gained} in round ${q.markedRounds}` }, `+${gained}`) : null,
      h("span.total", { "aria-label": `${row.score} points` }, String(row.score)),
    ));
  }
  requestAnimationFrame(() => flip(list));
  return list;
}

/** Slide rows from where they were last drawn to where they are now. */
function flip(list: HTMLElement) {
  const rows = [...list.querySelectorAll<HTMLElement>(".row")];
  const moves: [HTMLElement, number][] = [];
  for (const r of rows) {
    const key = r.dataset.key ?? "";
    const y = r.getBoundingClientRect().top + window.scrollY;
    const was = lastRects.get(key);
    lastRects.set(key, y);
    if (was !== undefined && Math.abs(was - y) > 2) moves.push([r, was - y]);
  }
  if (reduceMotion()) return;
  moves.forEach(([r, dy], i) => r.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 560, delay: i * 40, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }));
}

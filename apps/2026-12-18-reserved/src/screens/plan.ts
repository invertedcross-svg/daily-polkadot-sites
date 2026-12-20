// Tonight’s plan: one lane per table, a bar per booking, from opening to closing, and a line for
// now. A seated table is sage, one still to come is ink, and a guest who said they’re running
// late gets an amber stretch at the front of the bar: how much longer the table is held for them.
// The same bookings come as a list under it (the way a phone reads them, and a screen reader).

import { h, s } from "../ui/dom.ts";
import { GRACE, STATE_WORDS, endOf, noShowFrom, tableName, type Booking, type Restaurant } from "../domain/booking.ts";
import { clock, local } from "../domain/schedule.ts";
import { dollars } from "../domain/money.ts";

export interface PlanRow { b: Booking; name: string; note?: string; messages: number; ghost?: boolean }

const HOUR = 3600;

/** The plan’s time span: from half an hour before the first booking or opening, to closing or the last bar’s end. */
export function spanOf(r: Restaurant, seatings: number[], rows: PlanRow[]): [number, number] | null {
  const starts = [...seatings, ...rows.map((x) => x.b.start)];
  if (!starts.length) return null;
  const from = Math.min(...starts);
  const to = Math.max(...seatings.map((x) => x + r.rules.tableMins * 60), ...rows.map((x) => endOf(x.b)));
  return [from - (from % HOUR), to + ((HOUR - (to % HOUR)) % HOUR)];
}

export function timeline(r: Restaurant, rows: PlanRow[], span: [number, number], now: number, pick: (row: PlanRow) => void, label = "Tonight’s plan by table"): HTMLElement {
  const [from, to] = span;
  const width = to - from;
  const pct = (t: number) => `${(((Math.min(Math.max(t, from), to) - from) / width) * 100).toFixed(3)}%`;
  const hours: number[] = [];
  for (let t = from; t <= to; t += HOUR) hours.push(t);
  const tz = r.timeZone;
  const lanes = r.tables.map((seats, i) => {
    const mine = rows.filter((x) => x.b.table === i);
    return h("div.lane", { role: "listitem" },
      h("span.lane-label", h("strong", `${i + 1}`), h("span", `${seats} seats`)),
      h("div.lane-track",
        mine.map((x) => {
          const b = x.b;
          const late = b.late > 0 && b.state === "booked";
          const lateEnd = noShowFrom(b);
          const bar = h("button.bar", {
            type: "button",
            class: `s-${b.state}${late ? " late" : ""}${x.ghost ? " ghost" : ""}`,
            // --i staggers the bars' entrance across the evening, earliest first (style.css, "plan").
            style: `left:${pct(b.start)};width:calc(${pct(endOf(b))} - ${pct(b.start)});--i:${Math.max(0, Math.round((b.start - from) / 1800))}`,
            onclick: () => pick(x),
          },
          // The name read aloud is the visible name with the rest in words around it, so a voice
          // user can say what they see ("click Daniel Ruiz") and a screen reader hears it all.
          late ? h("span.held", { style: `width:${(((lateEnd - b.start) / (endOf(b) - b.start)) * 100).toFixed(2)}%`, "aria-hidden": "true" }) : null,
          h("span.sr-only", `${clock(b.start, tz)}, `),
          h("span.bar-name", x.name),
          h("span.sr-only", `, ${b.party} people, ${tableName(b.table)}, ${x.ghost ? "not saved yet" : b.coming && b.state === "booked" ? "Confirmed" : STATE_WORDS[b.state]}${late ? `, running ${b.late} minutes late` : ""}${x.messages ? ", has a message" : ""}`),
          h("span.bar-meta", { "aria-hidden": "true" }, `${b.party}${late ? ` · ${b.late} min late` : ""}`, x.messages ? [" · ", noteMark()] : null));
          return bar;
        }),
      ),
    );
  });
  const nowLine = now >= from && now <= to ? h("div.now", { style: `left:${pct(now)}`, "aria-hidden": "true" }, h("span", clock(now, tz))) : null;
  // Where a phone’s narrow view should start: an hour before now if the evening is under way,
  // otherwise just before the first booking. The page scrolls there once and then leaves it alone.
  const first = rows.length ? Math.min(...rows.map((x) => x.b.start)) : from;
  const focus = (now >= from && now <= to ? now - HOUR : first - HOUR / 2) - from;
  return h("div.plan", { role: "region", "aria-label": label },
    h("div.plan-scroll", { "data-focus-x": String(Math.max(0, focus / width)) },
      h("div.plan-inner", { style: `--hours:${Math.max(1, hours.length - 1)}` },
        h("div.plan-head", { "aria-hidden": "true" },
          h("span.plan-corner"),
          // the hour label under the now pill would be covered by it, so it is left out
          h("div.plan-hours", hours.filter((t) => !(now >= from && now <= to && Math.abs(t - now) < 40 * 60)).map((t) => h("span", { style: `left:${pct(t)}` }, clock(t, tz).replace(":00", ""))))),
        h("div.lanes", { role: "list" }, lanes),
        h("div.plan-overlay", nowLine),
      ),
    ),
    h("ul.plan-key", { "aria-label": "What the colours mean" },
      h("li", h("i.k-booked", { "aria-hidden": "true" }), "To come"),
      h("li", h("i.k-arrived", { "aria-hidden": "true" }), "Seated"),
      h("li", h("i.k-late", { "aria-hidden": "true" }), "Late, held"),
      rows.some((x) => x.ghost) ? h("li", h("i.k-ghost", { "aria-hidden": "true" }), "New") : null,
      nowLine ? h("li", h("i.k-now", { "aria-hidden": "true" }), "Now") : null,
    ),
  );
}

/** The same evening as a list, by time. */
export function planList(r: Restaurant, rows: PlanRow[], now: number, pick: (row: PlanRow) => void): HTMLElement {
  const tz = r.timeZone;
  const sorted = [...rows].sort((a, b) => a.b.start - b.b.start || a.b.table - b.b.table);
  if (!sorted.length) return h("p.empty", "No bookings yet for this day.");
  return h("ol.plan-list", sorted.map((x) => {
    const b = x.b;
    const due = b.state === "booked" && now >= noShowFrom(b);
    const tag = b.state === "booked"
      ? b.late ? h("span.tag.amber", `Late ${b.late} · held ${clock(noShowFrom(b), tz)}`) : due ? h("span.tag.wine", "Not seated yet") : b.coming ? h("span.tag", "Confirmed") : null
      : h("span.tag", { class: b.state === "arrived" ? "olive" : "" }, STATE_WORDS[b.state]);
    return h("li",
      h("button.plan-item", { type: "button", onclick: () => pick(x) },
        h("span.pi-time.num", clock(b.start, tz)),
        h("span.pi-main",
          h("span.pi-line", h("strong", x.name), h("span.pi-tags", tag, x.messages ? h("span.tag", `${x.messages} message${x.messages === 1 ? "" : "s"}`) : null)),
          h("span.pi-sub", `${b.party} ${b.party === 1 ? "person" : "people"} · ${tableName(b.table)}${b.deposit > 0n ? ` · ${dollars(b.deposit)} deposit` : ""}${b.guest ? "" : " · added by you"}`),
          x.note ? h("span.pi-note", `“${x.note}”`) : null,
        ),
      ),
    );
  }));
}

/** The day's count in two groups that never break inside: "11 bookings · 38 guests" and
 *  "7 seated · 1 running late". Set on two lines, so no dot ever ends or starts a line. */
export function planCount(rows: PlanRow[]): [string, string] {
  const live = rows.filter((x) => x.b.state === "booked" || x.b.state === "arrived");
  const guests = live.reduce((n, x) => n + x.b.party, 0);
  const seated = live.filter((x) => x.b.state === "arrived").length;
  const late = live.filter((x) => x.b.state === "booked" && x.b.late > 0).length;
  const nb = (t: string) => t.replace(/ /g, "\u00a0");
  return [
    [`${live.length} booking${live.length === 1 ? "" : "s"}`, `${guests} guests`].map(nb).join(" · "),
    [seated ? `${seated} seated` : "", late ? `${late} running late` : ""].filter(Boolean).map(nb).join(" · "),
  ];
}

/** A small picture of a table plan, for the join form’s preview. */
export function tablesPicture(tables: number[]): SVGSVGElement {
  const w = 300;
  const cols = 6;
  const cell = w / cols;
  const rows = Math.max(1, Math.ceil(tables.length / cols));
  const svg = s("svg", { viewBox: `0 0 ${w} ${rows * cell}`, class: "tables-pic", role: "img", "aria-label": `${tables.length} tables: ${tables.join(", ")} seats` });
  tables.forEach((seats, i) => {
    const x = (i % cols) * cell + cell / 2;
    const y = Math.floor(i / cols) * cell + cell / 2;
    const r = 8 + seats * 1.6;
    svg.append(s("rect", { x: x - r, y: y - r * 0.7, width: r * 2, height: r * 1.4, rx: 6, class: "t" }), s("text", { x, y: y + 4, "text-anchor": "middle", class: "tn" }, String(seats)));
  });
  return svg;
}

export const graceText = (b: Booking, tz: string) => `held until ${clock(b.start + GRACE + b.late * 60, tz)}`;
export const minuteOf = (ts: number, tz: string) => local(ts, tz).minute;

/** A drawn speech mark for "has messages", at the set stroke weight, in place of a glyph. */
function noteMark() {
  return s("svg", { class: "note-mark", viewBox: "0 0 16 16", width: "13", height: "13" },
    s("path", { d: "M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linejoin": "round" }));
}

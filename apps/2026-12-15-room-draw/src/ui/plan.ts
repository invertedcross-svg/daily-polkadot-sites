// The floor plan: rooms drawn like an estate agent's madori, two rows either side of a
// hall, each with its door swing and window. During bidding it shows the rooms; once the
// draw is done, each person's name and price is stamped into their room.

import { h, s, reduceMotion } from "./dom.ts";
import type { Room, RoomTag } from "../domain/codec.ts";

export const TAG_WORDS: Record<RoomTag, string> = {
  ensuite: "En-suite", balcony: "Balcony", big: "Biggest", quiet: "Quiet", light: "Lots of light", small: "Small", "shared-bath": "Shares a bathroom", street: "Faces the street",
};

export interface Stamp { person: string; price: string; mine: boolean; note?: string }

export interface PlanOptions {
  rooms: Room[];
  stamps?: (Stamp | null)[]; // by room
  values?: string[]; // by room, e.g. the amount in your bid
  focus?: number | null; // highlighted room
  onPick?: (room: number) => void;
  animate?: boolean;
  label: string;
}

function door(side: "top" | "bottom") {
  // a door leaf and its quarter-circle swing, drawn in a 28x28 box
  return s("svg", { class: `door door-${side}`, viewBox: "0 0 28 28", "aria-hidden": "true" },
    s("path", { d: side === "bottom" ? "M2 26 L2 2 A24 24 0 0 1 26 26" : "M2 2 L2 26 A24 24 0 0 0 26 2", fill: "none" }));
}

export function plan(o: PlanOptions): HTMLElement {
  const n = o.rooms.length;
  const top = Math.ceil(n / 2);
  const rows = [o.rooms.slice(0, top).map((r, i) => ({ r, i })), o.rooms.slice(top).map((r, i) => ({ r, i: i + top }))];
  const weight = (r: Room) => (r.size && r.size > 0 ? Math.max(6, Math.min(40, r.size)) : 12);
  const animate = o.animate && !reduceMotion();

  const roomEl = ({ r, i }: { r: Room; i: number }, side: "top" | "bottom") => {
    const st = o.stamps?.[i] ?? null;
    const tags = r.tags.map((t) => TAG_WORDS[t]).join(" · ");
    const label = [r.name, r.size ? `${r.size} square metres` : "", tags, st ? `${st.person}, ${st.price}` : "", o.values?.[i] ? `your bid ${o.values[i]}` : ""].filter(Boolean).join(", ");
    const body = [
      h("span.room-no", `R${i + 1}`),
      h("span.room-name", r.name),
      r.size ? h("span.room-size", `${r.size} m²`) : null,
      tags ? h("span.room-tags", tags) : null,
      o.values?.[i] ? h("span.room-value", o.values[i]!) : null,
      st ? h("span.room-who", { style: animate ? `--d:${i * 110}ms` : undefined, class: animate ? "drop" : undefined }, st.person) : null,
      st ? h("span.hanko", { class: animate ? "drop" : undefined, style: animate ? `--d:${i * 110 + 220}ms` : undefined }, st.price) : null,
      st?.note ? h("span.room-note", st.note) : null,
      h("span.window", { "aria-hidden": "true" }),
      door(side),
    ];
    const attrs = {
      class: `room t${i % 8}${st?.mine ? " mine" : ""}${o.focus === i ? " focus" : ""}`,
      style: `flex-grow:${weight(r)}`,
      "aria-label": label,
      dataset: { room: String(i) },
    };
    return o.onPick
      ? h("button", { ...attrs, type: "button", onclick: () => o.onPick?.(i) }, body)
      : h("div", { ...attrs, role: "group" }, body);
  };

  return h("figure.plan", { "aria-label": o.label },
    h("div.plan-row.plan-top", rows[0]!.map((x) => roomEl(x, "top"))),
    h("div.plan-hall", h("span", "Hall · kitchen · shared")),
    rows[1]!.length ? h("div.plan-row.plan-bottom", rows[1]!.map((x) => roomEl(x, "bottom"))) : null,
  );
}

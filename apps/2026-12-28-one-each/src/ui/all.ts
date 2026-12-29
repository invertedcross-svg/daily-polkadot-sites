// Everything this person gives or is in line for, newest first.
import type { Seen } from "../chain/gives.ts";
import { NONE, people, winners, type Turn } from "../domain/give.ts";
import { inline } from "../domain/when.ts";
import { many } from "../domain/say.ts";
import { el } from "./el.ts";
import { DEAF, go, note, crowd, say, share, tray, type Ctx, type Shown } from "./parts.ts";

const WORDS: Partial<Record<Turn, string>> = { got: "You got one", missed: "You go first next time", collected: "Picked up", passed: "Passed on", draw: "Time to draw", drawing: "Drawing", leftover: "Some left", gone: "All gone", off: "Called off" };
export function allPage(c: Ctx, turn: (s: Seen, now: number) => Turn): Shown {
  const { all, me, now, trouble } = c.w.state.get();
  if (!all?.length) return { a: [say(trouble ? DEAF : all ? "Nothing here yet." : "Looking"), all ? note("Or open someone’s link.") : null], bar: [trouble ? go("Try again", () => void c.w.look()) : go("Give something away", () => c.go({ at: "write" }))] };
  const line = (s: Seen): string => {
    if (s.g.giver !== me) { const t = turn(s, now); return WORDS[t] ?? `Draw ${inline(s.r.closesAt, now)}`; }
    if (s.r.phase === "open") return now >= s.r.closesAt ? "Time to draw" : `${people(s.r)} in line, draw ${inline(s.r.closesAt, now).replace(", ", ",\u00a0")}`;
    return s.r.phase === "drawn" ? s.g.place === "" ? (s.r.codes === NONE ? "Send the codes" : "Codes sent") : `${s.r.collected} of ${winners(s.r)} handed over` : s.r.phase === "off" ? "Called off" : "Drawing";
  };
  /** Whether something waits for this person. */
  const needs = (s: Seen): boolean => { const t = turn(s, now); return s.g.giver === me ? (s.r.phase === "drawn" && s.g.place === "" && s.r.codes === NONE) || (s.r.phase === "open" && now >= s.r.closesAt) || s.r.phase === "sealed" : t === "got" || t === "draw" || t === "drawing"; };
  return {
    a: [say("Your giveaways"), null, el("ul", { class: "list" }, all.map((s, i) => el("li", {}, el("button", { type: "button", class: "row", "data-key": `row${s.id}`, onclick: () => c.go({ at: s.g.giver === me ? "give" : "take", id: s.id }) }, el("span", { class: "world", "data-world": `row${i}` }), el("span", { "data-content": true }, el("b", {}, many(s.r.count, s.g.what)), el("br"), needs(s) ? el("b", { class: "due" }, line(s)) : line(s))))))],
    bar: [go("Give something away", () => c.go({ at: "write" }))],
    worlds: Object.fromEntries(all.map((s, i) => [`row${i}`, ((n, look) => (s.r.phase === "drawn" ? (s.g.place ? tray(winners(s.r) - s.r.collected, look, s.r.count) : crowd(Math.min(n, 5), 0, look)) : n ? crowd(Math.min(n, 9), share(Math.min(n, 9), s.r.size[0], n), null) : tray(s.r.count, look)))(people(s.r), { shape: s.g.shape, color: s.g.color })])),
  };
}

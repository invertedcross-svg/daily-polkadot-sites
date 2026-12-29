// The giver's side of one giveaway: who wants one, the draw, and the counter.

import { againCall, drawCall, moreCall, postCall, sealCall, stopCall, type Seen } from "../chain/gives.ts";
import { readCodes } from "../domain/codes.ts";
import { NONE, left, people, winners, type Mine, type Round } from "../domain/give.ts";
import { crowdOf, drawAt, every, lateAt, many, nextTime } from "../domain/say.ts";
import { setDay } from "../domain/when.ts";
import { el, said, type Kid } from "./el.ts";
import { BLOCK, DEAF, OWED, chip, copy, crowd, go, note, promise, queue, quiet, say, share, status, tray, wait, world, type Ctx, type Shown } from "./parts.ts";

/** The app can't say which block it is, so the second half of a draw waits this long. */
export const WAIT = 14;

export class GivePage {
  private c: Ctx;
  private id = 0;
  private set = "";
  private open: "more" | "codes" | null = null;
  private text = "";
  /** The other round, when there are two to look after. */
  private other = false;
  private sealed: { key: string; at: number } | null = null;
  /** Numbers at the counter: who came, read once a look. */
  numbers: { key: string; done: number[]; gave: number[] } | null = null;

  constructor(c: Ctx) { this.c = c; }
  show(id: number): void { [this.id, this.set, this.open, this.text, this.other, this.numbers] = [id, "", null, "", false, null]; }

  /** The round to look after: the one being handed out, until it is all gone or the next is due. */
  pick(s: Seen, now: number): { round: number; r: Round; m: Mine; two: boolean } {
    const b = s.before, two = b !== null && b.r.phase === "drawn" && s.r.phase !== "drawn";
    const handing = two && b.r.collected < winners(b.r) && now < s.r.closesAt;
    const old = b !== null && (handing !== this.other || (s.r.phase === "off" && !this.other)) && two;
    return old ? { ...b, two } : { round: s.round, r: s.r, m: s.m, two };
  }

  give(s: Seen | null): Shown {
    const { c } = this, { now, trouble } = c.w.state.get();
    if (!s) return { a: [say(trouble ? DEAF : "Looking")], bar: trouble ? [go("Try again", () => void c.w.look())] : [] };
    const { round, r, two } = this.pick(s, now), g = s.g, id = s.id, look = { shape: g.shape, color: g.color };
    const n = people(r), pic = crowdOf(n, r.count), digital = g.place === "";
    const ask = (title: string, rows: [string, string][], yes: string, call: Parameters<typeof c.sheet.open>[0]["call"], first?: string) => c.sheet.open({ title, rows, yes, call, ...(first ? { first } : {}), done: async () => { this.open = null; this.text = ""; await c.w.look(); c.draw(); } });
    const copyLink = () => void copy(c.linkTo(id)).then((ok) => { this.set = ok ? "Copied." : c.linkTo(id); c.draw(); });
    const link = go("Copy the link", copyLink);
    const swap = two ? quiet([round === s.round ? "Last time’s " : "Next time’s ", said(g.what)], () => { this.other = !this.other; this.numbers = null; c.draw(); void c.w.look(); }, "swap") : null;
    const more = this.open === "more"
      ? el("div", { class: "edit" }, el("p", { class: "ask" }, "How many more?"), el("div", { class: "chips even" }, [1, 2, 5, 10, 25].map((k) => chip(`+${k}`, false, () => ask(`Give ${k} more?`, [["Then", many(r.count + k, g.what)], ["It can’t", "Go down again"]], `Add ${k}`, async () => moreCall(id, round, k)), `more${k}`, true))))
      : null;
    const add = quiet(["Add more ", said(g.what)], () => { this.open = more ? null : "more"; c.draw(); }, "more");
    add.setAttribute("aria-expanded", more ? "true" : "false");
    const stop = quiet(g.every ? "Stop repeating" : "Call it off", () => ask("Call it off?", [["After this", OWED]], "Stop", async () => stopCall(id)), "stop");
    const again = (count: number) => { const at = setDay(now, 1, 10); ask(`${many(count, g.what)} more?`, [["The draw", drawAt({ ...r, closesAt: at }, now)], ["Goes first", "Whoever missed out"]], "Open it", async () => againCall(id, count, at)); };

    if (r.phase === "open") {
      const due = now >= r.closesAt;
      const draw = () => ask("Draw now?", [["In line", String(n)], ["To give", many(r.count, g.what)], ["Who picks", n > r.count ? BLOCK : "Nobody: enough for all"]], "Draw", async () => sealCall(id, round));
      return {
        a: [el("div", {}, el("p", { class: "big", "data-content": true }, String(n)), say(n === 1 ? "wants one of your " : "want one of your ", said(many(r.count, g.what)), ".")), null, world("crowd"), el("p", { class: "say foot" }, due ? "Time’s up." : ["Draw ", said(drawAt(r, now)), g.every ? [", ", said(every(g.every))] : null, "."])],
        b: [more ?? el("div", { class: "over" }, world("line"), r.size[0] > 0 ? say(said(String(r.size[0])), r.size[0] === 1 ? " who missed out goes first." : " who missed out go first.") : promise(nextTime(g.every)))],
        bar: [due ? go("Draw now", draw) : link, status(this.set)],
        c: [el("div", {}, add, swap, stop)],
        worlds: { crowd: n ? crowd(pic.people, share(pic.people, r.size[0], n), null) : tray(r.count, look), line: r.size[0] > 0 ? queue(r.size[0], r.size[1], look, r.count) : queue(2, 12, look, r.count) },
      };
    }
    if (r.phase === "sealed") {
      const key = `${id} ${round}`;
      if (this.sealed?.key !== key) { this.sealed = { key, at: now }; setTimeout(() => c.draw(), WAIT * 1000); }
      const ready = now - this.sealed.at >= WAIT - 1;
      return {
        a: [el("div", {}, el("p", { class: "big", "data-content": true }, String(n)), say("in the draw for ", said(many(r.count, g.what)), ".")), null, world("crowd"), el("p", { class: "say foot" }, "A block nobody has seen yet picks.")],
        b: [say("Nobody can choose. Not even you.")],
        bar: [ready ? go("See who got one", () => ask("Finish the draw?", [["It shows", "Who got one, for everyone"]], "Show it", async () => drawCall(id, round))) : wait("A few seconds more")],
        worlds: { crowd: crowd(pic.people, share(pic.people, r.size[0], n), null, { air: { look, count: pic.people - pic.miss, turn: now } }) },
      };
    }
    if (r.phase === "off") return { a: [say("Called off.")], b: [note(OWED)], bar: [go("Start it again", () => again(g.count))], c: [note("The same link works.")] };

    const got = winners(r), over = left(r), todo = got - r.collected;
    const wait4 = n - r.count - r.passed, late = lateAt(g.place, r), over4 = late !== null && now >= late;
    const rest = () => ask(`Pass on the other ${todo}?`, [["Goes to", `The next ${Math.min(todo, wait4)} in line`], ["If someone’s late", "Their number still works"]], "Pass them on", async () => moreCall(id, round, todo));
    const nums = this.numbers, codes = r.codes !== NONE;
    const send = () => {
      const list = readCodes(this.text);
      ask(`Send ${list.length} codes?`, [["Each one", "Opens on one phone only"], ["Kept for", "Two weeks"]], "Send them", async () => postCall(id, round, await c.w.seal(id, round, list)), "Say yes in the app: the file");
    };
    const list = readCodes(this.text);
    const middle: Kid = digital
      ? codes ? [say("The codes are out."), note("Each phone opens its own.")] : [el("div", { class: "edit" }, el("label", { for: "edit" }, "Paste ", said(String(got)), " codes, one to a line"), el("textarea", { id: "edit", "data-key": "edit", value: this.text, oninput: (e) => { this.text = (e.target as HTMLTextAreaElement).value; c.draw(); } }), list.length ? note(said(String(list.length)), " of ", said(String(got)), " here.") : null)]
      : [say(todo === 0 ? "Everyone has been." : nums?.done.length ? ["Number ", said(String(nums.done.at(-1))), " just took one."] : "Nobody at the counter yet."), el("ul", { class: "numbers", "aria-label": "Numbers handed over" }, Array.from({ length: Math.min(60, r.count + r.passed) }, (_, i) => el("li", { "data-content": true, class: nums?.done.at(-1) === i + 1 && todo > 0 ? "done now" : nums?.done.includes(i + 1) ? "done" : nums?.gave.includes(i + 1) || i + 1 > n ? "gave" : "" }, String(i + 1))))];
    return {
      a: [el("div", {}, el("p", { class: "big", "data-content": true }, String(digital ? got : r.collected)), digital ? say("won one of your ", said(many(r.count, g.what)), ".") : over4 ? say(said(g.what), " handed over.") : say("of ", said(many(got, g.what)), " handed over.")), null, world("tray"), el("p", { class: "say foot" }, over > 0 ? [said(String(over)), " left: first come, first served."] : [said(String(n - r.count - r.passed)), " missed out, and go first ", said(nextTime(g.every)), "."])],
      b: [more ?? el("div", {}, middle)],
      bar: [digital && !codes ? go("Send the codes", list.length >= got && got > 0 ? send : null) : !digital && over4 && todo > 0 && wait4 > 0 ? go(["Pass on the other ", said(String(todo))], rest) : s.r.phase === "drawn" ? go("Give more away", () => again(g.count)) : null, status(this.set)],
      c: [el("div", {}, s.r.phase === "open" && round !== s.round && people(s.r) > 0 ? note("Next time: ", said(String(people(s.r))), " in line.") : null, s.r.phase === "drawn" || (digital && !codes) ? null : quiet("Copy the link", copyLink, "link"), !digital && todo > 0 && wait4 > 0 ? (over4 ? null : quiet(["Pass on the other ", said(String(todo))], rest, "rest")) : add, swap, g.every ? stop : null)],
      worlds: { tray: digital ? crowd(pic.people, pic.miss, look) : tray(todo + over, look, r.count) },
    };
  }
}

// What someone sees who opened a link: one of them for me, the draw, and the counter.

import { collectCall, drawCall, passCall, sealCall, type Seen } from "../chain/gives.ts";
import { NONE, left, people, turnOf, type Mine, type Round, type Turn } from "../domain/give.ts";
import { crowdOf, drawAt, every, many, nextTime, onDay } from "../domain/say.ts";
import { el, said, type Kid } from "./el.ts";
import { WAIT } from "./give.ts";
import { GOLD, WHITE, alone, copy, crowd, go, note, queue, quiet, say, status, tray, world, type Ctx, type Shown } from "./parts.ts";
import { WHO_WORDS } from "./write.ts";

export class TakePage {
  private c: Ctx;
  private set = "";
  private sealed: { key: string; at: number } | null = null;
  private code: { key: string; text: string | null } | null = null;
  /** When this phone saw its own hand-over, so the counter can tell it is happening now. */
  private handed: number | null = null;
  constructor(c: Ctx) { this.c = c; }
  show(): void { [this.set, this.code, this.handed] = ["", null, null]; }

  /** The round this person is in: one to pick up first, then what they missed, then the newest. */
  pick(s: Seen, now: number): { round: number; r: Round; m: Mine; turn: Turn; next: Round | null } {
    const b = s.before, newest = { round: s.round, r: s.r, m: s.m, turn: turnOf(s.r, s.m, now), next: null };
    if (!b || newest.turn === "in" || newest.turn === "got") return b && turnOf(b.r, b.m, now) === "got" ? { ...b, turn: "got", next: s.r } : newest;
    const turn = turnOf(b.r, b.m, now);
    return turn === "got" || turn === "collected" || turn === "missed" || (turn === "leftover" && s.r.phase === "open") ? { ...b, turn, next: s.r.phase === "open" ? s.r : null } : newest;
  }

  take(s: Seen | null): Shown {
    const { c } = this, { now, trouble } = c.w.state.get();
    if (!c.inApp) return { a: [say("One each, for real people."), null, world("tray")], b: [say("Open it in the Polkadot app to take one.")], bar: [el("a", { class: "go", href: c.linkTo(-1) }, "Open the app")], worlds: { tray: tray(12, { shape: 3, color: 0 }) } };
    if (!s) return { a: [say(trouble ? "Can’t reach it right now." : "Looking")], bar: trouble ? [go("Try again", () => void c.w.look())] : [] };
    const { round, r, turn, m, next } = this.pick(s, now), g = s.g, id = s.id, look = { shape: g.shape, color: g.color };
    const n = people(r), pic = crowdOf(n, r.count), thing = said(many(r.count, g.what)), digital = g.place === "";
    const ask = (title: string, rows: [string, string][], yes: string, call: Parameters<typeof c.sheet.open>[0]["call"], first?: string, after?: () => void) => c.sheet.open({ title, rows, yes, call, ...(first ? { first } : {}), done: async () => { after?.(); await c.w.look(); c.draw(); } });
    const join = (to: number, when: Round) => ask("Take one?", [["What", g.what], ["From", g.from || "Someone with this link"], ["Where", g.place || "A code, on this phone"], ["Who", WHO_WORDS[g.who].long], ["The giver sees", "A number, never a name"], ...(when.phase === "drawn" ? [] : [["The draw", drawAt(when, now)] as [string, string]])], "One for me", () => c.w.join(id, to, g), g.who === "account" ? undefined : "Say yes in the app: you’re a person");
    const mine = (color: string, holds: boolean, ...k: Kid[]) => el("div", { class: "side" }, el("div", {}, ...k), world(holds ? "holding" : color === GOLD ? "first" : "me"));
    const worlds = { crowd: crowd(pic.people, 0, null), tray: tray(r.count, look), holding: alone(WHITE, look), first: alone(GOLD, null), me: alone(WHITE, null), line: queue(Math.max(1, r.size[0]), 5, look, r.count) };
    const who = g.from ? ["From ", said(g.from), ". "] : null;
    const place = digital ? null : [said(g.place), ". "];
    const joinNext = next ? go("One for me", () => join(s.round, next)) : go("Remind me", () => void this.remind(`One Each: look for more ${g.what}.`, now + 86400, id));

    switch (turn) {
      case "join": case "soon": return {
        a: [el("div", {}, el("p", { class: "big", "data-content": true }, String(r.count)), say(said(g.what), ". One each.")), note(who, place, "Draw ", said(drawAt(r, now)), g.every ? [", ", said(every(g.every))] : null, "."), world("tray"), el("p", { class: "say foot" }, n === 0 ? "Nobody in line yet." : [said(String(n)), n === 1 ? " wants one so far." : " want one so far."])],
        b: [m.first ? mine(GOLD, false, say("You go first this time."), note("You missed out last time.")) : el("div", { class: "over" }, world("line"), say("Missed out? First ", said(nextTime(g.every)), "."))],
        bar: [go("One for me", () => join(round, r))],
        c: [note(WHO_WORDS[g.who].one)], worlds,
      };
      case "in": return {
        a: [say("You’re in."), note("Draw ", said(drawAt(r, now)), "."), world("crowd"), el("p", { class: "say foot" }, said(String(n)), n === 1 ? " wants one, " : " want one, ", said(String(r.count)), " to give.")],
        b: [mine(m.first ? GOLD : WHITE, false, say(m.first ? "You go first." : n > r.count ? "It’s a draw." : "Enough for all so far."), note(m.first ? "You missed out last time." : ["Miss it, and you go first ", said(nextTime(g.every)), "."]))],
        bar: [this.set ? status(this.set) : go("Tell me then", () => void this.remind(`One Each: the draw for ${g.what} is on.`, r.closesAt, id))], worlds,
      };
      case "draw": return {
        a: [say("Time’s up."), note(said(String(n)), " in line for ", thing, "."), world("crowd")], b: [say("Anyone in line can start the draw.")],
        bar: [go("Draw now", () => ask("Draw now?", [["In line", String(n)], ["To give", many(r.count, g.what)], ["Who picks", "A block of the network that doesn’t exist yet"]], "Draw", async () => sealCall(id, round)))], worlds,
      };
      case "drawing": {
        const key = `${id} ${round}`;
        if (this.sealed?.key !== key) { this.sealed = { key, at: now }; setTimeout(() => c.draw(), WAIT * 1000); }
        const ready = now - this.sealed.at >= WAIT - 1;
        return { a: [say("Drawing."), note(said(String(n)), " in line for ", thing, "."), world("crowd")], b: [say("Nobody can choose. Not even the giver.")], bar: [go(ready ? "See who got one" : "One moment", ready ? () => ask("Finish the draw?", [["It shows", "Who got one, for everyone"]], "Show it", async () => drawCall(id, round)) : null)], worlds };
      }
      case "got": {
        if (digital && r.codes !== NONE && this.code?.key !== r.codes) { const key = r.codes; this.code = { key, text: null }; void c.w.code(key).then((text) => { this.code = { key, text }; c.draw(); }); }
        const code = digital ? this.code?.text : null;
        const give = quiet("Pass it on", () => ask("Give yours up?", [["It goes to", "The next in line"], ["You can’t", "Take it back"]], "Pass it on", async () => passCall(id, round)), "pass");
        if (digital) return {
          a: [say("You got one."), note(said(g.what), ". Only this phone can open it."), world("holding")],
          b: code ? [say("Your code"), el("p", { class: "say", "data-content": true }, code)] : [say("The code comes here."), note("The giver sends them after the draw.")],
          bar: code ? [go("Copy the code", () => void copy(code).then((ok) => { this.set = ok ? "Copied." : code; c.draw(); })), status(this.set)] : [], c: code ? [] : [el("div", {}, give)], worlds,
        };
        return {
          a: [el("div", {}, say("You got one. You’re number"), el("p", { class: "big", "data-content": true }, String(m.rank))), null, world("holding"), el("p", { class: "say foot", "data-content": true }, g.place)],
          b: [say("Press this when you’re standing there."), note("It works once.")],
          bar: [go("I’m at the counter", () => ask("At the counter now?", [["You get", `One of the ${g.what}`], ["It works", "Once, so only press it there"]], "Hand it over", async () => collectCall(id, round), undefined, () => { this.handed = now; }))],
          c: [el("div", {}, give)], worlds,
        };
      }
      case "collected": return {
        a: [el("div", {}, say(this.handed !== null ? "Number, handed over just now" : "Number, handed over"), el("p", { class: "big", "data-content": true }, String(m.rank))), null, world("holding"), this.handed !== null ? el("p", { class: "say foot" }, said(String(Math.max(0, now - this.handed))), " seconds ago") : null],
        b: [say("Enjoy it.")], bar: next ? [go("One for next time", () => join(s.round, next))] : [go("Your giveaways", () => c.go({ at: "all" }))], worlds,
      };
      case "missed": return {
        a: [say("Not this time."), note(said(String(n)), " wanted one, ", said(String(r.count)), " to give."), world("line")],
        b: [mine(GOLD, false, say("You go first ", said(next ? onDay(next.closesAt, now) : nextTime(g.every)), "."), note("No need to be quick."))],
        bar: [this.set ? status(this.set) : joinNext], worlds,
      };
      case "leftover": return { a: [el("div", {}, el("p", { class: "big", "data-content": true }, String(left(r))), say("left. No draw needed.")), note(who, place), world("tray")], b: [say("First come, first served.")], bar: [go("One for me", () => join(round, r))], c: [note(WHO_WORDS[g.who].one)], worlds: { ...worlds, tray: tray(left(r), look) } };
      case "passed": return { a: [say("Passed on."), note("The next in line has it."), world("line")], bar: [next ? joinNext : go("Your giveaways", () => c.go({ at: "all" }))], worlds };
      case "off": return { a: [say("Called off."), note("The giver stopped this one.")], b: [say(m.first ? "You still go first next time." : "Nothing to do here.")], bar: [go("Your giveaways", () => c.go({ at: "all" }))], worlds };
      default: return { a: [say("All gone."), note(said(String(r.count)), " went to ", said(String(r.count)), " people."), world("line")], b: [say("Get in line for the next one.")], bar: [this.set ? status(this.set) : joinNext], worlds };
    }
  }
  private async remind(text: string, at: number, id: number): Promise<void> {
    this.set = (await this.c.remind(text, at, id)) ? "Set." : "The app said no to reminders. The chat tells you too.";
    this.c.draw();
  }
}

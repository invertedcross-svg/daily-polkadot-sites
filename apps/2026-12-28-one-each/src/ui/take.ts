// What someone sees who opened a link: one of them for me, the draw, and the counter.

import { collectCall, drawCall, passCall, sealCall, type Seen } from "../chain/gives.ts";
import { NONE, left, people, turnOf, type Mine, type Round, type Turn } from "../domain/give.ts";
import { crowdOf, drawAt, every, hour, lateAt, many, nextTime, onDay, spotOf } from "../domain/say.ts";
import { calm, el, said, type Kid } from "./el.ts";
import { WAIT } from "./give.ts";
import { CHANCE, DEAF, LATE, OWED, YOU, alone, cap, copy, crowd, go, note, promise, queue, quiet, say, share, status, tray, wait, world, type Ctx, type Shown } from "./parts.ts";

export class TakePage {
  private c: Ctx;
  private set = "";
  private sealed: { key: string; at: number } | null = null;
  /** When the result was first on screen. */
  private shownAt: number | null = null;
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
    if (!s) return { a: [say(trouble ? DEAF : "Looking")], bar: trouble ? [go("Try again", () => void c.w.look())] : [] };
    const { round, r, turn, m, next } = this.pick(s, now), g = s.g, id = s.id, look = { shape: g.shape, color: g.color };
    const spot = spotOf(g.place), n = people(r), pic = crowdOf(n, r.count), thing = said(many(r.count, g.what)), digital = g.place === "";
    const ask = (title: string, rows: [string, string][], yes: string, call: Parameters<typeof c.sheet.open>[0]["call"], first?: string, after?: () => void) => c.sheet.open({ title, rows, yes, call, ...(first ? { first } : {}), done: async () => { after?.(); await c.w.look(); c.draw(); } });
    const join = (to: number, when: Round) => ask(when.phase === "drawn" ? "Take one?" : "Get in line?", [["For", `One of the ${g.what}`], ...(when.phase === "drawn" ? [] : [["The draw", drawAt(when, now)] as [string, string]]), ["Where", cap(g.place) || "A code, sent here"], ["The giver sees", "A number, never a name"], ["For now", "A test, on the Paseo network"], ["Fee", "Covered by the app"]], "One for me", () => c.w.join(id, to, g), g.who === "account" ? undefined : "Say yes in the app: you’re a person");
    const mine = (...k: Kid[]) => el("div", { class: "side" }, el("div", {}, ...k), world("me"));
    const late = lateAt(g.place, r), over4 = late !== null && now >= late, passed = m.rank > g.count;
    const worlds = { crowd: crowd(pic.people, share(pic.people, r.size[0], n), null), tray: tray(r.count, look), holding: alone(YOU, look), me: alone(YOU, null), line: r.phase === "open" ? queue(n ? r.size[0] : 2, n ? r.size[1] : 12, look, r.count) : (turn === "missed" ? queue(Math.max(1, n - r.count - r.passed), 0, look, 0, 0, r.count) : queue(0, Math.min(n, r.count) || 1, look, 0, -1, r.count)) };
    const where = [g.from, g.place].filter(Boolean).join(", ").replace(/ until (\d+) /, " until\u00a0$1\u00a0"), from = where ? [said(cap(where)), ". "] : null;
    const joinNext = next ? go("One for me", () => join(s.round, next)) : go("Remind me", () => void this.remind(`One Each: look for more ${g.what}.`, now + 86400, id));

    const air = { look, count: pic.people - pic.miss };
    // The draw has just been made in front of this person: the things come down one by one, and theirs tells them.
    if ((turn === "got" || turn === "missed") && this.sealed?.key === `${id} ${round}`) {
      if (this.shownAt === null) { this.shownAt = Date.now(); setTimeout(() => { this.sealed = null; this.shownAt = null; c.draw(); }, calm() ? 0 : 2500); }
      return { a: [say("Here they go."), note(said(String(n)), " in line for ", thing, "."), world("crowd")], b: [say(r.size[0] > 0 ? "First, whoever missed out last time." : "Nobody could choose.")], bar: [wait("A few seconds more")], worlds: { crowd: crowd(pic.people, share(pic.people, r.size[0], n), null, { you: true, got: turn === "got", air: { ...air, land: true } }) } };
    }
    switch (turn) {
      case "join": case "soon": return {
        a: [el("div", {}, el("p", { class: "big", "data-content": true }, String(r.count)), say(said(g.what), ". One each.")), note(from, from ? el("br") : null, "Draw ", said(drawAt(r, now)), g.every ? [", ", said(every(g.every))] : null, "."), world("tray"), el("p", { class: "say foot" }, n === 0 ? "Nobody in line yet." : [said(String(n)), n === 1 ? " wants one so far." : " want one so far."])],
        b: [m.first ? mine(say("You go first this time."), note("You missed out last time.")) : el("div", { class: "over" }, world("line"), promise(nextTime(g.every)))],
        bar: [go("One for me", () => join(round, r))],
        c: [note(g.who === "account" ? "One per account." : "The Polkadot app checks that you’re one person.")], worlds,
      };
      case "in": worlds.crowd = crowd(pic.people, Math.max(0, share(pic.people, r.size[0], n) - (m.first ? 1 : 0)), null, { you: true }); return {
        a: [say("You’re in."), note("Draw ", said(drawAt(r, now)), "."), world("crowd"), el("p", { class: "say foot" }, said(String(n)), n === 1 ? " wants one, " : " want one, ", said(String(r.count)), " to give.")],
        b: [mine(m.first ? say("You go first.") : say("If you miss out, you go first ", said(nextTime(g.every)), "."), m.first ? note("You missed out last time.") : null)],
        bar: [this.set ? status(this.set) : go(["Remind me ", said(onDay(r.closesAt, now))], () => void this.remind(`One Each: the draw for ${g.what} is on.`, r.closesAt, id))], c: [note("Can’t come after all? Say so once you’ve got one.")], worlds,
      };
      case "draw": worlds.crowd = crowd(pic.people, Math.max(0, share(pic.people, r.size[0], n) - (m.first ? 1 : 0)), null, { you: m.state === "in", room: true }); return {
        a: [say("Time’s up."), note(said(String(n)), " in line for ", thing, "."), world("crowd")], b: [say("Anyone in line can start the draw.")],
        bar: [go("Draw now", () => ask("Draw now?", [["In line", String(n)], ["To give", many(r.count, g.what)], ["Who picks", CHANCE]], "Draw", async () => sealCall(id, round)))], worlds,
      };
      case "drawing": {
        const key = `${id} ${round}`;
        if (this.sealed?.key !== key) { this.sealed = { key, at: now }; setTimeout(() => c.draw(), WAIT * 1000); }
        // The sample's own clock can be past the wait when it opens.
        const ready = now - this.sealed.at >= WAIT - 1 || (c.w.sample && now - r.closesAt > 100);
        worlds.crowd = crowd(pic.people, share(pic.people, r.size[0], n), null, { you: m.state === "in", air });
        return { lively: true, a: [say("The draw is on."), note(said(String(n)), " in line for ", thing, "."), world("crowd")], b: [say("Nobody can choose. Not even the giver.")], bar: [ready ? go("See who got one", () => ask("Finish the draw?", [["It shows", "Who got one, for everyone"]], "Show it", async () => drawCall(id, round))) : wait("A few seconds more")], worlds };
      }
      case "got": {
        if (digital && r.codes !== NONE && this.code?.key !== r.codes) { const key = r.codes; this.code = { key, text: null }; void c.w.code(key).then((text) => { this.code = { key, text }; c.draw(); }); }
        const code = digital ? this.code?.text : null;
        const give = quiet("I can’t come", () => ask("Give yours up?", [["It goes to", "The next in line"], ["You can’t", "Take it back"]], "Pass it on", async () => passCall(id, round)), "pass");
        if (digital) return {
          a: [say("You got one."), note(said(cap([g.what, g.from && `from ${g.from}`].filter(Boolean).join(", "))), code ? [".", el("br"), "Only you can read it."] : "."), world("holding")],
          b: code ? [el("p", { class: "code", "data-content": true, "aria-label": "Your code" }, code)] : [say("The code comes here."), note("The giver sends them after the draw.")],
          bar: code ? [go("Copy the code", () => void copy(code).then((ok) => { this.set = ok ? "Copied." : code; c.draw(); })), status(this.set)] : [], c: code ? [] : [el("div", {}, give)], worlds,
        };
        return {
          a: [el("div", {}, say("You got one. Your number:"), el("p", { class: "big", "data-content": true }, String(m.rank))), null, world("holding"), el("p", { class: "say foot", "data-content": true }, cap(over4 ? spot.spot : g.place))],
          b: over4 ? [say(passed ? "One came free. Come now." : "You’re late."), note(cap(LATE), ".")] : [say("Press it when you’re at ", said(spot.spot), "."), spot.until === null ? note("It works once.") : note("After ", said(hour(spot.until)), ", ", LATE, ".")],
          bar: [go("I’m here", () => ask("Are you there now?", [["You get", `One of the ${g.what}`], ["It works", "Once, so only press it there"]], "I’m here", async () => collectCall(id, round), undefined, () => { this.handed = now; }))],
          c: [el("div", {}, give)], worlds,
        };
      }
      case "collected": return {
        a: [el("div", {}, say("Show them your number:"), el("p", { class: "big", "data-content": true }, String(m.rank))), null, world("holding"), this.handed !== null ? el("p", { class: "say foot" }, "Pressed ", said(String(Math.max(0, now - this.handed))), " seconds ago.") : null],
        b: [say(next ? "The next line is open." : "Enjoy it.")], bar: next ? [go("One for me", () => join(s.round, next))] : [go("Your giveaways", () => c.go({ at: "all" }))], worlds,
      };
      case "missed": return {
        a: [say("Not this time."), note(said(String(n)), " wanted one, ", said(String(r.count)), " to give.", late !== null && !over4 ? [" One may come free after ", said(hour(spot.until!)), "."] : null), world("line")],
        b: [say("You go first ", said(nextTime(g.every)), "."), note("Nobody could choose.")],
        bar: [this.set ? status(this.set) : joinNext], worlds,
      };
      case "leftover": return { a: [el("div", {}, el("p", { class: "big", "data-content": true }, String(left(r))), say(said(g.what), " left. One each.")), note(from), world("tray")], b: [say("First come, first served.")], bar: [go("One for me", () => join(round, r))], c: [note(g.who === "account" ? "One per account." : "The Polkadot app checks that you’re one person.")], worlds: { ...worlds, tray: tray(left(r), look) } };
      case "passed": return { a: [say("Passed on."), note("The next in line has it."), world("line")], bar: [next ? joinNext : go("Your giveaways", () => c.go({ at: "all" }))], worlds };
      case "off": return { a: [say("Called off."), null, world("line")], b: m.first ? [say(OWED)] : [], bar: [go("Your giveaways", () => c.go({ at: "all" }))], worlds };
      default: return { a: [say("All gone."), note(said(String(r.count)), " people got ", said(g.what), "."), world("line")], b: [say("Want to hear about the next one?")], bar: [this.set ? status(this.set) : joinNext], worlds };
    }
  }
  private async remind(text: string, at: number, id: number): Promise<void> {
    this.set = (await this.c.remind(text, at, id)) ? "Set." : "The app said no. The chat tells you too.";
    this.c.draw();
  }
}

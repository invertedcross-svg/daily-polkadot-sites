// One night, from either side of the piano. The line of songs is the screen: a guest moves one song
// up it with money, the player takes the next one off its top.

import type { Stop } from "../domain/night.ts";
import { due, inLine, lastStarted, placeWith, WINDOW } from "../domain/night.ts";
import { UNIT } from "../domain/cash.ts";
import { readBackers, startCall, type Tonight } from "../chain/requests.ts";
import { clockPm, money, names, ordinal, trouble } from "../domain/words.ts";
import { backAsk, closeAsk, settleAsk, takeOffAsk, wrongAsk } from "./asks.ts";
import { Board, link, type Key, type Panel, type Row } from "./board.ts";
import { fill, h, still, wide } from "./h.ts";
import type { Ask } from "./sheet.ts";
import type { FreeAsk, World } from "./world.ts";

export interface Ways {
  ask(a: Ask): void;
  songs(): void;
  how(): void;
  sign(): void;
  home(): void;
  setup(): void;
}
/** What a person was about to do, kept while they look at another screen. */
export interface Choice { song: number | null; dollars: number; name: { value: string } }

const STEPS = [0, ...Array.from({ length: 20 }, (_, i) => i + 1), 25, 30, 40, 50, 75, 100];
const ROWS = 4;

export class Night extends Board {
  private w: World;
  private ways: Ways;
  private choice: Choice;
  /** Putting more on a song that already holds money of theirs. */
  private more = false;
  private asked = new Map<string, "sent" | "failed">();
  private ask: FreeAsk | null = null;
  private pile: number | null = null;
  private backers = new Map<string, string[]>();
  private starting = "";
  private wrong = "";

  constructor(w: World, ways: Ways, choice: Choice) {
    super();
    this.w = w;
    this.ways = ways;
    this.choice = choice;
    this.line.addEventListener("pointerdown", (e) => this.drag(e));
  }

  /** The yellow place can be pulled up the line: every 14 px is a dollar. Plus and minus do the same. */
  private drag(e: PointerEvent): void {
    if (!this.el.classList.contains("choosing") || !(e.target as Element).closest(".going")) return;
    e.preventDefault();
    const from = STEPS.indexOf(this.choice.dollars), y = e.clientY, x = e.clientX, across = wide();
    const move = (m: PointerEvent) => {
      const by = Math.round((across ? x - m.clientX : y - m.clientY) / 14);
      const to = STEPS[Math.min(STEPS.length - 1, Math.max(1, from + by))]!;
      if (to !== this.choice.dollars) { this.choice.dollars = to; this.update(); }
    };
    const end = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  }

  tick(): void { if (!this.flying) this.update(); }

  update(): void {
    const { night } = this.w.state.get();
    if (!night || this.flying) return;
    const player = this.w.me() === night.player;
    this.el.dataset.role = player ? "player" : "guest";
    const over = this.w.now() >= night.closesAt;
    const title = this.w.playing();
    document.title = title ? `${title} · Any Requests` : "Any Requests";
    this.el.classList.toggle("playing", title !== null);
    this.el.classList.toggle("choosing", !player && !over && (this.more || this.mineOn(night, this.choice.song) === null));
    if (over) this.sign(player ? "You’ve finished at" : `${night.name} has finished at`, night.place);
    else if (title) this.sign(player ? "You are playing" : `${night.name} is playing`, title, player ? this.news(night) : "");
    else this.sign(player ? `Open until ${clockPm(night.closesAt)} at` : `${night.name} is at the piano`, night.place, player ? this.news(night) : "");
    const rows = player ? this.playerRows(night, over) : this.guestRows(night, over);
    this.drawRows(rows.map((r) => (r.mark === "dots" && !player && !over ? { ...r, tap: this.ways.songs } : r)));
    const panel = player ? this.playerPanel(night, over) : this.guestPanel(night, over);
    this.drawPanel(panel);
    fill(this.branch, over ? null : `Not played by ${clockPm(night.closesAt)}? ${player ? "It goes back." : "Money back."}`);
    // The way back is drawn while there is money that could take it.
    const waits = player ? inLine(night.stops).length > 0 : panel.keys.some((k) => k.key === "more") || (panel.sum !== undefined && this.choice.dollars > 0);
    this.branch.hidden = over || !waits;
    fill(this.nav, this.links(night, over, player, panel), this.w.sample ? this.sample(over, player) : null);
    this.draw();
  }

  // ---------------------------------------------------------------- the sample, and news

  /** What the player should know between two songs, on the sign. */
  private news(n: Tonight): string {
    const last = lastStarted(n.stops), pays = last ? last.startedAt + WINDOW : 0;
    if (last?.state === "started" && this.w.now() < pays) return last.against > 0n ? `Some say it wasn’t: ${money(last.against)} of ${money(last.total)}` : `${money(last.total)} is yours at ${clockPm(pays)}`;
    return n.undone > 0 ? `${n.undone} ${n.undone === 1 ? "song" : "songs"} undone` : "";
  }
  /** The last cell under the page: the sample says it is one, or goes on with its story. */
  private sample(over: boolean, player: boolean): HTMLElement {
    const { held, night } = this.w.state.get();
    if (over || player || held.length === 0 || !night) return h("span", { class: "sample" }, "Sample, no real money");
    const waits = held.some((x) => night.stops[x.pile]?.state === "waiting");
    return link("skip", waits ? "Skip to your song" : `Skip to ${clockPm(night.closesAt)}`, () => { this.more = false; void this.w.skip(); });
  }

  /** Always in one order: the songs, the night, the rules, then the sample's own. */
  private links(n: Tonight, over: boolean, player: boolean, panel: Panel): HTMLElement[] {
    const swap = this.w.sample ? [link("swap", `See it as ${player ? "Grace" : n.name}`, () => { this.pile = null; this.ask = null; this.more = false; void this.w.swap(); })] : [];
    const how = link("how", "How it works", this.ways.how);
    if (player) {
      if (over) return [how, ...swap];
      const d = due(n.stops, this.w.now(), n.closesAt);
      return [
        ...(panel.keys.some((k) => k.tap === this.ways.sign) ? [how] : [link("sign", "Show the sign", this.ways.sign)]),
        link("close", "Close the night", () => { const now = this.w.state.get().night ?? n; this.ways.ask(closeAsk(now, inLine(now.stops), () => void this.w.moved())); }),
        ...(d.earned > 0n ? [link("collect", `Collect ${money(d.earned)}`, () => this.settle())] : []), ...swap,
      ];
    }
    const there = (tap: () => void) => panel.keys.some((k) => k.tap === tap);
    return [...(over ? there(this.ways.home) ? [] : [link("home", "Who’s on now", this.ways.home)] : there(this.ways.songs) ? [] : [link("songs", "Another song", this.ways.songs)]), how, ...swap];
  }

  // ---------------------------------------------------------------- a guest

  private mineOn(n: Tonight, song: number | null): { stop: Stop; amount: bigint; against: boolean; returned: boolean } | null {
    const all = this.w.state.get().held.flatMap((x) => { const stop = n.stops[x.pile]; return stop && stop.song === song ? [{ stop, ...x }] : []; });
    return all.at(-1) ?? null;
  }

  private guestRows(n: Tonight, over: boolean): Row[] {
    const { held } = this.w.state.get();
    if (over) return this.closedRows(n);
    const line = inLine(n.stops);
    const own = new Set(held.map((x) => x.pile));
    const { song } = this.choice;
    const mine = this.mineOn(n, song);
    const settled = mine !== null && mine.stop.state === "waiting" && !this.more;
    const starting = mine !== null && mine.stop.state !== "waiting" && !this.more;
    const more = this.w.state.get().out ? 0n : BigInt(this.choice.dollars) * UNIT;
    const at = song === null || settled || starting ? null : placeWith(line, song, more);
    const others = line.filter((x) => x.song !== song || settled || more === 0n);
    const rows = others.map((x): Row => ({ key: `s${x.song}`, title: n.songs[x.song] ?? "", right: money(x.total), mine: own.has(x.pile), going: settled && x.song === song, mark: settled && x.song === song ? "place" : own.has(x.pile) ? "yours" : "song", tap: () => this.pick(x.song) }));
    let focus = settled ? rows.findIndex((r) => r.going) : 0;
    if (at && more > 0n) { focus = Math.min(at.place, rows.length); rows.splice(focus, 0, { key: `s${song}`, title: n.songs[song!] ?? "", right: money(at.total), going: true, mark: "place", note: `+${money(more)}` }); }
    const shown = trim(rows, focus);
    // On a wide screen the song you hold stands in the line where it is now, too.
    const here = line.findIndex((x) => x.song === song);
    if (at && (here < 0 || at.place < here)) shown.push({ key: "now", title: n.songs[song!] ?? "", right: money(at.total - more), mark: "yours" });
    return shown;
  }

  private guestPanel(n: Tonight, over: boolean): Panel {
    const { out } = this.w.state.get(), { song } = this.choice, dollars = out ? 0 : this.choice.dollars;
    const title = song === null ? "" : n.songs[song] ?? "";
    const mine = this.mineOn(n, song) ?? (over ? this.anyMine(n) : null);
    const name = mine ? n.songs[mine.stop.song] ?? "" : title;
    const again = () => { this.more = true; this.choice.dollars = 1; this.update(); };
    if (over) {
      if (!mine) return { title: "That’s the night", sub: this.sum(n), big: "", keys: [{ key: "act", text: "Who’s on now", tone: "go", tap: this.ways.home }] };
      const m = money(mine.amount);
      if (mine.stop.state === "waiting" || mine.stop.state === "returned") {
        if (mine.returned) return { title: name, own: true, sub: "Back in your account", big: m, back: true, tall: true, taken: true, off: true, keys: [{ key: "act", text: "Who’s on now", tone: "go", tap: this.ways.home }] };
        return { title: name, own: true, sub: mine.stop.state === "waiting" ? `Not played by ${clockPm(n.closesAt)}` : "It wasn’t that song", big: m, back: true, tall: true, off: true, keys: [{ key: "act", text: `Take ${m} back`, tone: "go", tap: () => this.ways.ask(takeOffAsk(n, mine.stop.pile, mine.stop.song, mine.amount, true, () => void this.w.moved())) }] };
      }
      return { title: name, own: true, sub: `Played, and paid to ${n.name}`, big: m, tall: true, off: true, keys: [{ key: "act", text: "Who’s on now", tone: "go", tap: this.ways.home }] };
    }
    if (mine && !this.more) {
      const m = money(mine.amount), { stop } = mine;
      if (stop.state === "waiting") {
        const place = inLine(n.stops).findIndex((x) => x.pile === stop.pile);
        return { title: name, own: true, tall: true, sub: `Your ${m}${this.others(n, stop)}`, big: ordinal(place), keys: [
          { key: "off", text: "Take it off", tone: "plain", tap: () => this.ways.ask(takeOffAsk(n, stop.pile, stop.song, mine.amount, false, () => void this.w.moved())) },
          { key: "more", text: "Add more", tone: "go", tap: again }] };
      }
      const open = stop.state === "started" && this.w.now() < stop.startedAt + WINDOW;
      if (stop.state === "returned") return { title: name, own: true, sub: mine.returned ? "Enough guests agreed. It’s in your account" : "Enough guests agreed", big: m, back: true, tall: true, taken: mine.returned, off: true, keys: [mine.returned ? { key: "act", text: this.w.state.get().out ? "Ask for one free" : "Another song", tone: "go", tap: this.ways.songs } : { key: "act", text: `Take ${m} back`, tone: "go", tap: () => this.ways.ask(takeOffAsk(n, stop.pile, stop.song, mine.amount, true, () => void this.w.moved())) }] };
      return { title: name, own: true, sub: open && mine.against ? `${n.name} gets your ${m} at ${clockPm(stop.startedAt + WINDOW)}, unless others say so too` : open ? `${n.name} gets your ${m} at ${clockPm(stop.startedAt + WINDOW)}` : `Played, and paid to ${n.name}`, big: open ? "Now" : m, tall: !open, spread: open, off: true, keys: open ? [{ key: "wrong", text: mine.against ? "You said it wasn’t" : "That wasn’t it", tone: "plain", off: mine.against, tap: () => this.ways.ask(wrongAsk(n, stop.pile, stop.song, mine.amount, stop.total, () => void this.w.moved())) }] : [{ key: "act", text: "Another song", tone: "go", tap: this.ways.songs }] };
    }
    if (song === null) return { title: "Your song?", sub: "Put a dollar on it", big: "$1", keys: [{ key: "act", text: "Pick a song", tone: "go", tap: this.ways.songs }] };
    const amount = BigInt(dollars) * UNIT;
    const free = this.asked.get(title);
    const line = inLine(n.stops), here = line.findIndex((x) => x.song === song), now = here < 0 ? line.length + 1 : here;
    const { place, total } = placeWith(line, song, amount), far = total - amount;
    const step = (by: 1 | -1): Key => {
      const to = STEPS[STEPS.indexOf(dollars) + by];
      return { key: by > 0 ? "up" : "down", text: by > 0 ? "+" : "\u2212", tone: "step", off: to === undefined || out, label: by > 0 ? "More money" : "Less money", tap: () => { if (to !== undefined) { this.choice.dollars = to; this.update(); } } };
    };
    const go: Key = dollars > 0
      ? { key: "go", text: place < now ? `Make it ${ordinal(place)}` : `Put ${money(amount)} on it`, tone: "go", tap: () => this.ways.ask(backAsk(n, song, amount, this.choice.name, () => this.landed())) }
      : { key: "go", text: free === "sent" ? `${n.name} can see it` : free === "failed" ? "No answer. Try again" : "Ask for free", tone: "go", off: free === "sent", tap: () => void this.askFree(title) };
    return { title, own: true, sub: "", sum: here >= 0 && place === here && amount > 0n ? `Stays ${ordinal(place)}` : far > 0n ? `${money(far)} so far` : "Nobody yet", big: money(amount), keys: [step(-1), go, step(1)] };
  }
  /** The song a guest cares about once the night is over: one that owes them money first. */
  private anyMine(n: Tonight) {
    const all = this.w.state.get().held.flatMap((x) => { const stop = n.stops[x.pile]; return stop ? [{ stop, ...x }] : []; });
    return all.find((x) => !x.returned && (x.stop.state === "waiting" || x.stop.state === "returned")) ?? all.at(-1) ?? null;
  }

  private pick(song: number): void {
    this.choice.song = song;
    this.more = false;
    if (this.choice.dollars === 0) this.choice.dollars = 1;
    this.update();
  }
  private async askFree(title: string): Promise<void> {
    const ok = await this.w.say({ kind: "ask", title, name: this.choice.name.value });
    this.asked.set(title, ok ? "sent" : "failed");
    this.update();
  }

  // ---------------------------------------------------------------- the player

  private playerRows(n: Tonight, over: boolean): Row[] {
    if (over) return this.closedRows(n);
    const chosen = this.nextUp(n);
    const { asks } = this.w.state.get();
    const rows: Row[] = [
      ...inLine(n.stops).map((x): Row => ({ key: `s${x.song}`, title: n.songs[x.song] ?? "", right: money(x.total), going: x === chosen, mark: x === chosen ? "place" : "song", tap: () => { this.ask = null; this.wrong = ""; this.pile = x.pile; this.update(); } })),
      ...asks.map((a): Row => ({ key: `a${a.who}`, title: a.title, right: "$0", going: a === chosen, mark: a === chosen ? "place" : "song", tap: () => { this.ask = a; this.wrong = ""; this.update(); } })),
    ];
    return rows.length > ROWS + 2 ? [...rows.slice(0, ROWS + 1), { key: "more", title: `${rows.length - ROWS - 1} more`, right: "", mark: "dots" }] : rows;
  }
  private nextUp(n: Tonight): Stop | FreeAsk | null {
    const { asks } = this.w.state.get();
    if (this.ask && asks.includes(this.ask)) return this.ask;
    const line = inLine(n.stops);
    return line.find((x) => x.pile === this.pile) ?? line[0] ?? asks[0] ?? null;
  }
  private playerPanel(n: Tonight, over: boolean): Panel {
    if (over) {
      const d = due(n.stops, this.w.now(), n.closesAt);
      const back = this.unplayed(n, d.unplayed);
      const wait = n.stops.filter((x) => x.state === "started" && !d.played.includes(x.pile));
      const total = n.stops.filter((x) => x.state === "started" || x.state === "paid").reduce((x, y) => x + y.total, 0n);
      const sub = [this.sum(n), ...(wait.length ? [`The last one pays at ${clockPm(Math.max(...wait.map((x) => x.startedAt)) + WINDOW)}.`] : [])].join(" ");
      const act: Key = d.earned > 0n || back > 0n
        ? { key: "act", text: d.earned > 0n ? `Collect ${money(d.earned)}` : `Send ${money(back)} back`, tone: "go", tap: () => this.settle() }
        : { key: "act", text: "Play another night", tone: "go", off: false, tap: this.ways.setup };
      return { title: "That’s the night", sub: back > 0n ? `${sub} ${money(back)} goes back to guests.` : d.earned > 0n || wait.length ? sub : `${sub} The money is with you.`, big: money(total), spread: true, taken: act.text === "Play another night", keys: [act] };
    }
    const up = this.nextUp(n);
    if (!up) return { title: "Nobody has asked yet", sub: "Guests scan your sign to ask", big: "$0", keys: [{ key: "act", text: "Show the sign", tone: "go", tap: this.ways.sign }] };
    if ("who" in up) return { title: up.title, own: true, sub: up.name ? `${up.name} asks` : "Someone asks", big: "$0", keys: [{ key: "act", text: "Start it", tone: "go", tap: () => { void this.w.say({ kind: "now", title: up.title }).then(() => { this.w.drop(up); this.ask = null; this.update(); }); } }] };
    const title = n.songs[up.song] ?? "";
    const from = this.from(n, up);
    return { title, own: true, sub: this.wrong || (from ? `From ${names(from)}` : "\u00a0"), big: money(up.total), keys: [{ key: "act", text: this.starting === title ? "Starting" : "Start it", tone: "go", off: this.starting !== "", tap: () => void this.begin(n, up, title) }] };
  }
  /** Who put money on it, their names as typed, without this account. Undefined until it is read. */
  private from(n: Tonight, x: Stop): string[] | undefined {
    const key = `${x.pile}/${x.total}`, known = this.backers.get(key);
    if (!known) void this.w.contract().then((c) => readBackers(c, n.id, x.pile)).then((l) => { this.backers.set(key, l.filter((g) => g.who !== this.w.me()?.toLowerCase()).map((g) => g.name)); this.update(); }, () => undefined);
    return known;
  }
  private others(n: Tonight, x: Stop): string {
    const from = this.from(n, x);
    return from?.length ? `, with ${names(from)}` : "";
  }
  /** One tap, between two songs: her tap is the yes, and no money of hers moves. */
  private async begin(n: Tonight, up: Stop, title: string): Promise<void> {
    this.starting = title;
    this.wrong = "";
    this.update();
    const { tx } = this.w;
    try { await this.w.signIn(); } catch { /* the check says why */ }
    await tx.check(startCall(n.id, up.pile));
    await tx.confirm();
    const t = tx.state.get();
    if (t.phase === "failed") this.wrong = trouble(t.failure, t.sent);
    else { this.pile = null; void this.w.say({ kind: "now", title }); }
    tx.reset();
    await this.w.moved();
    this.starting = "";
    this.update();
  }
  private settle(): void {
    const n = this.w.state.get().night;
    if (!n) return;
    const d = due(n.stops, this.w.now(), n.closesAt);
    this.ways.ask(settleAsk(n, d, this.unplayed(n, d.unplayed), () => void this.w.moved()));
  }

  // ---------------------------------------------------------------- after closing

  private unplayed = (n: Tonight, piles: readonly number[]) => piles.reduce((x, p) => x + (n.stops[p]?.total ?? 0n), 0n);
  private sum(n: Tonight): string {
    const played = n.stops.filter((x) => x.state === "started" || x.state === "paid");
    if (played.length === 0) return "No songs with money on them.";
    return `${played.length} ${played.length === 1 ? "song" : "songs"} played.`;
  }
  private closedRows(n: Tonight): Row[] {
    const own = new Set(this.w.state.get().held.map((x) => x.pile));
    const all = n.stops.filter((x) => x.total > 0n).sort((a, b) => (a.startedAt || 1e12) - (b.startedAt || 1e12));
    const rows = all.map((x): Row => {
      const back = x.state === "waiting" || x.state === "returned";
      return { key: `s${x.pile}`, title: n.songs[x.song] ?? "", note: x.state === "waiting" ? "not played" : back ? "undone" : undefined, right: money(x.total), gone: back, mark: own.has(x.pile) ? "yours" : back ? "back" : "played" };
    });
    return rows.length > ROWS + 1 ? [...rows.slice(0, 2), { key: "more", title: `${rows.length - 4} more`, right: "", mark: "dots" }, ...rows.slice(-2)] : rows;
  }

  // ---------------------------------------------------------------- the moment: your money goes up the line

  private landed(): void {
    const figure = this.panel.querySelector<HTMLElement>(".big"), goal = this.line.querySelector<HTMLElement>(".going .with");
    const finish = () => { this.flying = false; this.more = false; this.choice.dollars = 1; void this.w.moved().then(() => this.update()); };
    if (!figure || !goal || still()) { finish(); return; }
    this.flying = true;
    const words = document.createRange(); // the words, not the empty space after them
    words.selectNodeContents(goal);
    const a = figure.getBoundingClientRect(), b = words.getBoundingClientRect();
    const dx = b.right - a.right, dy = b.top + b.height / 2 - (a.top + a.height / 2), lean = wide() ? 0 : -Math.min(60, Math.abs(dy) / 3);
    const small = b.height / a.height;
    figure.style.transformOrigin = "100% 50%";
    const fly = figure.animate([
      { transform: "none", opacity: 1, offset: 0 },
      { transform: `translate(${dx / 2 + lean}px, ${dy * 0.55}px) scale(.6)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(${small})`, opacity: 1, offset: 0.92 },
      { transform: `translate(${dx}px, ${dy}px) scale(${small})`, opacity: 0, offset: 1 },
    ], { duration: 900, easing: "cubic-bezier(.45,0,.2,1)", fill: "forwards" });
    this.el.classList.add("landing");
    fly.finished.then(() => { this.el.classList.remove("landing"); finish(); }, finish);
  }
}

/** The top of the line, the rows around `focus`, and a word for the ones between. */
export function trim(rows: Row[], focus: number): Row[] {
  if (rows.length <= ROWS) return rows;
  if (focus <= ROWS - 2) return rows.slice(0, ROWS);
  const from = Math.min(focus, rows.length - 2), skipped = from - 1;
  return [rows[0]!, { key: "more", title: `${skipped} more`, right: "", mark: "dots" }, ...rows.slice(from, from + 2)];
}

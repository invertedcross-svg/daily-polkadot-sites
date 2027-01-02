// One quiz night. The same page is three things, by who opens it:
//   the host        the console: join code, open a round, pens down, mark by piles, finish and pay
//   a team          its answer sheet while a round is open, then its ticks, its place and its winnings
//   anyone else     the join form before the first pens down, and the table after it
// Phases come from the contract (domain/quiz.ts phaseOf). Changes between phases cross-fade with
// the View Transitions API where the browser has it; marking and typing update in place.

import { h, replace, toast, announce, reduceMotion } from "../ui/dom.ts";
import { photo, credits } from "../ui/photo.ts";
import { openSheet } from "../ui/sheet.ts";
import { pileBoard, markPile, tickSvg } from "../ui/pile.ts";
import { answerSheet, handInMoment } from "../ui/paper.ts";
import { standingsTable } from "../ui/table.ts";
import { glide, reveal } from "../ui/motion.ts";
import type { Ctx } from "../app.ts";
import type { Demo } from "../demo.ts";
import type { Backend, Call, Signal } from "../chain/types.ts";
import { ChainError, NOT_SIGNED_IN } from "../chain/types.ts";
import { phaseOf, nextToMark, type Quiz, type Phase } from "../domain/quiz.ts";
import { groupRound, masksFromMarks, type AnswerGroup } from "../domain/answers.ts";
import { formatCash, exactCash } from "../domain/money.ts";
import { payouts, placeWords, popcount, standings } from "../domain/score.ts";
import { sealSheet, openAsHost, openAsTeam, commitment, commitSalt, toHex, fromHex, fitsSheet } from "../domain/seal.ts";

type Role = "host" | "team" | "visitor";

interface Opts { id: number; demo?: Demo }

interface Marking {
  round: number;
  sheets: (string[] | null)[]; // by team; null for paper teams and teams that handed in nothing
  groups: AnswerGroup[][];
  right: boolean[][];
  paper: Map<number, Set<number>>; // paper team -> questions ticked
  q: number; // the question on screen, 0-based
  seen: Set<number>; // questions whose piles have played their entrance
  error: string | null;
}

const POLL_MS = 5000;
const isHex = (x: string) => /^0x[0-9a-f]*$/i.test(x);

export class NightScreen {
  private chain!: Backend;
  private q: Quiz | null = null;
  private role: Role = "visitor";
  private me: string | null = null;
  private seed: Uint8Array | null = null;
  private timer = 0;
  private unlisten: (() => void) | null = null;
  private dead = false;
  private phaseKey = "";
  private marking: Marking | null = null;
  private draft: string[] = [];
  private draftRound = 0;
  private writing = new Map<string, { filled: number; at: number }>();
  private away: { team: string; seconds: number; round: number }[] = [];
  private hiddenAt = 0;
  private lastSignal = 0;
  private photoEl: HTMLElement | null = null;
  private busy = false;

  constructor(private main: HTMLElement, private ctx: Ctx, private o: Opts) {}

  // ---------------------------------------------------------------- lifecycle

  async start() {
    replace(this.main, this.skeleton());
    try {
      this.chain = this.o.demo ? this.o.demo.chain : this.ctx.inHost ? await this.ctx.paseo() : await this.ctx.reader();
    } catch {
      this.fail("Paseo can't be reached right now", "The quiz lives on Paseo, and this page couldn't connect to it. Check your connection, then reload.");
      return;
    }
    this.me = this.chain.me();
    await this.refresh(true);
    if (this.dead) return;
    this.timer = window.setInterval(() => void this.refresh(false), this.o.demo ? 1500 : POLL_MS);
    this.unlisten = this.chain.listen(this.o.id, (s) => this.onSignal(s));
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("pensdown:account", this.onAccount);
    if (this.o.demo?.stage === "live") void import("../demo.ts").then((m) => m.playLive(this.o.demo!, () => this.dead));
  }

  destroy() {
    this.dead = true;
    clearInterval(this.timer);
    this.unlisten?.();
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("pensdown:account", this.onAccount);
  }

  private onAccount = () => { this.me = this.chain.me(); void this.refresh(true); };

  private async refresh(force: boolean) {
    if (this.busy && !force) return;
    let q: Quiz;
    try {
      q = await this.chain.quiz(this.o.id);
    } catch (e) {
      if (this.q) return; // keep showing the last good state; the next poll tries again
      const code = e instanceof ChainError ? e.code : "";
      if (code === "NoQuiz") this.fail("There's no quiz night with this number", "The link may be from another week or mistyped. Ask your host for tonight's link.", true);
      else this.fail("This quiz didn't load", "Paseo didn't answer in time. Check your connection, then reload.");
      return;
    }
    if (this.dead) return;
    this.me = this.chain.me();
    const before = this.q;
    this.q = q;
    this.role = this.me && q.host === this.me.toLowerCase() ? "host" : this.me && q.teams.some((t) => !t.paper && t.who === this.me!.toLowerCase()) ? "team" : "visitor";
    const key = this.stateKey(q);
    if (!force && before && key === this.phaseKey) { this.updateLive(); return; }
    const phaseChanged = !before || phaseOf(before).kind !== phaseOf(q).kind || before.currentRound !== q.currentRound;
    this.phaseKey = key;
    await this.render(phaseChanged && !!before);
  }

  private stateKey(q: Quiz) {
    return JSON.stringify([q.state, q.currentRound, q.roundOpen, q.markedRounds, q.teams.length, q.teams.map((t) => t.score), q.handedIn[q.currentRound - 1] ?? [], this.role]);
  }

  // ---------------------------------------------------------------- rendering

  private async render(transition: boolean) {
    const q = this.q!;
    const draw = async () => {
      const body = await this.body(q);
      if (this.dead) return;
      replace(this.main, this.head(q), this.o.demo ? this.demoBar() : null, body, this.foot());
      reveal(this.main);
      glide(this.main.querySelector<HTMLElement>("[data-glide-key]"));
    };
    const doc = document as Document & { startViewTransition?: (f: () => Promise<void>) => unknown };
    if (transition && doc.startViewTransition && !reduceMotion()) doc.startViewTransition(draw);
    else await draw();
  }

  private head(q: Quiz): HTMLElement {
    const ph = phaseOf(q);
    const players = q.teams.reduce((a, t) => a + t.players, 0);
    const where = ph.kind === "joining" ? "Teams are joining" : ph.kind === "finished" ? "Finished" : ph.kind === "cancelled" ? "Cancelled" : `Round ${Math.max(q.currentRound, 1)} of ${q.rounds}`;
    this.photoEl ??= photo(ph.kind === "finished" ? "table-toast" : "table-round", { decorative: true, eager: true, sizes: "100vw", className: "night-photo" });
    return h("header.night-head.night-scope",
      this.photoEl,
      h("div.night-head-copy",
        h("h1.night-name", q.name || `Quiz ${q.id}`),
        h("p.night-meta",
          h("span", where), h("span", `${q.teams.length} ${q.teams.length === 1 ? "team" : "teams"}, ${players} ${players === 1 ? "player" : "players"}`),
          h("span", `${formatCash(q.pot)} in the pot`),
        ),
      ),
    );
  }

  private foot(): HTMLElement {
    return h("footer.foot", h("p", credits(["table-round", "table-toast"])), h("p", "Pens Down runs on Paseo, Polkadot's test network: the pot is test money."));
  }

  private demoBar(): HTMLElement {
    const d = this.o.demo!;
    return h("nav.demo-bar", { "aria-label": "Sample night" },
      h("div.demo-steps", { "data-glide-key": "demo" },
        (["start", "join", "sheet", "live", "marking", "marked", "final"] as const).map((st) =>
          h("a.demo-step", { href: `#demo=${st}`, "aria-current": st === d.stage ? "step" : undefined }, demoWords[st])),
      ),
      h("p.demo-who", `Sample night on ${d.person === "dev" ? "Dev's" : `${d.person[0].toUpperCase()}${d.person.slice(1)}'s`} phone. Nothing is saved.`),
    );
  }

  private async body(q: Quiz): Promise<HTMLElement> {
    const ph = phaseOf(q);
    if (ph.kind === "cancelled") return this.cancelled(q);
    if (this.role === "host") return this.hostBody(q, ph);
    if (this.role === "team") return this.teamBody(q, ph);
    return this.visitorBody(q, ph);
  }

  // ---------------------------------------------------------------- the host

  private async hostBody(q: Quiz, ph: Phase): Promise<HTMLElement> {
    const markable = nextToMark(q);
    switch (ph.kind) {
      case "joining": return this.hostJoining(q);
      case "writing": return this.hostWriting(q, markable);
      case "marking": return this.hostMarking(q, ph.round);
      case "between": return this.hostBetween(q);
      case "ready-to-finish": return this.hostFinish(q);
      case "finished": return this.finished(q);
      default: return h("section.panel");
    }
  }

  private hostJoining(q: Quiz): HTMLElement {
    const link = `${this.ctx.appUrl}#quiz=${q.id}`;
    return h("section.console",
      h("div.code-block",
        h("p.code-num", { "aria-label": `Quiz number ${q.id}` }, String(q.id)),
        h("div.code-copy",
          h("h2", "Put this number on the pub's screen"),
          h("p", "Teams open Pens Down in the Polkadot app and type the number, or open your link. Each captain pays the entry for their table in one approval."),
          h("button.btn.ghost.small", { type: "button", onclick: () => void copy(link) }, "Copy the link"),
        ),
      ),
      h("div.section-head", h("h2", q.teams.length ? `${q.teams.length} ${q.teams.length === 1 ? "team" : "teams"} in` : "No teams yet"), h("button.text-btn", { type: "button", onclick: () => void this.addPaperTeam() }, "Add a team playing on paper")),
      q.teams.length ? this.teamList(q) : h("p.empty", "Teams appear here as they join. A team without the Polkadot app can play on paper: take their cash, add them here, and their entry goes in the pot from your account."),
      this.dock(h("button.btn.primary.wide", { type: "button", disabled: q.teams.length === 0, onclick: () => void this.act({ fn: "openRound", quiz: q.id }, "Open round 1", `Every team's phone shows a blank sheet of ${q.questions} lines. Joining closes at this round's pens down.`) }, "Open round 1")),
      // Kept away from the thumb: cancelling sits under the list, not beside the main button.
      h("p.cancel-line", h("button.text-btn.quiet", { type: "button", onclick: () => void this.act({ fn: "cancel", quiz: q.id }, "Cancel tonight's quiz", "Every team can take its entry back from the page. Nothing else happens.", "danger") }, "Cancel the night")),
    );
  }

  private teamList(q: Quiz, status?: (i: number) => HTMLElement | null, first?: (i: number) => boolean): HTMLElement {
    // Teams the host is waiting on come first, so they're never under the button at the bottom.
    const order = first ? [...q.teams.filter((t) => first(t.index)), ...q.teams.filter((t) => !first(t.index))] : q.teams;
    return h("ul.teams",
      order.map((t) => h("li.team-row", { class: t.paper ? "paper-team" : undefined },
        h("span.team-name", t.name),
        h("span.team-sub", `${t.players} ${t.players === 1 ? "player" : "players"}${t.paper ? " · on paper" : ""}`),
        status ? status(t.index) : h("span.team-paid", formatCash(q.entryPerHead * BigInt(t.players))),
      )),
    );
  }

  private hostWriting(q: Quiz, markable: number | null): HTMLElement {
    const round = q.currentRound;
    const got = q.handedIn[round - 1] ?? [];
    const appTeams = q.teams.filter((t) => !t.paper);
    const inCount = appTeams.filter((t) => got[t.index]).length;
    const paperCount = q.teams.length - appTeams.length;
    const out = appTeams.filter((t) => !got[t.index]).map((t) => t.name);
    const awayNow = this.away.filter((a) => a.round === round);
    return h("section.console",
      h("div.count-block", { "data-live": "count" },
        h("p.count-num", h("span.big", String(inCount)), h("span.of", `of ${appTeams.length}`)),
        h("div.count-copy",
          h("h2", `${inCount === appTeams.length ? "Every sheet is in" : `${appTeams.length - inCount} still writing`}`),
          h("p", out.length ? `Still out: ${out.join(", ")}.` : "You can say pens down whenever you're ready.", paperCount ? ` ${paperCount} on paper.` : ""),
        ),
      ),
      awayNow.length ? h("ul.away", { "aria-label": "Phones that left the sheet" }, awayNow.map((a) => h("li", `${this.teamName(q, a.team)}'s phone left the sheet for ${a.seconds} s.`))) : null,
      this.teamList(q, (i) => {
        const t = q.teams[i];
        if (t.paper) return h("span.state.on-paper", "On paper");
        if (got[i]) return h("span.state.in", tickSvg("mini-tick"), "Handed in");
        const w = this.writing.get(t.who);
        return h("span.state.writing", w ? `Writing, ${w.filled} of ${q.questions}` : "Writing");
      }, (i) => !q.teams[i].paper && !got[i]),
      markable ? h("p.aside", `Round ${markable} is waiting to be marked. `, h("button.text-btn", { type: "button", onclick: () => void this.openMarking(markable) }, `Mark round ${markable}`)) : null,
      this.dock(h("button.btn.primary.wide.pens", { type: "button", onclick: () => void this.act({ fn: "pensDown", quiz: q.id }, `Pens down on round ${round}`, `Every sheet locks now, on Paseo. ${out.length ? `${out.join(", ")} ${out.length === 1 ? "hasn't" : "haven't"} handed in, so ${out.length === 1 ? "that team scores" : "they score"} 0 this round.` : "All sheets are in."} Nobody can change a word after this, you included.`) }, "Pens down")),
    );
  }

  private hostBetween(q: Quiz): HTMLElement {
    const next = q.currentRound + 1;
    return h("section.console",
      h("div.section-head", h("h2", `The table after round ${q.markedRounds}`)),
      standingsTable(q, { showRound: true }),
      this.dock(h("button.btn.primary.wide", { type: "button", onclick: () => void this.act({ fn: "openRound", quiz: q.id }, `Open round ${next}`, `Every team's phone shows a blank sheet of ${q.questions} lines.`) }, `Open round ${next}`)),
    );
  }

  private hostFinish(q: Quiz): HTMLElement {
    const pay = payouts(q.pot, q.splitBps, q.teams.map((t) => t.score));
    const winners = q.teams.filter((t) => pay[t.index] > 0n);
    return h("section.console",
      h("div.section-head", h("h2", "Every round is marked")),
      h("p.lede", `Finish to pay the ${formatCash(q.pot)} pot by the split you set: ${splitWords(q.splitBps)}. ${winners.map((t) => `${t.name} ${formatCash(pay[t.index])}`).join(", ")}.`),
      standingsTable(q, { showRound: true, won: pay, money: formatCash }),
      this.dock(h("button.btn.primary.wide", { type: "button", onclick: () => void this.act({ fn: "finish", quiz: q.id }, "Finish and pay the pot", `${winners.map((t) => `${t.name}: ${formatCash(pay[t.index])}`).join(". ")}. Each winning team collects from its own phone. A paper team's share comes to you to hand over.`) }, "Finish and pay")),
    );
  }

  // ---------------------------------------------------------------- marking by piles

  private async hostMarking(q: Quiz, round: number): Promise<HTMLElement> {
    if (!this.marking || this.marking.round !== round) await this.loadMarking(q, round);
    const m = this.marking!;
    if (m.error) return h("section.console", h("div.notice.error", h("h2", "These sheets can't be opened on this phone"), h("p", m.error)));
    const qi = m.q;
    const board = h("div.board", { "data-live": "board" });
    this.drawBoard(board, q);
    const tabs = h("div.qtabs", { role: "tablist", "aria-label": "Questions", "data-glide-key": `q${round}` },
      Array.from({ length: q.questions }, (_, i) => {
        const done = m.right[i]?.some(Boolean) || [...m.paper.values()].some((s) => s.has(i));
        return h("button.qtab", { type: "button", role: "tab", "aria-selected": i === qi ? "true" : "false", "aria-label": `Question ${i + 1}${done ? ", marked" : ""}`, class: done ? "done" : undefined, onclick: () => { m.q = i; void this.render(false); } }, String(i + 1));
      }),
    );
    const masks = masksFromMarks(m.groups, m.right, q.teams.length, m.paper);
    const total = masks.reduce((a, x) => a + popcount(x), 0);
    return h("section.console.marking",
      h("div.mark-head",
        h("h2", `Marking round ${round}`),
        h("p", `Tap each right pile: every team in it gets the point. ${total} so far.`),
      ),
      tabs,
      board,
      this.dock(
        h("button.btn.ghost", { type: "button", disabled: qi === 0, onclick: () => { m.q = Math.max(0, qi - 1); void this.render(false); } }, "Back"),
        qi < q.questions - 1
          ? h("button.btn.primary.wide", { type: "button", onclick: () => { m.q = qi + 1; void this.render(false); } }, `Question ${qi + 2}`)
          : h("button.btn.primary.wide", { type: "button", onclick: () => void this.publishMarks() }, `Send round ${round}'s marks`),
      ),
    );
  }

  private drawBoard(board: HTMLElement, q: Quiz) {
    const m = this.marking!;
    const qi = m.q;
    const names = q.teams.map((t) => t.name);
    const note = this.o.demo?.question(m.round, qi);
    const intro = !m.seen.has(qi);
    m.seen.add(qi);
    const paperTeams = q.teams.filter((t) => t.paper);
    replace(board,
      h("div.board-q",
        h("p.qbig", { "aria-hidden": "true" }, String(qi + 1)),
        // The big number already says which question; the heading carries what was asked when we know it.
        h("div",
          note ? h("h3", h("span.sr-only", `Question ${qi + 1}: `), note) : h("h3", `Question ${qi + 1}`),
          note ? h("p.qnote", "Read out by Dev in the sample") : null,
        ),
      ),
      pileBoard({
        groups: m.groups[qi] ?? [], teamNames: names, right: m.right[qi] ?? [], intro, question: qi + 1,
        onToggle: (g) => {
          const row = (m.right[qi] ??= []);
          row[g] = !row[g];
          markPile(board.querySelector<HTMLElement>(`.pile[data-group="${g}"]`), row[g]);
          void this.saveMarks();
          announce(row[g] ? "Marked right" : "Unmarked");
        },
      }),
      paperTeams.length ? h("div.paper-marks",
        h("h3", "Teams on paper"),
        h("p", "Read their sheet and tick them by hand."),
        h("ul", paperTeams.map((t) => {
          const ticked = m.paper.get(t.index)?.has(qi) ?? false;
          const said = this.o.demo?.paperAnswers(t.index)?.[qi];
          const b = h("button.paper-tick", { type: "button", "aria-pressed": ticked ? "true" : "false", onclick: () => {
            const set = m.paper.get(t.index) ?? new Set<number>();
            if (set.has(qi)) set.delete(qi); else set.add(qi);
            m.paper.set(t.index, set);
            b.setAttribute("aria-pressed", set.has(qi) ? "true" : "false");
            void this.saveMarks();
          } }, h("span.pt-name", t.name), said ? h("span.pt-said", `wrote ${said}`) : null, tickSvg("pt-tick"));
          return h("li", b);
        })),
      ) : null,
    );
  }

  private async loadMarking(q: Quiz, round: number) {
    const m: Marking = { round, sheets: [], groups: [], right: [], paper: new Map(), q: 0, seen: new Set(), error: null };
    this.marking = m;
    try {
      const seed = await this.sealingSeed();
      const raw = await this.chain.sheets(q.id, round);
      m.sheets = q.teams.map((t, i) => {
        const hex = raw[i] ?? "0x";
        if (t.paper || !isHex(hex) || hex.length <= 4) return null;
        return openAsHost(fromHex(hex), q.id, round, seed);
      });
      const missing = q.teams.filter((t, i) => !t.paper && (q.handedIn[round - 1]?.[i] ?? false) && !m.sheets[i]);
      if (missing.length && missing.length === q.teams.filter((t) => !t.paper && q.handedIn[round - 1]?.[t.index]).length) {
        m.error = "The teams sealed their sheets to the key this quiz was made with, and this phone doesn't hold it. Open the quiz on the phone you made it on.";
      }
    } catch {
      m.error = "The sheets didn't load from Paseo. Check your connection, then reload.";
    }
    m.groups = groupRound(m.sheets, q.questions);
    m.right = m.groups.map((g) => g.map(() => false));
    // Marks made earlier on this phone, in case the page was closed half way.
    const kept = this.o.demo ? null : await this.ctx.store.get<{ right: boolean[][]; paper: [number, number[]][] }>(`marks:${q.id}:${round}`);
    if (kept && Array.isArray(kept.right)) {
      m.right = m.groups.map((g, qi) => g.map((_, gi) => kept.right[qi]?.[gi] === true));
      m.paper = new Map((kept.paper ?? []).map(([t, qs]) => [t, new Set(qs)]));
    }
  }

  private async saveMarks() {
    const m = this.marking;
    if (!m || this.o.demo || !this.q) return;
    await this.ctx.store.set(`marks:${this.q.id}:${m.round}`, { right: m.right, paper: [...m.paper].map(([t, s]) => [t, [...s]]) }).catch(() => undefined);
  }

  private async openMarking(round: number) {
    // Marking an earlier round while the next is open: the page shows its piles in a panel-sized view.
    const q = this.q!;
    await this.loadMarking(q, round);
    const view = await this.hostMarking(q, round);
    replace(this.main, this.head(q), this.o.demo ? this.demoBar() : null, view, this.foot());
  }

  private async publishMarks() {
    const q = this.q!;
    const m = this.marking!;
    const masks = masksFromMarks(m.groups, m.right, q.teams.length, m.paper);
    const rows = q.teams.map((t, i) => ({ label: t.name, value: `${popcount(masks[i])} of ${q.questions}${!t.paper && !(q.handedIn[m.round - 1]?.[i]) ? " (no sheet)" : ""}` }));
    const ok = await this.send({ fn: "mark", quiz: q.id, round: m.round, masks }, {
      title: `Send round ${m.round}'s marks`,
      lede: "Every team sees its score and its ticks as soon as this is on Paseo. Marks can't be changed after.",
      rows,
      confirm: "Send the marks",
    });
    if (ok) { this.marking = null; toast(`Round ${m.round} marked`, "ok"); }
  }

  // ---------------------------------------------------------------- a team

  private async teamBody(q: Quiz, ph: Phase): Promise<HTMLElement> {
    const team = q.teams.find((t) => !t.paper && t.who === this.me!.toLowerCase())!;
    if (ph.kind === "joining") {
      return h("section.console",
        h("div.notice", h("h2", `You're in as ${team.name}`), h("p", `${formatCash(q.entryPerHead * BigInt(team.players))} paid into the pot for ${team.players} ${team.players === 1 ? "player" : "players"}. Round 1 opens when the host starts. Your quiz's room is in the Polkadot app's Chats too: you can answer there.`)),
        h("div.section-head", h("h2", "Teams so far")), this.teamList(q),
      );
    }
    if (ph.kind === "writing") return this.teamWriting(q, team.index, ph.round);
    if (ph.kind === "finished") return this.finished(q);
    // marking, between or ready-to-finish: the latest marked round and the table, or the wait
    const sealed = q.roundOpen ? q.currentRound - 1 : q.currentRound;
    const waiting = sealed > q.markedRounds;
    const shown = waiting ? sealed : q.markedRounds;
    const answers = await this.ownSheet(q, shown);
    const handed = q.handedIn[shown - 1]?.[team.index] ?? false;
    const mask = q.masks[shown - 1]?.[team.index];
    const marks = !waiting && mask !== undefined ? Array.from({ length: q.questions }, (_, i) => ((mask >> i) & 1) === 1) : null;
    const st = standings(q.teams.map((t) => ({ index: t.index, score: t.score })));
    const mine = st.find((x) => x.index === team.index)!;
    const tied = st.filter((x) => x.place === mine.place).length > 1;
    return h("section.console",
      waiting
        ? h("div.score-block.waiting", h("p.score-num", h("span.big", "…")), h("div", h("h2", `Pens down on round ${shown}`), h("p", handed ? "Your sheet is sealed. The host is marking: your score lands here the moment the marks are sent." : "Your sheet didn't go in before pens down, so this round scores 0.")))
        : h("div.score-block", { "data-reveal": "" },
            h("p.score-num", h("span.big", `+${mask !== undefined ? popcount(mask) : 0}`)),
            h("div", h("h2", `${placeWords(mine.place)}${tied ? ", tied" : ""} with ${team.score}`), h("p", `Round ${shown}: ${mask !== undefined ? popcount(mask) : 0} of ${q.questions} right.${q.markedRounds < q.rounds ? ` Round ${q.markedRounds + 1} ${q.currentRound > q.markedRounds && q.roundOpen ? "is open" : "opens when the host starts it"}.` : " That was the last round."}`)),
          ),
      handed && answers ? answerSheet({ round: shown, teamName: team.name, questions: q.questions, answers, editable: false, marks, note: marks ? undefined : "Sealed. Only you and the host can read it." }) : null,
      h("div.section-head", h("h2", q.markedRounds ? `The table after round ${q.markedRounds}` : "Teams")),
      standingsTable(q, { me: this.me, showRound: true }),
    );
  }

  private async teamWriting(q: Quiz, team: number, round: number): Promise<HTMLElement> {
    const handed = q.handedIn[round - 1]?.[team] ?? false;
    if (this.draftRound !== round) {
      this.draftRound = round;
      this.draft = await this.loadDraft(q, round);
      if (handed && this.draft.every((a) => !a)) this.draft = (await this.ownSheet(q, round)) ?? this.draft;
    }
    const filled = this.draft.filter((a) => a.trim()).length;
    const teamName = q.teams[team].name;
    const note = h("p.paper-note", { "data-live": "filled" }, handed ? `Handed in. You can change it and hand in again until pens down.` : `${filled} of ${q.questions} written, saved on this phone.`);
    const sheet = answerSheet({
      round, teamName, questions: q.questions, answers: this.draft, editable: true,
      onInput: (i, v) => {
        this.draft[i] = v;
        void this.saveDraft(q, round);
        const n = this.draft.filter((a) => a.trim()).length;
        const nn = this.main.querySelector<HTMLElement>("[data-live=filled]");
        if (nn) nn.textContent = handed ? "Changed since you handed in. Hand in again to send the new sheet." : `${n} of ${q.questions} written, saved on this phone.`;
        if (handed && btn.classList.contains("ghost")) {
          btn.classList.replace("ghost", "primary");
          btn.textContent = `Hand in round ${round} again`;
        }
        this.throttledWriting(q, round, n);
      },
    });
    sheet.querySelector(".paper-head")?.append(note);
    // Once handed in, the button says so until a line changes; then it offers to send the new sheet.
    const btn = h("button.btn.wide", { type: "button", class: handed ? "ghost" : "primary", onclick: () => void this.handIn(q, round) }, handed ? `Round ${round} handed in` : `Hand in round ${round}`);
    return h("section.console.writing",
      sheet,
      h("p.aside", handed
        ? "Sealed and with the host. Change any line and you can hand in again until pens down."
        : "Answers stay on this phone until you hand in. Handing in seals them so only you and the host can read them, then the sheet locks at pens down."),
      this.dock(btn),
    );
  }

  private async handIn(q: Quiz, round: number) {
    const answers = this.draft.map((a) => a.trim());
    if (!fitsSheet(answers)) { toast("Some answers are too long to fit on the sheet. Shorten the longest and try again.", "err"); return; }
    const blank = answers.filter((a) => !a).length;
    let seed: Uint8Array;
    try { seed = await this.sealingSeed(); } catch { toast("This phone couldn't make the key that seals your sheet. Reload and try again.", "err"); return; }
    const me = this.me!;
    const nonce = crypto.getRandomValues(new Uint8Array(24));
    const sheet = toHex(sealSheet({ quiz: q.id, round, answers }, seed, fromHex(q.hostKey), nonce));
    const commit = commitment(q.id, round, me, answers, commitSalt(seed, q.id, round));
    const ok = await this.send({ fn: "handIn", quiz: q.id, round, sheet, commitment: commit }, {
      title: `Hand in round ${round}`,
      lede: blank ? `${blank} ${blank === 1 ? "line is" : "lines are"} blank. You can still change your sheet and hand in again until pens down.` : "You can still change it and hand in again until pens down.",
      rows: [
        { label: "Answers", value: `${q.questions - blank} of ${q.questions}` },
        { label: "Who can read them", value: "Only you and the host. The sheet is sealed on this phone before it goes to Paseo." },
        { label: "Cost", value: "Nothing. The Polkadot app's allowance covers the network fee." },
      ],
      confirm: "Hand in",
      before: () => handInMoment(this.main.querySelector<HTMLElement>(".paper")),
    });
    if (ok) {
      announce(`Round ${round} handed in`);
      void this.chain.signal({ kind: "handed-in", quiz: q.id, round, team: me });
    }
  }

  private async ownSheet(q: Quiz, round: number): Promise<string[] | null> {
    if (round < 1) return null;
    try {
      const { sheet } = await this.chain.sheet(q.id, round, this.me!);
      if (!isHex(sheet) || sheet.length <= 4) return (await this.loadDraft(q, round)).some(Boolean) ? await this.loadDraft(q, round) : null;
      const seed = await this.sealingSeed();
      return openAsTeam(fromHex(sheet), q.id, round, seed, fromHex(q.hostKey)) ?? (await this.loadDraft(q, round));
    } catch { return null; }
  }

  private async loadDraft(q: Quiz, round: number): Promise<string[]> {
    const key = `draft:${q.id}:${round}`;
    const v = this.o.demo ? this.o.demo.drafts.get(key) ?? null : await this.ctx.store.get<unknown>(key);
    const arr = Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : "")) : [];
    return Array.from({ length: q.questions }, (_, i) => arr[i] ?? "");
  }

  private async saveDraft(q: Quiz, round: number) {
    const key = `draft:${q.id}:${round}`;
    if (this.o.demo) { this.o.demo.drafts.set(key, [...this.draft]); return; }
    await this.ctx.store.set(key, [...this.draft]).catch(() => undefined);
  }

  private throttledWriting(q: Quiz, round: number, filled: number) {
    const now = Date.now();
    if (now - this.lastSignal < 4000 || !this.me) return;
    this.lastSignal = now;
    void this.chain.signal({ kind: "writing", quiz: q.id, round, team: this.me, filled });
  }

  private onVisibility = () => {
    const q = this.q;
    if (!q || this.role !== "team" || !q.roundOpen || !this.me) return;
    if (document.hidden) { this.hiddenAt = Date.now(); return; }
    const secs = this.hiddenAt ? Math.round((Date.now() - this.hiddenAt) / 1000) : 0;
    this.hiddenAt = 0;
    if (secs >= 10) void this.chain.signal({ kind: "away", quiz: q.id, round: q.currentRound, team: this.me, seconds: secs });
  };

  private onSignal(s: Signal) {
    if (s.kind === "writing") this.writing.set(s.team.toLowerCase(), { filled: s.filled, at: Date.now() });
    if (s.kind === "away") this.away = [...this.away.filter((a) => a.team !== s.team.toLowerCase() || a.round !== s.round), { team: s.team.toLowerCase(), seconds: s.seconds, round: s.round }];
    if (s.kind === "handed-in" || s.kind === "round") { void this.refresh(false); return; }
    this.updateLive();
  }

  /** Small live changes without a full redraw: the host's writing list and away notes. */
  private updateLive() {
    const q = this.q;
    if (!q || this.role !== "host" || phaseOf(q).kind !== "writing") return;
    void this.hostBody(q, phaseOf(q)).then((fresh) => {
      const old = this.main.querySelector(".console");
      if (old && !this.dead) old.replaceWith(fresh);
    });
  }

  // ---------------------------------------------------------------- anyone else

  private visitorBody(q: Quiz, ph: Phase): HTMLElement {
    if (ph.kind === "joining" || (ph.kind === "writing" && q.currentRound === 1)) return this.joinForm(q);
    if (ph.kind === "finished") return this.finished(q);
    return h("section.console",
      h("div.notice", h("h2", "This quiz has started"), h("p", "Joining closed at round 1's pens down. You can follow the table here.")),
      standingsTable(q, { showRound: true }),
    );
  }

  private joinForm(q: Quiz): HTMLElement {
    let players = 4;
    const name = h("input#team-name", { type: "text", maxLength: 32, autocomplete: "off", placeholder: "Quiz Team Aguilera", required: true });
    const count = h("output.stepper-num", { "aria-live": "polite" }, String(players));
    const price = h("p.join-price", { "aria-live": "polite" });
    // The price rides on the button itself, so the dock can never sit over it.
    const joinBtn = h("button.btn.primary.wide", { type: "submit" }, "Join and pay");
    const sync = () => {
      const total = formatCash(q.entryPerHead * BigInt(players));
      count.textContent = String(players);
      price.textContent = `${total} entry for ${players} ${players === 1 ? "player" : "players"}, into tonight's pot`;
      joinBtn.textContent = q.entryPerHead > 0n ? `Join and pay ${total}` : "Join";
    };
    sync();
    const step = (d: number) => { players = Math.min(10, Math.max(1, players + d)); sync(); };
    const canJoin = this.ctx.inHost || !!this.o.demo;
    return h("section.console.join",
      h("div.join-intro", h("h2", "Join tonight's quiz"), h("p", `${q.teams.length} ${q.teams.length === 1 ? "team is" : "teams are"} in. One phone per table: you'll write your answers here, and only you and the host can read them.`),
        this.ctx.session?.username ? h("p.join-as", `Signed in as ${this.ctx.session.username}. This phone holds your team's sheet.`) : null),
      h("form.join-form", { onsubmit: (e: Event) => { e.preventDefault(); void this.join(q, name.value.trim(), players); } },
        h("label.field", { htmlFor: "team-name" }, h("span", "Team name"), name),
        h("div.field", h("span#players-label", "Players at your table"),
          h("div.stepper", { role: "group", "aria-labelledby": "players-label" },
            h("button.step", { type: "button", "aria-label": "One fewer player", onclick: () => step(-1) }, "−"),
            count,
            h("button.step", { type: "button", "aria-label": "One more player", onclick: () => step(1) }, "+"),
          ),
        ),
        price,
        canJoin
          ? this.dock(joinBtn)
          : h("div.notice", h("h3", "Open this link in the Polkadot app to join"), h("p", "Joining pays your entry from the app, so it can't happen in a browser. You can still look around the sample night."), h("a.btn.ghost", { href: "#demo=join" }, "See the sample night")),
      ),
    );
  }

  private async join(q: Quiz, name: string, players: number) {
    if (!name) { toast("Give your team a name first.", "err"); document.getElementById("team-name")?.focus(); return; }
    const total = q.entryPerHead * BigInt(players);
    await this.send({ fn: "join", quiz: q.id, teamName: name, players }, {
      title: `Join as ${name}`,
      lede: "One approval in the Polkadot app allows the entry and joins. The entry goes into the pot, which the quiz pays to the winners by its fixed split.",
      rows: [
        { label: "Entry", value: `${formatCash(total)} (${players} × ${formatCash(q.entryPerHead)})`, strong: true },
        { label: "Exactly", value: exactCash(total) },
        { label: "Prize split", value: splitWords(q.splitBps) },
        { label: "If the quiz never finishes", value: "Anyone can cancel it after its finish-by time, and every team takes its entry back." },
      ],
      confirm: `Join and pay ${formatCash(total)}`,
    });
  }

  // ---------------------------------------------------------------- the end

  private finished(q: Quiz): HTMLElement {
    const pay = payouts(q.pot, q.splitBps, q.teams.map((t) => t.score));
    const st = standings(q.teams.map((t) => ({ index: t.index, score: t.score })));
    const me = this.me?.toLowerCase();
    const mineTeam = q.teams.find((t) => !t.paper && t.who === me);
    const winner = q.teams[st[0].index];
    const owedP = me ? this.chain.owed(me) : Promise.resolve(0n);
    const collect = h("div.collect", { "data-live": "collect" });
    void owedP.then((owed) => {
      if (this.dead) return;
      if (owed > 0n) {
        replace(collect, this.dock(h("button.btn.primary.wide", { type: "button", onclick: () => void this.send({ fn: "withdraw" }, { title: `Collect ${formatCash(owed)}`, lede: "It goes to your Pens Down account in the Polkadot app, as CASH.", rows: [{ label: "Amount", value: formatCash(owed), strong: true }, { label: "Exactly", value: exactCash(owed) }], confirm: `Collect ${formatCash(owed)}` }) }, `Collect ${formatCash(owed)}`)));
      }
    }).catch(() => undefined);
    const mineSt = mineTeam ? st.find((x) => x.index === mineTeam.index) : null;
    const tied = mineSt ? st.filter((x) => x.place === mineSt.place).length > 1 : false;
    return h("section.console.final",
      h("div.final-block", { "data-reveal": "" },
        mineTeam && mineSt
          ? [h("p.final-place", `${placeWords(mineSt.place)}${tied ? ", tied" : ""}`), h("h2", pay[mineTeam.index] > 0n ? `${mineTeam.name} won ${formatCash(pay[mineTeam.index])}` : `${mineTeam.name} finished with ${mineTeam.score}`)]
          : [h("p.final-place", "Final"), h("h2", `${winner.name} won with ${winner.score}`)],
        h("p", `${formatCash(q.pot)} pot, split ${splitWords(q.splitBps)}. Ties share their places equally.`),
      ),
      collect,
      standingsTable(q, { me: this.me, showRound: false, won: pay, money: formatCash }),
    );
  }

  private cancelled(q: Quiz): HTMLElement {
    const me = this.me?.toLowerCase();
    const collect = h("div.collect");
    if (me) void this.chain.owed(me).then((owed) => {
      if (owed > 0n && !this.dead) replace(collect, this.dock(h("button.btn.primary.wide", { type: "button", onclick: () => void this.send({ fn: "withdraw" }, { title: `Take back ${formatCash(owed)}`, rows: [{ label: "Amount", value: formatCash(owed), strong: true }], confirm: `Take back ${formatCash(owed)}` }) }, `Take back ${formatCash(owed)}`)));
    }).catch(() => undefined);
    return h("section.console", h("div.notice", h("h2", "This quiz was cancelled"), h("p", `Every team can take its entry back. ${formatCash(q.pot)} was in the pot.`)), collect);
  }

  // ---------------------------------------------------------------- writes

  private dock(...kids: (HTMLElement | null)[]): HTMLElement {
    return h("div.dock", kids);
  }

  private async act(call: Call, title: string, lede: string, tone?: "danger") {
    await this.send(call, { title, lede, confirm: title, tone });
  }

  private async send(call: Call, s: { title: string; lede?: string; rows?: { label: string; value: string; strong?: boolean }[]; confirm: string; tone?: "danger"; before?: () => Promise<void> }): Promise<boolean> {
    if (!this.chain.me()) {
      if (!this.ctx.inHost && !this.o.demo) { toast("Open this page in the Polkadot app to do that.", "err"); return false; }
      toast("Say yes in the Polkadot app.", "info", 7000);
      await this.ctx.session?.retry();
      this.me = this.chain.me();
      if (!this.me) { toast(NOT_SIGNED_IN, "err", 7000); return false; }
    }
    this.busy = true;
    try {
      const ok = await openSheet({
        title: s.title, lede: s.lede, rows: s.rows, confirm: s.confirm, tone: s.tone, demo: !!this.o.demo,
        run: async (status) => {
          const p = await this.chain.prepare(call);
          await this.chain.send(p, status);
        },
      });
      if (ok) {
        if (s.before) await s.before();
        await this.refresh(true);
      }
      return ok;
    } finally { this.busy = false; }
  }

  private async sealingSeed(): Promise<Uint8Array> {
    if (this.seed) return this.seed;
    if (this.o.demo) { this.seed = this.o.demo.seed(); return this.seed; }
    const { sealSeed } = await import("../chain/host.ts");
    this.seed = await sealSeed(this.ctx.store, (n) => crypto.getRandomValues(new Uint8Array(n)));
    return this.seed;
  }

  private async addPaperTeam() {
    const q = this.q!;
    let players = 4;
    const name = h("input#paper-name", { type: "text", maxLength: 32, autocomplete: "off", placeholder: "Agatha Quiztie" });
    const num = h("input#paper-players", { type: "number", min: "1", max: "10", value: "4", inputMode: "numeric" });
    const body = h("div.paper-form",
      h("label.field", { htmlFor: "paper-name" }, h("span", "Team name"), name),
      h("label.field", { htmlFor: "paper-players" }, h("span", "Players"), num),
    );
    await openSheet({
      title: "Add a team playing on paper",
      lede: `Take their entry at the door in cash (${formatCash(q.entryPerHead)} a head). This puts the same amount into the pot from your account, so the pot stays one pot. You tick their paper sheet by hand when you mark, and anything they win comes to you to hand over.`,
      body,
      confirm: "Add the team",
      demo: !!this.o.demo,
      ready: (set) => { const f = () => set(!!name.value.trim()); name.addEventListener("input", f); f(); },
      run: async (status) => {
        players = Math.min(10, Math.max(1, Number(num.value) || 1));
        const p = await this.chain.prepare({ fn: "joinPaper", quiz: q.id, teamName: name.value.trim(), players });
        await this.chain.send(p, status);
      },
    }).then((ok) => { if (ok) void this.refresh(true); });
  }

  private teamName(q: Quiz, who: string): string {
    return q.teams.find((t) => !t.paper && t.who === who.toLowerCase())?.name ?? "A team";
  }

  // ---------------------------------------------------------------- loading and failing

  private skeleton(): HTMLElement {
    return h("section.night-skeleton", { "aria-label": "Loading the quiz" }, h("div.sk-head"), h("div.sk-line"), h("div.sk-line.short"), h("div.sk-block"));
  }

  private fail(title: string, text: string, sample = false) {
    replace(this.main, h("section.page.error-page.night-scope", h("div.error-copy", h("h1", title), h("p", text), h("div.row-gap", sample ? h("a.btn.primary", { href: "#demo" }, "See the sample night") : h("button.btn.primary", { type: "button", onclick: () => location.reload() }, "Reload"), h("a.text-link", { href: "#" }, "Go to the start")))));
  }
}

const demoWords: Record<string, string> = {
  start: "Before",
  join: "Join",
  sheet: "Write",
  live: "Wait",
  marking: "Mark",
  marked: "Scores",
  final: "Paid",
};

export function splitWords(b: readonly number[]): string {
  if (b[0] === 10000) return "winner takes all";
  return b.filter((x) => x > 0).map((x) => `${x / 100}%`).join(" / ");
}

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); toast("Link copied", "ok"); } catch { toast(text, "info", 8000); }
}

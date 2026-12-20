// The quiz chat's words and choices, with no SDK and no clock of its own: what each change in a
// quiz night says in a team's room or the host's room, which numbered options apply, and what a
// typed message means. bot.ts runs it on a timer against the chain; logic.test.ts checks every line.
//
// Android build 1100 shows only Text messages, so options are written as numbered lines ("Reply
// with a number: 1. See your sheet 2. Hand in") and a typed number picks one (RECIPE 4c, step 3).
// The options shown in a room are kept with the bot's memory, so a number means what the person saw.

import { cutAnswer, parseTeamMessage, type Command } from "../domain/chat.ts";
import { formatCash } from "../domain/money.ts";
import { nextToMark, type Quiz, type Team } from "../domain/quiz.ts";
import { payouts, placeWords, popcount, standings } from "../domain/score.ts";
import type { Call } from "../chain/types.ts";

// ------------------------------------------------------------------ rooms and storage keys

export const HOME_SOURCE = "pens-down/home";
export const HOME_NAME = "Pens Down";
export const roomSource = (quiz: number) => `pens-down/quiz/${quiz}`;
export function quizOfSource(src: string): number | null {
  const m = /^pens-down\/quiz\/(\d{1,9})$/.exec(src);
  return m ? Number(m[1]) : null;
}
export const roomName = (q: Pick<Quiz, "id" | "name">) => `${q.name.trim() || "Quiz night"}, quiz ${q.id}`;
/** Host storage key of a team's working sheet: a JSON string[] of length `questions`. The page uses the same key. */
export const draftKey = (quiz: number, round: number) => `draft:${quiz}:${round}`;
/** How many quizzes the bot looks at (chain.mine). */
export const MAX_QUIZZES = 6;
/** A finished or cancelled quiz first seen this long after its finish-by time gets no room. */
export const RECENT = 2 * 86_400;
/** The host's "n of N sheets in" line: at most this often (seconds). */
export const COUNT_EVERY = 30;
/** The host's "still out" line while a round is open: this often (seconds). */
export const OUT_EVERY = 60;

/** A line safe for the chat list: no control or direction characters, one line, short. */
export const cleanAlt = (s: string, n = 100) =>
  s.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

// ------------------------------------------------------------------ options

export interface Option { id: string; title: string }

export const optionsText = (text: string, options: readonly Option[]) =>
  [text, options.length ? "Reply with a number:\n" + options.map((o, i) => `${i + 1}. ${o.title}`).join("\n") : ""].filter(Boolean).join("\n\n");

export const pickNumber = (n: number, options: readonly Option[]): Option | null => (Number.isInteger(n) && n >= 1 ? options[n - 1] ?? null : null);

const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9$. ]+/g, " ").replace(/\s+/g, " ").replace(/[.]+$/, "").trim();

/** An offered option named in words: "collect", "pens down", "open round 4". */
export function pickWords(text: string, options: readonly Option[]): Option | null {
  const s = plain(text);
  if (s.length < 4) return null;
  return options.find((o) => plain(o.title) === s) ?? options.find((o) => plain(o.title).startsWith(s)) ?? null;
}

// ------------------------------------------------------------------ who I am in a quiz

export interface Role { team: Team | null; host: boolean }

/** My app team in the quiz (never a paper team, which is the host's), and whether I host it. */
export function roleOf(q: Quiz, me: string): Role {
  const who = me.toLowerCase();
  return { team: q.teams.find((t) => !t.paper && t.who === who) ?? null, host: q.host === who };
}

export const sealedRounds = (q: Quiz) => (q.roundOpen ? q.currentRound - 1 : q.currentRound);
export const writing = (q: Quiz) => q.state === "open" && q.roundOpen && q.currentRound > 0;
export const handedIn = (q: Quiz, round: number, index: number) => q.handedIn[round - 1]?.[index] === true;

/** App teams that have and haven't handed in a round (paper teams hand in on paper). */
export function sheetsIn(q: Quiz, round: number): { done: Team[]; out: Team[] } {
  const app = q.teams.filter((t) => !t.paper);
  return { done: app.filter((t) => handedIn(q, round, t.index)), out: app.filter((t) => !handedIn(q, round, t.index)) };
}

/** Each team's total after `round` marked rounds, in join order. */
export function totalsAfter(q: Quiz, round: number): number[] {
  return q.teams.map((t) => q.masks.slice(0, round).reduce((s, row) => s + popcount(row[t.index] ?? 0), 0));
}

/** A team's place in a table of totals, and whether another team shares it. */
export function placeIn(totals: readonly number[], index: number): { place: number; tied: boolean } {
  const table = standings(totals.map((score, i) => ({ index: i, score })));
  const mine = table.find((s) => s.index === index);
  const place = mine?.place ?? totals.length;
  return { place, tied: table.filter((s) => s.place === place).length > 1 };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "A", "A and B", "A, B and C", "A, B, C, D, E, F and 3 more". */
export function names(list: readonly string[], max = 6): string {
  const shown = list.slice(0, max);
  const rest = list.length - shown.length;
  const parts = rest > 0 ? [...shown, `${rest} more`] : shown;
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

// ------------------------------------------------------------------ the working sheet

/** A draft from storage, made safe: exactly `questions` strings, each cut as the chat cuts answers. */
export function normDraft(x: unknown, questions: number): string[] {
  const src = Array.isArray(x) ? x : [];
  return Array.from({ length: questions }, (_, i) => (typeof src[i] === "string" ? cutAnswer(src[i] as string) : ""));
}

export const filledCount = (draft: readonly string[]) => draft.filter((a) => a.trim() !== "").length;

export interface Edited { draft: string[]; saved: number[]; cleared: number[]; unknown: number }

/** Applies the answers and clears in a message to a draft (a later line wins over an earlier one). */
export function applyEdits(draft: readonly string[], cmds: readonly Command[]): Edited {
  const next = [...draft];
  const saved = new Set<number>();
  const cleared = new Set<number>();
  let unknown = 0;
  for (const c of cmds) {
    if (c.kind === "answer" && c.q >= 1 && c.q <= next.length) {
      next[c.q - 1] = c.text;
      saved.add(c.q);
      cleared.delete(c.q);
    } else if (c.kind === "clear" && c.q >= 1 && c.q <= next.length) {
      next[c.q - 1] = "";
      cleared.add(c.q);
      saved.delete(c.q);
    } else if (c.kind === "unknown") unknown++;
  }
  const sort = (s: Set<number>) => [...s].sort((a, b) => a - b);
  return { draft: next, saved: sort(saved), cleared: sort(cleared), unknown };
}

const qList = (qs: readonly number[]) => names(qs.map((q) => `Q${q}`), 16);

/** "Q4 saved. 6 of 8 written." and what to do if the sheet already went in. */
export function editReply(e: Edited, questions: number, alreadyIn: boolean): string {
  const parts: string[] = [];
  if (e.saved.length) parts.push(`${qList(e.saved)} saved`);
  if (e.cleared.length) parts.push(`${qList(e.cleared)} cleared`);
  const head = parts.length ? `${parts.join(", ")}.` : "Nothing changed.";
  const odd = e.unknown ? ` ${e.unknown === 1 ? "One line" : `${e.unknown} lines`} didn't look like an answer: write the question number, then the answer.` : "";
  const again = alreadyIn && (e.saved.length || e.cleared.length) ? " The sheet you handed in doesn't have this yet, so hand in again to send it." : "";
  return `${head} ${filledCount(e.draft)} of ${questions} written.${odd}${again}`;
}

/** The numbered answers of a round's sheet. */
export function sheetText(round: number, draft: readonly string[], alreadyIn: boolean, open: boolean): string {
  const lines = draft.map((a, i) => `${i + 1}. ${a.trim() || "(blank)"}`);
  const head = `Your sheet for round ${round}, ${filledCount(draft)} of ${draft.length} written:`;
  const tail = open
    ? alreadyIn ? "Handed in. You can change it and hand in again until pens down." : "Not handed in yet."
    : alreadyIn ? "Pens are down: this is what you wrote on this phone." : "Pens are down, and this sheet didn't go in.";
  return [head, lines.join("\n"), tail].join("\n\n");
}

export const handedInText = (round: number, filled: number | null, questions: number) =>
  filled === null || filled <= 0
    ? `Handed in round ${round}. You can change it until pens down.`
    : `Handed in round ${round}: ${filled} of ${questions} answered. You can change it until pens down.`;

/** Why the sheet can't be written on right now. */
export function cantEdit(q: Quiz, role: Role): string {
  if (!role.team) return hostHelp();
  if (q.state === "finished") return "The quiz is over, so the sheet is closed.";
  if (q.state === "cancelled") return "This quiz was cancelled, so there's no sheet to write.";
  if (q.currentRound === 0) return "Round 1 isn't open yet. I'll post here when it opens, then reply with answers like 4 Ulaanbaatar.";
  const next = q.currentRound < q.rounds ? ` I'll post here when round ${q.currentRound + 1} opens.` : "";
  return `Pens are down on round ${q.currentRound}, so the sheet can't change now.${next}`;
}

export const hostHelp = () => "This room is for running the night: reply with a number below when there is one. Marking happens on the quiz page.";

export function helpText(q: Quiz, role: Role): string {
  if (!role.team) return hostHelp();
  if (writing(q)) return "Write answers like 4 Ulaanbaatar, one per line or split with ; if you like. Clear one with 4 -. Reply sheet to see it, and hand in when you're happy.";
  return cantEdit(q, role);
}

// ------------------------------------------------------------------ what applies now

/** The numbered options for this person in this quiz's room, right now. */
export function optionsFor(q: Quiz, me: string, owed: bigint): Option[] {
  const role = roleOf(q, me);
  const out: Option[] = [];
  if (role.team && writing(q)) {
    const r = q.currentRound;
    out.push({ id: "sheet", title: "See your sheet" }, { id: `handin:${r}`, title: handedIn(q, r, role.team.index) ? "Hand in again" : "Hand in" });
  }
  if (role.host && q.state === "open") {
    if (q.roundOpen) out.push({ id: `pensdown:${q.currentRound}`, title: "Pens down" });
    else if (q.currentRound < q.rounds && q.teams.length > 0) out.push({ id: `open:${q.currentRound + 1}`, title: `Open round ${q.currentRound + 1}` });
  }
  if (owed > 0n) out.push({ id: "collect", title: `Collect ${formatCash(owed)}` });
  return out;
}

// ------------------------------------------------------------------ events: what to post, once

/** A change worth one message. `catchUp`: still worth saying when the bot first sees the quiz late. */
export interface Event { key: string; text: string; catchUp: boolean; notify?: string }

export interface TeamCtx {
  /** Answers written on this phone for the open round (from the draft), or null when unknown. */
  filled: number | null;
  /** What this account may collect now (all quizzes). */
  owed: bigint;
}

export function teamEvents(q: Quiz, team: Team, ctx: TeamCtx): Event[] {
  const ev: Event[] = [];
  const open = q.state === "open";
  const entry = q.entryPerHead * BigInt(team.players);
  const soon = open && q.currentRound === 0 ? " I'll post here when round 1 opens." : "";
  ev.push({ key: "t:joined", text: `You're in as ${team.name}. Entry paid: ${formatCash(entry)}.${soon}`, catchUp: true });
  const sealed = sealedRounds(q);
  for (let r = 1; r <= q.currentRound; r++) {
    const current = open && r === q.currentRound;
    ev.push({
      key: `t:open:${r}`,
      text: `Round ${r} is open: ${plural(q.questions, "question")}. Reply with answers like 4 Ulaanbaatar, then hand in.`,
      catchUp: current && q.roundOpen,
      notify: `Round ${r} of ${q.name} is open. Answer in the chat or on the page.`,
    });
    const got = handedIn(q, r, team.index);
    if (got) ev.push({ key: `t:in:${r}`, text: handedInText(r, current && q.roundOpen ? ctx.filled : null, q.questions), catchUp: current && q.roundOpen });
    if (r <= sealed) {
      ev.push(got
        ? { key: `t:down:${r}`, text: `Pens down on round ${r}. Your sheet is sealed.`, catchUp: current && r > q.markedRounds }
        : {
          key: `t:down:${r}`, text: `Pens down on round ${r}. Your sheet didn't go in, so this round scores 0.`, catchUp: current && r > q.markedRounds,
          notify: `Pens down on round ${r} of ${q.name}. Your sheet didn't go in.`,
        });
    }
    if (r <= q.markedRounds) {
      const totals = totalsAfter(q, r);
      const { place, tied } = placeIn(totals, team.index);
      const got2 = popcount(q.masks[r - 1]?.[team.index] ?? 0);
      ev.push({
        key: `t:marked:${r}`,
        text: `Round ${r} marked: you scored ${got2} of ${q.questions}. You're ${tied ? "tied " : ""}${placeWords(place)} with ${totals[team.index]}.`,
        catchUp: open && r === q.markedRounds,
      });
    }
  }
  if (q.state === "finished") {
    const scores = q.teams.map((t) => t.score);
    const { place, tied } = placeIn(scores, team.index);
    const pay = payouts(q.pot, q.splitBps, scores)[team.index] ?? 0n;
    const head = `Final: you came ${placeWords(place)}${tied ? ", tied," : ""} with ${team.score}.`;
    if (pay > 0n && ctx.owed >= pay) {
      ev.push({ key: "t:final", text: `${head} You're owed ${formatCash(pay)}.`, catchUp: true, notify: `You're owed ${formatCash(pay)} from ${q.name}. Collect it in the chat.` });
    } else if (pay > 0n) {
      ev.push({ key: "t:final", text: `${head} You won ${formatCash(pay)}, and it's already collected.`, catchUp: true });
    } else {
      ev.push({ key: "t:final", text: `${head} Thanks for playing.`, catchUp: true });
    }
  }
  if (q.state === "cancelled") {
    const back = ctx.owed > 0n ? ` Your entry of ${formatCash(entry)} is waiting for you to collect.` : ` Your entry of ${formatCash(entry)} comes back to you.`;
    ev.push({ key: "t:cancelled", text: `${q.name} was cancelled.${back}`, catchUp: true });
  }
  return ev;
}

export function hostEvents(q: Quiz): Event[] {
  const ev: Event[] = [];
  const open = q.state === "open";
  ev.push({
    key: "h:hello",
    text: `You're hosting ${q.name}: ${plural(q.teams.length, "team")} so far, ${formatCash(q.pot)} in the pot. I'll post here as sheets come in and when a round is ready to mark. Marking happens on the quiz page.`,
    catchUp: true,
  });
  const sealed = sealedRounds(q);
  for (let r = 1; r <= q.currentRound; r++) {
    const { done, out } = sheetsIn(q, r);
    const total = done.length + out.length;
    ev.push({ key: `h:open:${r}`, text: `Round ${r} is open: ${done.length} of ${total} sheets in.`, catchUp: open && q.roundOpen && r === q.currentRound });
    if (r <= sealed) {
      ev.push({
        key: `h:down:${r}`,
        text: `Pens down on round ${r}: ${done.length} of ${total} sheets went in. Round ${r} is ready to mark: open the quiz page to mark it by piles.`,
        catchUp: open && r === nextToMark(q),
      });
    }
    if (r <= q.markedRounds) {
      const totals = totalsAfter(q, r);
      const best = Math.max(0, ...totals);
      const leaders = q.teams.filter((t) => totals[t.index] === best).map((t) => t.name);
      ev.push({ key: `h:marked:${r}`, text: `Round ${r} marked. Top of the table: ${names(leaders)} with ${best}.`, catchUp: false });
    }
  }
  if (open && q.markedRounds >= q.rounds) ev.push({ key: "h:ready", text: "Every round is marked. Finish the night on the quiz page to pay out the pot.", catchUp: true });
  if (q.state === "finished") ev.push({ key: "h:final", text: finalSummary(q), catchUp: true });
  if (q.state === "cancelled") ev.push({ key: "h:cancelled", text: `${q.name} was cancelled. Every team can collect its entry back.`, catchUp: true });
  return ev;
}

/** The host's last word on a finished night: who won what, and what paper teams' winnings come to. */
export function finalSummary(q: Quiz): string {
  const scores = q.teams.map((t) => t.score);
  const pay = payouts(q.pot, q.splitBps, scores);
  const table = standings(q.teams.map((t) => ({ index: t.index, score: t.score })));
  const winners = table.filter((s) => (pay[s.index] ?? 0n) > 0n);
  const byPlace = new Map<number, number[]>();
  for (const s of winners) byPlace.set(s.place, [...(byPlace.get(s.place) ?? []), s.index]);
  const parts = [...byPlace].map(([place, idx]) => {
    const who = names(idx.map((i) => q.teams[i].name));
    const amounts = [...new Set(idx.map((i) => formatCash(pay[i])))];
    const each = idx.length > 1 ? `${amounts.join(" or ")} each` : amounts[0];
    return `${placeWords(place)}${idx.length > 1 ? ", tied," : ""} ${who}, ${each}`;
  });
  const top = table[0];
  const lead = top ? `Final: ${q.teams[top.index].name} won with ${top.score}.` : "Final: no team played.";
  const paid = parts.length ? ` The pot of ${formatCash(q.pot)} is paid out: ${parts.join("; ")}.` : "";
  const paper = q.teams.reduce((s, t) => (t.paper ? s + (pay[t.index] ?? 0n) : s), 0n);
  const cash = paper > 0n ? ` Paper teams' winnings, ${formatCash(paper)}, come to you to hand over in cash.` : "";
  return `${lead}${paid}${cash}`;
}

export function quizEvents(q: Quiz, me: string, ctx: TeamCtx): Event[] {
  const role = roleOf(q, me);
  return [...(role.host ? hostEvents(q) : []), ...(role.team ? teamEvents(q, role.team, ctx) : [])];
}

/**
 * Which events to post now. Each event is posted once (its key in `posted`). On first sight of a
 * quiz (the bot was installed late, or the quiz is new) only the catch-up events are posted and
 * the rest are marked as said, so a late start doesn't replay the whole night.
 */
export function choose(quiz: number, events: readonly Event[], posted: Readonly<Record<string, number>>, first: boolean): { post: Event[]; quiet: string[] } {
  const post: Event[] = [];
  const quiet: string[] = [];
  for (const e of events) {
    const k = `${quiz}:${e.key}`;
    if (k in posted) continue;
    if (!first || e.catchUp) post.push(e);
    else quiet.push(k);
  }
  return { post, quiet };
}

// ------------------------------------------------------------------ the host's running count

export interface Progress { round: number; n: number; at: number; outAt: number }

const stillOut = (out: readonly Team[]) => `${plural(out.length, "sheet")} still out: ${names(out.map((t) => t.name))}.`;

/**
 * While a round is open: "8 of 10 sheets in" when the count changes (at most every 30 s), and
 * "2 sheets still out: ..." once a minute. `prev` is what was said last; null `next` clears it.
 */
export function hostProgress(q: Quiz, now: number, prev: Progress | null | undefined): { text: string | null; next: Progress | null } {
  if (q.state !== "open" || !q.roundOpen || q.currentRound === 0) return { text: null, next: null };
  const r = q.currentRound;
  const { done, out } = sheetsIn(q, r);
  const total = done.length + out.length;
  if (total === 0) return { text: null, next: null };
  // A new round: its opening line already gave the count.
  if (!prev || prev.round !== r) return { text: null, next: { round: r, n: done.length, at: now, outAt: now } };
  if (done.length !== prev.n && now - prev.at >= COUNT_EVERY) {
    const text = out.length === 0 ? `All ${total} sheets are in for round ${r}.` : `${done.length} of ${total} sheets in. ${stillOut(out)}`;
    return { text, next: { round: r, n: done.length, at: now, outAt: now } };
  }
  if (out.length && now - prev.outAt >= OUT_EVERY) return { text: stillOut(out), next: { ...prev, outAt: now } };
  return { text: null, next: prev };
}

// ------------------------------------------------------------------ typed messages

export type Intent =
  | { kind: "option"; option: Option }
  | { kind: "noOption"; n: number }
  | { kind: "edit"; cmds: Command[]; handIn: boolean }
  | { kind: "sheet" }
  | { kind: "handin" }
  | { kind: "help" };

/** What a typed message asks for, given the options this room last showed. */
export function readMessage(text: string, q: Pick<Quiz, "questions">, offers: readonly Option[]): Intent {
  const cmds = parseTeamMessage(text, q.questions);
  const only = cmds.length === 1 ? cmds[0] : null;
  if (only?.kind === "pick") {
    const o = pickNumber(only.n, offers);
    return o ? { kind: "option", option: o } : { kind: "noOption", n: only.n };
  }
  const edits = cmds.filter((c) => c.kind === "answer" || c.kind === "clear");
  if (!edits.length) {
    const named = pickWords(text, offers);
    if (named && !(only && (only.kind === "handin" || only.kind === "sheet"))) return { kind: "option", option: named };
  }
  if (!cmds.length) return { kind: "help" };
  if (edits.length) return { kind: "edit", cmds, handIn: cmds.some((c) => c.kind === "handin") };
  if (cmds.some((c) => c.kind === "handin")) return { kind: "handin" };
  if (cmds.some((c) => c.kind === "sheet")) return { kind: "sheet" };
  return { kind: "help" };
}

export type Decision =
  | { kind: "say"; text: string }
  | { kind: "sheet" }
  | { kind: "handin"; round: number }
  | { kind: "call"; call: Call; asking: string; done: string };

/** What an option means against the quiz as it is now (it may have moved on since it was shown). */
export function decide(option: Option, q: Quiz, me: string, owed: bigint): Decision {
  const role = roleOf(q, me);
  const [what, arg] = option.id.split(":");
  const round = Number(arg);
  switch (what) {
    case "sheet":
      return role.team ? { kind: "sheet" } : { kind: "say", text: hostHelp() };
    case "handin": {
      if (!role.team) return { kind: "say", text: "Only teams hand in sheets. This room is for running the night." };
      if (q.state !== "open") return { kind: "say", text: cantEdit(q, role) };
      if (q.roundOpen && q.currentRound === round) return { kind: "handin", round };
      if (!(round >= 1) || q.currentRound === 0) return { kind: "say", text: cantEdit(q, role) };
      return { kind: "say", text: `Pens are down on round ${round}, so the sheet can't change now.${q.roundOpen ? ` Round ${q.currentRound} is open now.` : ""}` };
    }
    case "pensdown": {
      if (!role.host) return { kind: "say", text: "Only the night's host can say pens down." };
      if (q.state !== "open" || !q.roundOpen || q.currentRound !== round) return { kind: "say", text: `Pens are already down on round ${round}.` };
      return { kind: "call", call: { fn: "pensDown", quiz: q.id }, asking: `Approve pens down on round ${round} in the Polkadot app.`, done: `Pens down on round ${round}. Every sheet is locked.` };
    }
    case "open": {
      if (!role.host) return { kind: "say", text: "Only the night's host can open a round." };
      if (q.state !== "open") return { kind: "say", text: "This quiz is over." };
      if (q.roundOpen) return { kind: "say", text: q.currentRound === round ? `Round ${round} is already open.` : `Round ${q.currentRound} is still open. Say pens down on it first.` };
      if (q.currentRound + 1 !== round || round > q.rounds) return { kind: "say", text: q.currentRound >= q.rounds ? "Every round has been played." : `Round ${round} has already been played.` };
      if (!q.teams.length) return { kind: "say", text: "No team has joined yet. Open the first round once someone has." };
      return { kind: "call", call: { fn: "openRound", quiz: q.id }, asking: `Approve opening round ${round} in the Polkadot app.`, done: `Round ${round} is open. I'll count sheets as they come in.` };
    }
    case "collect":
      if (owed <= 0n) return { kind: "say", text: "There's nothing waiting for you to collect." };
      return { kind: "call", call: { fn: "withdraw" }, asking: `Approve collecting ${formatCash(owed)} in the Polkadot app.`, done: `Collected ${formatCash(owed)}. It's in your Pens Down account.` };
    default:
      return { kind: "say", text: helpText(q, role) };
  }
}

// ------------------------------------------------------------------ the bot's memory

export interface Memory {
  /** roomIdSource -> roomId */
  rooms: Record<string, string>;
  /** "<quiz>:<event key>" -> when it was posted (or passed over on first sight) */
  posted: Record<string, number>;
  /** roomId -> the options its last message showed */
  offers: Record<string, Option[]>;
  /** quiz id -> the host's running count */
  progress: Record<string, Progress>;
  /** quiz id -> when the bot first saw it */
  seen: Record<string, number>;
}

export const emptyMemory = (): Memory => ({ rooms: {}, posted: {}, offers: {}, progress: {}, seen: {} });

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isOption = (x: unknown): x is Option => isRecord(x) && typeof x.id === "string" && typeof x.title === "string";
const isProgress = (x: unknown): x is Progress => isRecord(x) && isNum(x.round) && isNum(x.n) && isNum(x.at) && isNum(x.outAt);

function pick<T>(x: unknown, ok: (v: unknown) => v is T): Record<string, T> {
  const out: Record<string, T> = {};
  if (isRecord(x)) for (const [k, v] of Object.entries(x)) if (ok(v)) out[k] = v;
  return out;
}

/** Memory read back from storage, keeping only well-formed entries. */
export function loadMemory(x: unknown): Memory {
  if (!isRecord(x)) return emptyMemory();
  const isOptions = (v: unknown): v is Option[] => Array.isArray(v) && v.every(isOption);
  return {
    rooms: pick(x.rooms, (v): v is string => typeof v === "string" && v !== ""),
    posted: pick(x.posted, isNum),
    offers: pick(x.offers, isOptions),
    progress: pick(x.progress, isProgress),
    seen: pick(x.seen, isNum),
  };
}

/** Forgets what was said about quizzes the bot no longer looks at, a week after it first saw them. */
export function prune(mem: Memory, keep: ReadonlySet<number>, now: number): Memory {
  const old = (id: number) => !keep.has(id) && (mem.seen[id] ?? 0) < now - 7 * 86_400;
  const posted: Record<string, number> = {};
  for (const [k, v] of Object.entries(mem.posted)) if (!old(Number(k.split(":")[0]))) posted[k] = v;
  const seen: Record<string, number> = {};
  for (const [k, v] of Object.entries(mem.seen)) if (!old(Number(k))) seen[k] = v;
  const progress: Record<string, Progress> = {};
  for (const [k, v] of Object.entries(mem.progress)) if (keep.has(Number(k))) progress[k] = v;
  return { ...mem, posted, seen, progress };
}

/** Whether the bot should keep a room for this quiz: open, or over but recent (or already roomed). */
export function worthARoom(q: Quiz, now: number, hasRoom: boolean): boolean {
  return q.state === "open" || hasRoom || q.finishBy > now - RECENT;
}

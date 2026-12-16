// What the product chat says and offers, worked out from the same week view the page uses.
// Pure functions only: main.ts feeds in what it read from Paseo and the statement store, and
// posts what comes out. Tested against a fake chat in logic.test.ts.
//
// Rules for the room (RECIPE.md section 4c, and the UX rules of polkadot-chat-agents, MIT):
// post each event that changes what someone should do once, in plain words; every next step is
// a button; anything that spends money gets a confirm card with the same words as the page's
// review sheet; typed messages always get a short answer and the buttons that apply.

import { money, type Currency } from "../domain/money.ts";
import { SIGNALS, SIGNAL_WORDS, type Signal } from "../domain/rollcall.ts";
import { inWords, ordinal, when, type Step, type StepId, type WeekView } from "../state/view.ts";

export interface ChatAction { actionId: string; title: string }
export interface Post { key: string; text: string; alt: string; actions: ChatAction[] }

/** What the worker remembers between restarts. */
export interface Memory {
  rooms: Record<string, string>; // game id -> roomId
  posted: Record<string, number>; // event key -> when it was posted
  seen: Record<string, string>; // `${sid}` -> my last status there
}
export const emptyMemory = (): Memory => ({ rooms: {}, posted: {}, seen: {} });

export const roomSource = (gameId: number) => `fair-shake/game/${gameId}`;

const PAGE: ChatAction = { actionId: "page", title: "Open the page" };

export type Parsed =
  | { kind: "step"; step: StepId; gameId: number; sid: number; confirmed: boolean }
  | { kind: "rollcall"; signal: Signal; gameId: number; sid: number }
  | { kind: "page"; gameId: number; sid: number }
  | { kind: "dismiss" };

const STEPS: readonly StepId[] = ["enter", "leave", "close", "draw", "settle", "cancel", "collect", "open", "rollcall"];

export function parseAction(id: string): Parsed | null {
  if (id === "no") return { kind: "dismiss" };
  const parts = id.split(":");
  const nums = (a: string, b: string) => [Number(a), Number(b)] as const;
  if (parts[0] === "rc" && parts.length === 4 && SIGNALS.includes(parts[1] as Signal)) {
    const [g, s] = nums(parts[2], parts[3]);
    return Number.isInteger(g) && Number.isInteger(s) ? { kind: "rollcall", signal: parts[1] as Signal, gameId: g, sid: s } : null;
  }
  if (parts[0] === "page" && parts.length === 3) {
    const [g, s] = nums(parts[1], parts[2]);
    return { kind: "page", gameId: g, sid: s };
  }
  const confirmed = parts[0] === "ok";
  const rest = confirmed ? parts.slice(1) : parts;
  if (rest.length !== 3 || !STEPS.includes(rest[0] as StepId)) return null;
  const [g, s] = nums(rest[1], rest[2]);
  if (!Number.isInteger(g) || !Number.isInteger(s) || g < 1 || s < 0) return null;
  return { kind: "step", step: rest[0] as StepId, gameId: g, sid: s, confirmed };
}

const ids = (v: WeekView) => `${v.game.id}:${v.session?.id ?? 0}`;

/** The buttons for a week: every step, the roll call as four buttons, and the page. */
export function actionsFor(v: WeekView): ChatAction[] {
  const out: ChatAction[] = [];
  for (const st of v.steps) {
    if (st.id === "rollcall") {
      for (const s of SIGNALS) out.push({ actionId: `rc:${s}:${ids(v)}`, title: SIGNAL_WORDS[s] });
    } else if (st.id !== "open") {
      out.push({ actionId: `${st.id}:${ids(v)}`, title: st.title });
    }
  }
  out.push({ actionId: `page:${ids(v)}`, title: v.steps.some((s) => s.id === "open") ? "Open next week on the page" : PAGE.title });
  return out.slice(0, 32); // the host's limit per message
}

/** Steps that spend money or can't be undone get a confirm card first. */
export function needsConfirm(st: Step): boolean {
  return (st.money ?? 0n) > 0n || st.id === "leave" || st.id === "cancel";
}

export function confirmCard(v: WeekView, st: Step, cur: Currency = "PAS"): Post {
  const head = st.id === "enter" ? `${v.game.title}, ${v.session ? `week ${v.session.id}` : ""}: ${st.title.toLowerCase()}?` : `${st.title}?`;
  const pay = st.money && st.money > 0n ? ` The Polkadot app will ask you to approve sending ${money(st.money, cur)} to the Fair Shake contract.` : " The Polkadot app will ask you to approve it.";
  return {
    key: `confirm:${st.id}:${ids(v)}`,
    text: `${head}\n${st.words}${pay}`,
    alt: st.title,
    actions: [{ actionId: `ok:${st.id}:${ids(v)}`, title: st.money && st.money > 0n ? `Pay ${money(st.money, cur)}` : "Yes, go ahead" }, { actionId: "no", title: "Not now" }],
  };
}

/** One line for each step's result, as the page says it. */
export function doneWords(step: StepId, v: WeekView, cur: Currency = "PAS"): string {
  switch (step) {
    case "enter": return v.session?.phase === "drawn" ? "Done: you're on the list for this week." : `Done: you're in the draw. Entries close ${when(v.session!.closesAt)}.`;
    case "leave": return "Done: you've dropped out.";
    case "close": return "Done: entries are closed.";
    case "draw": return "Done: the draw has run.";
    case "settle": return "Done: the week is settled.";
    case "cancel": return "Done: this week is called off and everyone's fee is ready to collect.";
    case "collect": return `Done: the money is back in your account.`;
    default: return "Done.";
  }
}

/**
 * The events worth a message since last time, oldest first. Each key is posted once.
 * `now` decides the time-based ones (entries closing soon, game day).
 */
export function newPosts(v: WeekView, mem: Memory, now: number, cur: Currency = "PAS"): Post[] {
  const s = v.session;
  if (!s) return [];
  const out: Post[] = [];
  const g = v.game;
  const k = (e: string) => `${s.id}:${e}`;
  const add = (key: string, text: string, alt: string, withActions = true) => {
    if (mem.posted[key]) return;
    out.push({ key, text, alt, actions: withActions ? actionsFor(v) : [] });
  };
  const fee = g.fee > 0n ? `, ${money(g.fee, cur)} a place` : "";

  add(k("opened"), `Week ${s.id} of ${g.title} is open: ${g.capacity} places${fee}. Entries close ${when(s.closesAt)}, and you play ${when(s.startsAt)}${g.place ? ` at ${g.place}` : ""}. Entering early doesn't help: if more people enter than there are places, whoever missed the most weeks goes first, then a draw.`, `${g.title}: entries open`);

  if (s.phase === "open" && now < s.closesAt && s.closesAt - now <= 2 * 3600 && v.myStatus === "none") {
    add(k("closing"), `Entries for ${g.title} close ${inWords(s.closesAt - now)}. ${v.live} entered for ${g.capacity} places.`, "Entries close soon");
  }
  if (s.phase === "sealed" || (s.phase !== "open" && s.drawBlock > 0)) {
    add(k("sealed"), `Entries are closed: ${v.live} for ${g.capacity} places. The hash of Paseo block #${s.drawBlock.toLocaleString("en-GB")} decides the order, so nobody could know it when entries closed.`, "Draw sealed");
  }
  if (s.phase === "drawn" || s.phase === "settled") {
    if (s.drawBlock === 0) add(k("drawn"), `Entries are closed and everyone fits: all ${s.inCount} are in for ${when(s.startsAt)}.`, "Everyone's in");
    else add(k("drawn"), `The draw has run: ${s.inCount} in, ${v.order.filter((e) => e.status === "waiting").length} waiting. Every ticket is on the page, with why each person is where they are.`, "The draw has run");
  }
  // personal: my status changed since the last look
  const was = mem.seen[String(s.id)];
  if (v.mine && was !== v.myStatus && (s.phase === "drawn" || s.phase === "settled")) {
    if (v.myStatus === "in") add(k(`me:in`), was === "waiting" ? `A place opened up: you're in for ${when(s.startsAt)}.` : `You're in for ${when(s.startsAt)}.${v.mine.missesBefore > 0 ? " Missing out last time put you first." : ""}`, "You're in");
    else if (v.myStatus === "waiting") add(k(`me:waiting`), `You're ${ordinal(v.queuePlace)} on the waiting list this time. If anyone drops out, their place comes straight to the first person waiting, and next week you go ahead of anyone who got in.`, "On the waiting list");
  }
  if (v.myStatus === "in" && s.phase === "drawn" && now >= s.startsAt - 3 * 3600 && now < s.startsAt + 2 * 3600) {
    add(k("gameday"), `Game day: ${g.title} ${when(s.startsAt)}${g.place ? ` at ${g.place}` : ""}. Let everyone know if you're on your way.`, "Game day");
  }
  if (s.phase === "settled") add(k("settled"), `${g.title} is settled. Fees for the places played went to the organiser; everyone else's came back to collect.`, "Week settled");
  if (s.phase === "cancelled") add(k("cancelled"), `The organiser called off this week. Everyone's fee is back to collect, and nobody's missed weeks change.`, "Week called off");
  return out;
}

/** The answer to anything typed in the room: where things stand and the buttons that apply. */
export function answer(v: WeekView, text: string, now: number, cur: Currency = "PAS"): Post {
  const t = text.trim().toLowerCase();
  const s = v.session;
  let line: string;
  if (/^(help|\?|what|how)/.test(t)) {
    line = "Fair Shake runs fair sign-ups for this game: enter before entries close, and if there are more people than places, whoever missed the most weeks goes first, then a draw on Paseo nobody can steer. The buttons below are what you can do now.";
  } else if (/fair|why|draw|order|ticket/.test(t)) {
    line = "The order is most weeks missed first, then a ticket worked out from a Paseo block hash that didn't exist when entries closed. Neither the organiser nor anyone else can choose it. Every ticket is on the page.";
  } else {
    line = `${v.headline}. ${v.detail}`;
  }
  if (s && v.next) line += ` ${v.next.label} ${inWords(v.next.at - now)}.`;
  if (v.mine && v.mine.paid > 0n && s && s.phase !== "settled") line += ` You have ${money(v.mine.paid, cur)} held for this week.`;
  return { key: `answer:${now}`, text: line, alt: v.headline, actions: actionsFor(v) };
}

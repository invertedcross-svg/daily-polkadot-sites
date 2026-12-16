// One week of one game, as a person sees it: where it stands, where they stand, and exactly
// what they can do next, in plain words. The page and the chat worker both read this, so the
// two can never disagree about the next step.

import type { EntryView, GameView, SessionView, Status } from "../chain/types.ts";
import { money, type Currency } from "../domain/money.ts";
import { longestWait } from "../domain/draw.ts";

export interface WeekInput {
  game: GameView;
  session: SessionView | null;
  entries: readonly EntryView[];
  me: string | null; // lower-case H160
  now: number;
  block: number;
  credit: bigint; // planck waiting for me to collect
  currency?: Currency;
}

export type StepId = "enter" | "leave" | "close" | "draw" | "settle" | "cancel" | "collect" | "open" | "rollcall";

export interface Step {
  id: StepId;
  title: string; // a button label, verb first
  words: string; // what pressing it does, money and consequences included
  money?: bigint; // planck that leaves the person's account
  quiet?: boolean; // a secondary action
}

export type Mine = "none" | Status;

export interface WeekView {
  game: GameView;
  session: SessionView | null;
  amOrganiser: boolean;
  mine: EntryView | null;
  myStatus: Mine;
  /** 1-based place on the waiting list, when waiting. */
  queuePlace: number;
  /** The draw order: ranked entries first (by rank), then unranked live entries. */
  order: EntryView[];
  live: number; // entries still in the running (entered, in or waiting)
  places: number;
  headline: string;
  detail: string;
  steps: Step[];
  /** When the next thing happens, for a countdown. */
  next: { label: string; at: number } | null;
}

const MIN = 60, HOUR = 3600;

/** "in 2 h 5 min", "in 40 s", "now". */
export function inWords(seconds: number): string {
  if (seconds <= 0) return "now";
  if (seconds < MIN) return `in ${seconds} s`;
  const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / HOUR), m = Math.floor((seconds % HOUR) / MIN);
  if (d > 0) return `in ${d} day${d === 1 ? "" : "s"}${h ? ` ${h} h` : ""}`;
  if (h > 0) return `in ${h} h${m ? ` ${m} min` : ""}`;
  return `in ${m} min`;
}

/** "Tue 18:00" in the viewer's own time zone. */
export function when(t: number, tz?: string): string {
  const d = new Date(t * 1000);
  try {
    return new Intl.DateTimeFormat("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz }).format(d);
  } catch {
    // the chat worker may run where Intl is missing
    const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
    return `${day} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
}

const ACTIVE: readonly Status[] = ["entered", "in", "waiting"];

export function rankedOrder(entries: readonly EntryView[]): EntryView[] {
  const ranked = entries.filter((e) => e.rank > 0).sort((a, b) => a.rank - b.rank);
  const rest = entries.filter((e) => e.rank === 0 && e.status === "entered");
  return [...ranked, ...rest];
}

/** What dropping out does right now, in words. */
export function leaveWords(v: Pick<WeekView, "session" | "mine" | "order" | "game">, now: number, cur: Currency = "PAS"): string {
  const s = v.session, e = v.mine;
  if (!s || !e) return "";
  const fee = money(e.paid, cur);
  if (e.status === "entered") return e.paid > 0n ? `You leave the draw and get your ${fee} back to collect.` : "You leave the draw.";
  if (e.status === "waiting") return e.paid > 0n ? `You leave the waiting list and get your ${fee} back to collect.` : "You leave the waiting list.";
  if (e.status === "in") {
    const next = v.order.find((x) => x.status === "waiting");
    if (next) return `Your place goes to ${next.nick}, first on the waiting list${e.paid > 0n ? `, and your ${fee} comes back to you` : ""}.`;
    if (now < s.cutoff) return `Your place opens up for anyone${e.paid > 0n ? `, and your ${fee} comes back to you` : ""}.`;
    return e.paid > 0n ? `It's past the drop-out time and nobody is waiting, so your ${fee} stays with the organiser for the court.` : "Your place opens up for anyone.";
  }
  return "";
}

export function week(i: WeekInput): WeekView {
  const { game: g, session: s, entries, me, now, block } = i;
  const cur = i.currency ?? "PAS";
  const fee = g.fee;
  const feeWords = fee > 0n ? ` for ${money(fee, cur)}` : "";
  const amOrganiser = !!me && me === g.organiser;
  const mine = me ? entries.find((e) => e.account === me) ?? null : null;
  const myStatus: Mine = mine ? mine.status : "none";
  const order = rankedOrder(entries);
  const live = entries.filter((e) => ACTIVE.includes(e.status)).length;
  const waitingList = order.filter((e) => e.status === "waiting");
  const queuePlace = mine && mine.status === "waiting" ? waitingList.findIndex((e) => e.index === mine.index) + 1 : 0;
  const steps: Step[] = [];
  let headline = "", detail = "", next: WeekView["next"] = null;
  const places = g.capacity;
  const canEnter = myStatus === "none" || myStatus === "left";

  if (i.credit > 0n) steps.push({ id: "collect", title: `Collect ${money(i.credit, cur)}`, words: `Sends the ${money(i.credit, cur)} waiting for you back to your account.` });

  if (!s || s.phase === "settled" || s.phase === "cancelled" || g.live === 0) {
    headline = s?.phase === "cancelled" ? "This week was called off" : s?.phase === "settled" ? "Last week is done" : "No week open yet";
    detail = amOrganiser ? "Open next week when you have the court booked." : "The organiser hasn't opened the next week yet.";
    if (s?.phase === "cancelled") detail = "Everyone's fee came back to them to collect. " + detail;
    if (amOrganiser) steps.push({ id: "open", title: "Open next week", words: "Sets when entries close, the drop-out time and when you play." });
    return { game: g, session: s, amOrganiser, mine, myStatus, queuePlace, order, live, places, headline, detail, steps, next };
  }

  const mayCancel = amOrganiser && now < s.startsAt;
  const cancelStep: Step = { id: "cancel", title: "Call off this week", words: "Everyone's fee comes back to them, and nobody's missed weeks change.", quiet: true };

  if (s.phase === "open") {
    if (now < s.closesAt) {
      headline = `${live} in the draw for ${places} places`;
      detail = live <= places ? `Everyone who enters before entries close gets a place so far.` : `More have entered than there are places, so whoever missed the most weeks goes first and a draw on Paseo decides the rest.`;
      next = { label: "Entries close", at: s.closesAt };
      if (canEnter) steps.push({ id: "enter", title: `Enter${feeWords}`, words: fee > 0n ? `Puts you in this week's draw. ${money(fee, cur)} is held by the Fair Shake contract: it goes to the organiser only if you play, and comes back to you if you don't get a place.` : "Puts you in this week's draw.", money: fee });
      if (myStatus === "entered") steps.push({ id: "leave", title: "Drop out", words: "", quiet: true });
    } else {
      headline = "Entries are closed";
      detail = live <= places ? "Everyone fits, so nobody needs a draw. Closing it puts everyone in." : `${live} entered for ${places} places. Closing it seals the draw to a Paseo block nobody can know yet.`;
      steps.push({ id: "close", title: "Close entries", words: "Anyone can do this. It locks the list and fixes the block whose hash decides the draw." });
    }
  } else if (s.phase === "sealed") {
    headline = "The draw is sealed";
    const blocks = s.drawBlock + 1 - block;
    detail = `The hash of Paseo block #${s.drawBlock.toLocaleString("en-GB")} decides the order. Nobody could know it when entries closed.`;
    if (blocks > 0) next = { label: `Block #${s.drawBlock.toLocaleString("en-GB")}`, at: now + blocks * 6 };
    else steps.push({ id: "draw", title: "Run the draw", words: "Anyone can do this. Paseo works out every ticket from the block hash; nobody can choose the order." });
  } else if (s.phase === "drawn") {
    const waiting = waitingList.length;
    headline = now < s.startsAt ? `${s.inCount} playing${waiting ? `, ${waiting} waiting` : ""}` : "Game on";
    if (myStatus === "in") detail = "You're in.";
    else if (myStatus === "waiting") detail = `You're ${ordinal(queuePlace)} on the waiting list. If someone drops out, their place comes straight to the first person waiting.`;
    else if (myStatus === "forfeited") detail = "You dropped out late, so your fee went to the court.";
    else detail = s.inCount < places ? `${places - s.inCount} place${places - s.inCount === 1 ? "" : "s"} still free.` : "Every place is taken; you can still join the waiting list.";
    if (now < s.startsAt) {
      next = now < s.cutoff && (myStatus === "in") ? { label: "Free drop-out ends", at: s.cutoff } : { label: "Kick-off", at: s.startsAt };
      if (canEnter) steps.push({ id: "enter", title: s.inCount < places ? `Take a place${feeWords}` : `Join the waiting list${feeWords}`, words: s.inCount < places ? `A place is free, so you're straight in.${fee > 0n ? ` ${money(fee, cur)} is held until the game.` : ""}` : `You go to the back of the waiting list.${fee > 0n ? ` ${money(fee, cur)} is held, and comes back if no place opens.` : ""}`, money: fee });
      if (myStatus === "in" || myStatus === "waiting") steps.push({ id: "leave", title: myStatus === "in" ? "Can't make it" : "Leave the waiting list", words: "", quiet: myStatus === "waiting" });
    } else {
      steps.push({ id: "settle", title: "Settle the week", words: "Anyone can do this. Fees for the places played go to the organiser; everyone else gets theirs back." });
    }
    if (myStatus === "in" && now >= s.startsAt - 3 * HOUR && now < s.startsAt + 2 * HOUR) {
      // On game day the everyday act is saying you're coming, so it leads; dropping out comes second.
      steps.unshift({ id: "rollcall", title: "Say if you're on your way", words: "Tells the others if you're on your way, running late, here, or can't make it after all." });
    }
  }
  for (const st of steps) if (st.id === "leave") st.words = leaveWords({ session: s, mine, order, game: g }, now, cur);
  if (mayCancel) steps.push(cancelStep);
  return { game: g, session: s, amOrganiser, mine, myStatus, queuePlace, order, live, places, headline, detail, steps, next };
}

export const ordinal = (n: number): string => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
};

/** The fairness promise in a sentence, for the people who enter every week. */
export function promise(regulars: number, places: number): string {
  if (regulars <= places) return "Everyone who comes every week gets a place every week.";
  const w = longestWait(regulars, places);
  return `With ${regulars} regulars for ${places} places, nobody misses more than ${w} week${w === 1 ? "" : "s"} in a row.`;
}

// What a fund's room in Chats says and offers, worked out from the same Fund the page reads.
// Pure functions only: bot.ts feeds in what it read from Paseo and posts what comes out.
//
// Rules for the room (RECIPE.md section 4c; the UX rules of Shawntabrizi/polkadot-chat-agents, MIT):
// post each change that alters someone's next move once, in plain words; every next step is a
// numbered option (Android build 1100 draws text only); the signature that pays money out gets a
// confirm step with the amount and the payee; a typed message always gets a short answer.

import { curatorCan, left, openRequests, stateWords, type Fund, type Request } from "../domain/fund.ts";
import { dollars } from "../domain/money.ts";
import { firstName, type Names } from "../domain/names.ts";

export interface Option { actionId: string; title: string }
export interface Post { key: string; text: string; alt: string; actions: Option[] }

/** What the worker remembers between restarts. */
export interface Memory {
  rooms: Record<string, string>; // fund address -> roomId
  posted: Record<string, number>; // event key -> when it was posted
}
export const emptyMemory = (): Memory => ({ rooms: {}, posted: {} });

export const roomSource = (fund: string) => `open-books/fund/${fund.toLowerCase()}`;
export const roomName = (f: Fund) => f.info.name.slice(0, 60);

export type Parsed =
  | { kind: "sign" | "refuse"; id: number; stamp: number; confirmed: boolean }
  | { kind: "page"; id: number | null }
  | { kind: "status" }
  | { kind: "dismiss" };

/** Option ids carry the request and how many marks it had, so an old option can't act on a newer state. */
export function parseAction(id: string): Parsed | null {
  if (id === "no") return { kind: "dismiss" };
  if (id === "status") return { kind: "status" };
  const p = id.split(":");
  const int = (s: string | undefined) => (s !== undefined && /^\d{1,9}$/.test(s) ? Number(s) : NaN);
  if (p[0] === "page") {
    if (p.length === 1) return { kind: "page", id: null };
    return p.length === 2 && Number.isInteger(int(p[1])) ? { kind: "page", id: int(p[1]) } : null;
  }
  const confirmed = p[0] === "ok";
  const r = confirmed ? p.slice(1) : p;
  if (r.length !== 3 || (r[0] !== "sign" && r[0] !== "refuse")) return null;
  const [i, st] = [int(r[1]), int(r[2])];
  if (!Number.isInteger(i) || !Number.isInteger(st)) return null;
  return { kind: r[0], id: i, stamp: st, confirmed };
}

export const stampOf = (r: Request) => r.signatures + r.refusals;

const lineName = (f: Fund, r: Request) => f.lines[r.line]?.name ?? `line ${r.line + 1}`;
const leftWords = (f: Fund, i: number) => {
  const l = f.lines[i];
  return `${dollars(left(l))} of ${dollars(l.approved)} left`;
};

/** "Kemi asks for $400 from Workshops ($2,600 of $6,000 left) for: ..." */
export function askLine(f: Fund, r: Request, me: string | null, names: Names): string {
  const who = firstName(r.payee, me, names);
  const verb = who === "You" ? "ask" : "asks";
  const base = `${who} ${verb} for ${dollars(r.amount)} from ${lineName(f, r)} (${leftWords(f, r.line)} after this). For: ${r.purpose}`;
  return base;
}

/** Why this request needs the signatures it does, in a sentence. */
export function needWords(f: Fund, r: Request): string {
  const n = f.info.curators.length;
  if (r.payeeIsCurator) return `A curator is being paid, so ${r.needed} of the other ${n - 1} curators have to sign.`;
  if (r.needed === n) return `The Polkadot app hasn't verified the person asking, so all ${n} curators have to sign.`;
  return `${r.needed} of ${n} curators have to sign.`;
}

/** The options a curator gets on a request. */
export function optionsFor(f: Fund, r: Request, me: string | null, now: number): Option[] {
  const out: Option[] = [];
  if (me) {
    const can = curatorCan(f, r, me, now);
    if (can.sign) out.push({ actionId: `sign:${r.id}:${stampOf(r)}`, title: r.signatures + 1 >= r.needed ? `Sign and pay ${dollars(r.amount)}` : "Sign" });
  }
  out.push({ actionId: `page:${r.id}`, title: "Read it on the page" });
  if (me && curatorCan(f, r, me, now).refuse) out.push({ actionId: `refuse:${r.id}:${stampOf(r)}`, title: "Say no" });
  return out;
}

/** Everything new since the room last spoke, oldest first. */
export function newPosts(f: Fund, mem: Memory, me: string | null, now: number, names: Names = {}): Post[] {
  const out: Post[] = [];
  const isCurator = !!me && f.info.curators.includes(me);
  const fresh = (key: string) => !mem.posted[key];
  for (const r of f.requests) {
    const mine = !!me && r.payee === me;
    if (!isCurator && !mine) continue;
    if (r.state === "open" && now <= r.expiresAt) {
      const key = `${f.info.address}:r${r.id}:asked`;
      if (fresh(key)) {
        const ask = askLine(f, r, me, names);
        const tail = mine ? `It's waiting for ${r.needed - r.signatures} more signature${r.needed - r.signatures === 1 ? "" : "s"}. I'll tell you when it's paid.` : `${stateWords(r, now)}. ${needWords(f, r)}`;
        out.push({ key, text: `${ask}\n\n${tail}`, alt: ask, actions: mine ? [] : optionsFor(f, r, me, now) });
      }
      continue;
    }
    const key = `${f.info.address}:r${r.id}:${r.state}`;
    if (!fresh(key) || r.state === "open") continue;
    const who = firstName(r.payee, me, names);
    const text =
      r.state === "paid" ? `Paid: ${dollars(r.amount)} to ${who === "You" ? "you" : who} from ${lineName(f, r)}. ${lineName(f, r)} has ${leftWords(f, r.line)}.`
      : r.state === "refused" ? `Turned down: ${who === "You" ? "your" : `${who}'s`} request for ${dollars(r.amount)} from ${lineName(f, r)}. The money is back on the line.`
      : r.state === "withdrawn" ? `Withdrawn: ${who === "You" ? "your" : `${who}'s`} request for ${dollars(r.amount)} from ${lineName(f, r)}.`
      : `Expired unsigned: ${who === "You" ? "your" : `${who}'s`} request for ${dollars(r.amount)} from ${lineName(f, r)}. The money is back on the line.`;
    out.push({ key, text, alt: text, actions: [] });
  }
  return out;
}

/** The confirm step before the signature that pays money out. */
export function confirmSign(f: Fund, r: Request, me: string | null, names: Names): Post {
  const who = firstName(r.payee, me, names);
  const text = `Your signature is the last one needed, so it pays ${dollars(r.amount)} in CASH from the fund to ${who} now, from ${lineName(f, r)}. This can't be undone.`;
  return { key: "confirm", text, alt: text, actions: [{ actionId: `ok:sign:${r.id}:${stampOf(r)}`, title: `Pay ${dollars(r.amount)}` }, { actionId: "no", title: "Not now" }] };
}

/** The confirm step before saying no. */
export function confirmRefuse(f: Fund, r: Request, me: string | null, names: Names): Post {
  const who = firstName(r.payee, me, names);
  const text = `Say no to ${who === "You" ? "your" : `${who}'s`} request for ${dollars(r.amount)}? Other curators can still sign unless too many say no.`;
  return { key: "confirm", text, alt: text, actions: [{ actionId: `ok:refuse:${r.id}:${stampOf(r)}`, title: "Say no" }, { actionId: "no", title: "Not now" }] };
}

/** A short answer to anything typed, with what this person can do now. */
export function answer(f: Fund, me: string | null, now: number, names: Names = {}): Post {
  const waiting = openRequests(f, now).filter((r) => !!me && curatorCan(f, r, me, now).sign);
  const sum = f.lines.reduce((a, l) => a + left(l), 0n);
  const head = `${f.info.name}: ${dollars(sum)} of ${dollars(f.info.approvedTotal)} left across ${f.lines.length} lines.`;
  if (!waiting.length) {
    const open = openRequests(f, now).length;
    const text = `${head} ${open ? `${open} request${open === 1 ? " is" : "s are"} open, and none needs your signature.` : "Nothing is waiting for a signature."}`;
    return { key: "answer", text, alt: head, actions: [{ actionId: "page", title: "Open the fund" }] };
  }
  const r = waiting[0];
  const text = `${head} ${waiting.length === 1 ? "One request needs" : `${waiting.length} requests need`} your signature. The oldest: ${askLine(f, r, me, names)}`;
  return { key: "answer", text, alt: head, actions: optionsFor(f, r, me, now) };
}

/** What the room says once a signature or a no went through. */
export function doneWords(f: Fund, r: Request, kind: "sign" | "refuse", me: string | null, names: Names): string {
  const who = firstName(r.payee, me, names);
  if (r.state === "paid") return `Paid ${dollars(r.amount)} to ${who}. ${lineName(f, r)} has ${leftWords(f, r.line)}.`;
  if (kind === "refuse") return r.state === "refused" ? "Done. The request is turned down and the money is back on the line." : `Done, you said no. It stays open with ${r.signatures} of ${r.needed} signatures.`;
  return `Signed. ${r.signatures} of ${r.needed} signatures, ${r.needed - r.signatures} more to pay.`;
}

export const optionsText = (text: string, actions: Option[]) =>
  [text, actions.length ? "Reply with a number:\n" + actions.map((a, i) => `${i + 1}. ${a.title}`).join("\n") : ""].filter(Boolean).join("\n\n");

/** Which offered option a typed reply picks: "2", "2.", "sign", "Say no". */
export function pick(typed: string, actions: Option[]): Option | null {
  const t = typed.trim().toLowerCase().replace(/[.)!]+$/, "");
  if (/^\d{1,2}$/.test(t)) return actions[Number(t) - 1] ?? null;
  if (t.length < 3) return null;
  return actions.find((a) => a.title.toLowerCase() === t) ?? actions.find((a) => a.title.toLowerCase().startsWith(t)) ?? null;
}

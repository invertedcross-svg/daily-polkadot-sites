// What the chat says and offers. It works out the room afresh from the contract and from the names
// on this phone, every 15 seconds and before every answer, so it never holds a state of its own.

import type { Failure } from "../chain/errors.ts";
import { acceptCall, answerCall, backCall, claimCall, decideCall, fineCall, lockCall, readMine, readUsed, type Mine } from "../chain/deposits.ts";
import type { Contract } from "../chain/ports.ts";
import { formatCash, parseCash } from "../domain/cash.ts";
import { ANSWER, LONGEST, NOBODY, dueAt, roleOf, stageOf, type Role, type Stage } from "../domain/deposit.ts";
import { NAME_MAX, THING_MAX, lendHash, openShort, readLend, sealShort, termsOf, tidy } from "../domain/link.ts";
import { asAgreed, capital, money, namesOf, type Names } from "../domain/say.ts";
import { inline, readWhen } from "../domain/when.ts";
import { APP_URL, LABEL } from "../site.ts";
import { keyOf, type Book } from "../state/book.ts";
import type { World } from "../state/world.ts";
import type { Happening, Reply, RoomView, Script, Words } from "./bot.ts";
import type { Option } from "./text.ts";

/** The product's one room. Registered first, because "Proceed in chat" opens the first room it finds. */
export const HOME: { source: string; name: string; acts: boolean } = { source: `${LABEL}/home`, name: "Comes Back", acts: true };

export interface Status { signedIn: boolean; account: boolean; rooms: number; problem: string | null; build: string; app: string }
export const homeWords = {
  hello: "I tell you when a deposit moves.",
  updated: (build: string) => `Updated, build ${build}.`,
  status: (s: Status) => `${s.signedIn ? "Signed in" : s.account ? "Reading only" : "No account yet"}. Build ${s.build}, ${s.app}.${s.problem ? ` Last problem: ${s.problem}` : ""}`,
};

const signIn = "Open the page and sign in first.";
const failed: Partial<Record<Failure["code"], string>> = {
  "no-account": signIn,
  "not-allowed": "The app wasn’t allowed to send.",
  declined: "You turned it down.",
  timeout: "The network took too long.",
  reverted: "That has moved on.",
  "cash-short": "There isn’t enough in the app.",
  "fees-short": "There isn’t enough for the network’s fee.",
};
const words: Words = {
  ask: "Reply with a number:",
  yes: "Yes",
  no: "No",
  dropped: "Nothing sent.",
  sending: "Say yes in the app.",
  expired: "That’s no longer open.",
  busy: "One moment.",
  offline: "I can’t reach the network.",
  noAccount: signIn,
  failure: (f, sent) => `${failed[f.code] ?? "The network turned it down."} ${sent === "unknown" ? "It may still go through. Look first." : "Nothing moved."}`,
};

interface Seen extends Mine { role: Role; stage: Stage; n: Names; words: string | null; agreed: boolean }
const DAY = 86400;
/** How long before the money goes back the lender hears of it for the last time. */
const LAST = 3 * 3600;
/** What a chat needs to start a loan: the same links and names the page makes. */
export type Desk = Pick<World, "link" | "name" | "open">;
const start = "Lend something: “lend the drill to Noor 100 Sunday 6 pm”.";
const how = "Type a sum and why, like “40 broken ramp”.";

/** What happened to one loan that this person should hear, and what they can do about it. */
function tell(s: Seen, now: number): { events: Happening[]; options: Option[] } {
  const { id, loan: l, role, stage, n } = s;
  const all = money(l.amount), sum = money(l.claim), rest = l.amount - l.claim;
  const when = inline(dueAt(l), now);
  const events: Happening[] = [];
  const say = (key: string, text: string, notify = true) => { events.push({ key: `${id} ${key}`, text, catchUp: true, ...(notify ? { notify: `Comes Back: ${text}` } : {}) }); };
  const did = l.offer > 0n ? `offers ${money(l.offer)}` : "says no";
  const wrong = s.words ? ` “${s.words}”` : "";
  const see = `\nSee it: ${APP_URL}#loan=${id}`;
  if (role === "lender") {
    if (stage === "held") say("held", `${capital(n.borrower)} put down ${all} for ${n.thing}. It goes back ${when}.${s.agreed ? "" : " Not what your link said: don’t hand it over."}`);
    if (stage === "held" && now > l.backAt - LAST && l.backAt - l.lockedAt > LAST) say("last", `${capital(n.thing)}: ${all} goes back ${when}. After that you can’t ask for any of it.`);
    else if (stage === "held" && now > l.backAt - DAY && l.backAt - l.lockedAt > DAY) say("soon", `${capital(n.thing)}: ${all} goes back ${when}. Anything wrong?`);
    if (stage === "open") say(`offer ${l.offer}`, `${capital(n.borrower)} ${did} to your ${sum} for ${n.thing}. ${l.decider === NOBODY ? `Or it all goes back ${when}.` : `Or wait for ${n.decider}.`}`);
    if (stage === "done" && l.claim > 0n) say("done", `${capital(n.thing)}: ${l.paid > 0n ? `${money(l.paid)} is yours.` : `all back with ${n.borrower}.`}`);
  } else if (role === "borrower") {
    if (stage === "held") say("held", `${all} is down for ${n.thing}. It’s yours again ${when}.`, false);
    if (stage === "asked") say("asked", `${capital(n.lender)} asks for ${sum} for ${n.thing}.${wrong}${rest > 0n ? ` The other ${money(rest)} is back with you.` : ""} ${l.decider === NOBODY ? `No answer? It’s all yours ${when}.` : `If you can’t agree, ${n.decider} decides.`}${see}`);
    if (stage === "due") say(`due ${dueAt(l)}`, `${money(l.claim > 0n ? l.claim : l.amount)} for ${n.thing} is yours again.`);
    if (stage === "done") say("done", `${capital(n.thing)}: ${l.paid > 0n ? `${money(l.paid)} went to ${n.lender}, the rest is home.` : `your ${all} is home.`}`);
  } else if (role === "decider") {
    if (stage === "held") say("named", `${capital(n.lender)} named you to settle it, if a loan goes wrong.`, false);
    if (stage === "open" || (stage === "asked" && now >= l.claimedAt + ANSWER)) say("judge", `${capital(n.lender)} asks for ${sum}.${wrong} ${stage === "open" ? `${capital(n.borrower)} ${did}` : `${capital(n.borrower)} hasn’t answered`}. What should ${n.lender} get? Type a sum by ${when}. It’s final.${see}`);
  }
  const options: Option[] = [];
  const offer = (what: string, title: string) => { options.push({ id: `${what} ${id}`, title }); };
  if (role === "lender" && stage === "held") { offer("fine", `${capital(n.thing)} is fine`); offer("wrong", `Something’s wrong with ${n.thing}`); }
  if (role === "lender" && stage === "open" && l.offer > 0n) offer("accept", `Take the ${money(l.offer)}`);
  if (role === "borrower" && (stage === "asked" || stage === "open")) { offer("pay", `Pay ${sum}`); if (stage === "asked") offer("no", "Pay nothing"); }
  if (stage === "due" && (role === "borrower" || role === "lender")) offer("back", role === "borrower" ? `Take my ${money(l.claim > 0n ? l.claim : l.amount)} back` : `Send ${n.borrower} the ${money(l.claim > 0n ? l.claim : l.amount)}`);
  return { events, options };
}

/** `book` gives the names and links kept on this phone, `desk` makes new ones. */
export function makeScript(book: () => Promise<Book>, desk: Desk): Script {
  const see = async (c: Contract, me: string): Promise<{ seen: Seen[]; b: Book }> => {
    const [b, mine] = await Promise.all([book(), readMine(c)]);
    return { b, seen: mine.map(({ id, loan }) => { const key = keyOf(b, loan); return { id, loan, role: roleOf(loan, me), stage: stageOf(loan, c.now()), n: namesOf(b, loan), agreed: asAgreed(b, loan), words: key && loan.claim > 0n ? openShort(loan.note, key) : null }; }) };
  };
  const act = (s: Seen, what: string): Reply => {
    const { id, loan: l, n } = s;
    const home = l.claim > 0n ? l.claim : l.amount;
    const tells = `${id} done`;
    switch (what) {
      case "fine": return { call: fineCall(id), review: `Send ${n.borrower} ${money(l.amount)} back now? You can’t claim after.`, done: `Done. ${money(l.amount)} is home with ${n.borrower}.`, tells };
      case "wrong": return { say: `${how} With a photo: ${APP_URL}#loan=${id}` };
      case "accept": return { call: acceptCall(id, l.offer), review: `Take ${money(l.offer)} and end it?`, done: `${money(l.offer)} is yours.`, tells };
      case "pay": return { call: answerCall(id, l.claim), review: `Pay ${n.lender} ${money(l.claim)}? That ends it.`, done: `Paid. ${n.lender} has ${money(l.claim)}.`, tells };
      case "no": return { call: answerCall(id, 0n), review: `Tell ${n.lender} no?`, done: l.decider === NOBODY ? `Said. It’s yours again ${inline(dueAt(l), l.claimedAt)}.` : `Said. ${n.decider} decides.` };
      default: return { call: backCall(id), review: `Send ${money(home)} home?`, done: `${money(home)} is home.`, tells };
    }
  };
  /** "lend the drill to Noor 100 Sunday 6 pm": the borrower's link, to send on. */
  const lend = async (b: Book, now: number, m: RegExpExecArray): Promise<Reply> => {
    const [thing, to] = [tidy(m[1]!, THING_MAX), tidy(m[2]!, NAME_MAX)], amount = parseCash(m[3]!.replace(/[.,]$/, "")), backAt = readWhen(m[4]!, now);
    if (!thing || !to || !amount || backAt === null || backAt - now > LONGEST) return { say: start };
    const judge = b.judges.find((j) => j.address) ?? null;
    const k = await desk.link({ thing, to, amount, backAt, judge }, (await desk.name()) || "A friend", null);
    return { say: k ? `Send this to ${to}. Nothing starts until the ${money(amount)} is down. ${judge ? `If you can’t agree, ${judge.name} decides.` : `If ${to} doesn’t agree to pay, it all goes back.`}\n${APP_URL}${lendHash(k.offer, k.key)}` : signIn };
  };
  /** A link pasted into the chat: the borrower puts the money down here. */
  const join = async (c: Contract, me: string, hash: string): Promise<Reply> => {
    const r = readLend(hash);
    if (!r || r === "bad") return { say: "Part of this link is missing." };
    const { offer: o } = r, sum = money(o.amount), day = inline(o.backAt, c.now());
    if (o.lender === me) return { say: `That’s your own link. Send it to ${o.to}.` };
    if (o.backAt <= c.now()) return { say: `This link ran out ${day}.` };
    if (await readUsed(c, o.lender, termsOf(o))) return { say: "Someone already used this link." };
    await desk.open(hash);
    return { call: lockCall({ lender: o.lender, decider: o.decider, amount: o.amount, backAt: o.backAt, terms: termsOf(o) }), review: `Put ${sum} down for ${o.thing}? A contract holds it, not ${o.from}. It’s yours again ${day}. Damage is paid if you agree${o.decider === NOBODY ? "" : ` or ${o.judge} decides`}.`, done: "It’s down." };
  };
  /** "40 broken light": a sum, and the words after it. It goes to the loan that is waiting for a sum. */
  const typed = (seen: Seen[], b: Book, now: number, text: string): Reply => {
    const m = /^\s*\$?\s*([\d.,]+)\s*(?:for\b)?\s*(.*)$/is.exec(text);
    const sum = m ? parseCash(m[1]!.replace(/[.,]$/, "")) : null;
    const judge = seen.find((s) => s.role === "decider" && (s.stage === "open" || (s.stage === "asked" && now >= s.loan.claimedAt + ANSWER)));
    const asked = seen.find((s) => s.role === "borrower" && (s.stage === "asked" || s.stage === "open"));
    const held = seen.filter((s) => s.role === "lender" && s.stage === "held");
    if (sum === null) {
      const about = judge ?? asked;
      if (about) return { say: `${about.words ? `${capital(about.n.lender)} says: “${about.words}”` : `See what ${about.n.lender} says: ${APP_URL}#loan=${about.id}`} Type what’s fair, from $0 to ${money(about.loan.claim)}.` };
      return { say: held.length ? how : start };
    }
    const over = (most: bigint): Reply => ({ say: `The most is ${money(most)}.` });
    if (judge) {
      const { id, loan: l, n } = judge;
      return sum > l.claim ? over(l.claim) : { call: decideCall(id, sum), review: `${capital(n.lender)} gets ${money(sum)}, ${n.borrower} gets ${money(l.claim - sum)}. Final?`, done: "Settled." };
    }
    if (asked) {
      const { id, loan: l, n } = asked;
      if (sum >= l.claim) return sum > l.claim ? over(l.claim) : act(asked, "pay");
      return { call: answerCall(id, sum), review: `Offer ${n.lender} ${money(sum)} of the ${money(l.claim)}?`, done: `Offered. ${n.lender} can take it${l.decider === NOBODY ? "." : `, or ${n.decider} decides.`}` };
    }
    const rest = m![2]!.trim();
    const said = rest.toLowerCase();
    const one = held.length === 1 ? held[0] : held.find((s) => said.includes(s.n.thing.toLowerCase().replace(/^the /, "")));
    if (!one) return { say: held.length ? `Which one? “${formatCash(sum)} ${held[0]!.n.thing.replace(/^the /, "")}, broken ramp”.` : start };
    if (sum > one.loan.amount) return over(one.loan.amount);
    if (sum === 0n || rest === "") return act(one, "wrong");
    const key = keyOf(b, one.loan);
    const note = key ? sealShort(rest, key) : null;
    if (!note) return { say: `Use the page for this one: ${APP_URL}#loan=${one.id}` };
    const back = one.loan.amount - sum;
    return { call: claimCall(one.id, sum, note), review: `Ask ${one.n.borrower} for ${money(sum)}: “${rest}”?${back > 0n ? ` The other ${money(back)} goes back now.` : ""}`, done: `Asked.` };
  };

  return {
    words,
    async look(c, me): Promise<RoomView[]> {
      const { seen } = await see(c, me);
      const told = seen.map((s) => tell(s, c.now())).reverse(); // the oldest first, as a chat reads
      const live = told.flatMap((t) => t.options);
      return [{ source: HOME.source, name: HOME.name, events: told.flatMap((t) => t.events), options: live.slice(-6) }];
    },
    async act(c, me, _room, option) {
      const [what, id] = option.id.split(" ");
      const s = (await see(c, me)).seen.find((x) => x.id === Number(id));
      return s ? act(s, what!) : { say: words.expired };
    },
    async read(c, me, _room, text) {
      const link = /#lend=[\w.-]+/.exec(text)?.[0];
      if (link) return join(c, me, link);
      const { seen, b } = await see(c, me);
      const loan = /^\s*lend\s+(.+?)\s+to\s+(.+?)[\s,]+(?:for\s+)?\$?(\d[\d.,]*)[\s,]*(?:until\s+|by\s+|on\s+)?(.*)$/is.exec(text);
      if (loan) return lend(b, c.now(), loan);
      if (/^\s*lend\b/i.test(text)) return { say: start };
      return typed(seen, b, c.now(), text);
    },
  };
}

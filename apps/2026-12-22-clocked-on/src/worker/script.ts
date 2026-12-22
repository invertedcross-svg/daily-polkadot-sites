// What the chat says and offers. One room holds everything: her shift, the stub, and a coworker's
// question. A line she types is written as typed, so "no lunch" is all it takes.

import type { Answer } from "../chain/backup.ts";
import { readLog, writeCall, type Log } from "../chain/log.ts";
import type { Contract, KV } from "../chain/ports.ts";
import { dateIn, lastPeriod, midnight } from "../domain/days.ts";
import { check, parseHours, type Period } from "../domain/payday.ts";
import type { Account } from "../domain/yes.ts";
import { canAdd, current, isLunch, open, owed, shifts, worked, type Kind, type Shift } from "../domain/shifts.ts";
import { LABEL } from "../site.ts";
import type { Backup } from "../state/backup.ts";
import { afterLine, type Bell } from "../state/reminder.ts";
import { BELL, clockIn, day, failed, LABELS, spoken, total } from "../words.ts";
import type { Happening, Reply, RoomView, Script, Words } from "./bot.ts";
import type { Option } from "./text.ts";

/** The product's room. Registered first, because "Proceed in chat" opens the first room it finds. */
export const HOME = { source: `${LABEL}/home`, name: "Clocked On" };

export interface Status { signedIn: boolean; account: boolean; problem: string | null; build: string; app: string }
/** The line a bug report needs. It goes out when someone types "status". */
export const status = (s: Status) => `${s.signedIn ? "Signed in" : s.account ? "Reading only" : "Signed out"}. Build ${s.build}, ${s.app}.${s.problem ? ` Last problem: ${s.problem}` : ""}`;

const HELP = "Say “in” when you start, “no lunch” if you work through it, and “out” when you’re done.";

const words: Words = {
  ask: "Reply with a number:",
  yes: "Yes",
  no: "No",
  dropped: "OK. Nothing was sent.",
  sending: "Sending. Say yes if the app asks.",
  landed: "Got it.",
  expired: "That’s already done.",
  busy: "Still sending the last one.",
  offline: "I can’t reach your log. Try again in a minute.",
  noAccount: "You’re signed out. Open Clocked On and tap once.",
  failure: (f, sent) => failed(f, sent),
};

export interface Desk {
  kv: KV;
  backup: Backup;
  secret(): Promise<Uint8Array>;
  seed(): Promise<Uint8Array>;
  /** The signed-in account, for a yes that says more than a typed name. Null when there is none. */
  account(): Account | null;
  bell: Bell;
  /** Her zone, or undefined for the phone's own. */
  zone?: string;
  /** Opens a screen of the page. */
  openPage(hash: string): Promise<unknown>;
}

/** What a typed message means, or null. "no lunch 12:30" is a late one. */
export function parse(text: string): { kind: Kind; at: { h: number; m: number } | null } | null {
  const t = text.toLowerCase().replace(/[\u2019']/g, "").replace(/[^a-z0-9: ]+/g, " ").replace(/\s+/g, " ").trim();
  const m = /^(?:clock(?:ed)? )?(in|out|no lunch|nolunch|missed lunch|got lunch|had lunch)(?: (?:at |about )?(\d{1,2}):(\d{2}) ?(am|pm)?)?$/.exec(t);
  if (!m) return null;
  const kind: Kind = m[1] === "in" || m[1] === "out" ? m[1] : /^(no|missed)/.test(m[1]!) ? "no-lunch" : "got-lunch";
  if (m[2] === undefined) return { kind, at: null };
  let h = Number(m[2]);
  const min = Number(m[3]);
  if (h > 23 || min > 59 || !isLunch(kind)) return null;
  // Nobody says "am" or "pm" about lunch: one to six o'clock is the afternoon.
  if (m[4] === "pm" ? h < 12 : !m[4] && h >= 1 && h <= 6) h += 12;
  if (m[4] === "am" && h === 12) h = 0;
  return { kind, at: { h, m: min } };
}

export function makeScript(d: Desk): Script {
  const says = clockIn(d.zone);
  let log: Log | null = null;
  const read = async (contract: Contract): Promise<Log> => {
    log = await readLog(contract, await d.secret(), log?.who === contract.me() ? log.sealed : []);
    return log;
  };
  const period = async (now: number): Promise<Period> => (await d.kv.get<Period>("period")) ?? lastPeriod(now, d.zone);
  const paid = async () => (await d.kv.get<number>("paid")) ?? 480;
  const first = (name: string) => name.split(" ")[0]!;
  const view = async (contract: Contract) => {
    const l = await read(contract);
    const yes: Answer | null = l.who ? await d.backup.waiting(l.who, l.lines, l.sealed) : null;
    const all: Shift[] = shifts(l.lines).map((s) => (yes && s.lunch?.index === yes.index && !s.backed ? { ...s, backed: yes.yes } : s));
    return { l, yes, all, now: contract.now(), shift: current(all, contract.now()) };
  };

  async function writeLine(contract: Contract, kind: Kind, about: number | null): Promise<Reply> {
    const { l, yes, all, now } = await view(contract);
    if (l.shut > 0 && l.lines.length === 0) return { say: "This log is from your other phone. Open Clocked On to enter its password." };
    if (about !== null ? !canAdd(l.lines, about, now) : !open(all, now).includes(kind)) {
      return { say: about !== null && about > now ? "That’s still to come. Say an earlier time." : about !== null ? "That day already has its lunch." : kind === "in" ? "You’re already in." : current(all, now) ? "Lunch is already logged. If that’s wrong, change it in Clocked On." : "You’re not in yet. Say “in” first." };
    }
    return {
      call: writeCall(l.sealed.length, { kind, about, yes: yes?.yes ?? null }, l.who!, await d.secret()),
      done: async () => {
        if (yes) await d.kv.set("yes", null);
        if (about === null) void afterLine(d.kv, d.bell, kind, now, -new Date(now * 1000).getTimezoneOffset(), BELL).catch(() => undefined);
        const after = await view(contract);
        const at = says.time(after.l.lines.at(-1)!.at);
        const hours = spoken(owed(after.all));
        if (about !== null) return `${LABELS[kind]} about ${says.time(about)}, marked late. ${kind === "no-lunch" ? `That’s ${hours} of lunches worked.` : ""}`.trim();
        if (kind === "in") return `Got it. In at ${at}, and nobody can change that.`;
        if (kind === "out") return `Out at ${at}, and nobody can change that.`;
        return kind === "no-lunch" ? `No lunch at ${at}. That’s ${hours} of lunches worked.` : `Got lunch at ${at}.`;
      },
    };
  }

  async function payday(contract: Contract, stub: number | null): Promise<Reply> {
    const { all, now } = await view(contract);
    const p = await period(now);
    const c = check(all, p, await paid(), stub);
    const dates = day(says, p.start, p.end);
    if (c.shifts.length === 0) return { say: `No shifts from ${dates}.` };
    if (stub === null) return { say: `Your log says ${total(c.log)} for ${dates}. What does the stub say? Type “stub 80”.` };
    await d.kv.set("period", p);
    await d.kv.set("stub", total(stub).replace(/\u00a0h\u00a0?/, ":").replace(/:$/, ""));
    return { say: c.missing ? `${dates}: ${total(c.missing)} missing. This stub leaves out ${c.lunches} ${c.lunches === 1 ? "lunch" : "lunches"} you worked. Wrong dates? Fix them in Clocked On.` : `${dates}: it adds up.` };
  }

  return {
    words,
    async look(contract): Promise<RoomView[]> {
      const { l, yes, shift, all, now } = await view(contract);
      const incoming = await d.backup.incoming();
      const question = incoming && !incoming.answered ? incoming : null;
      const pair = await d.backup.pair();
      const asked = await d.kv.get<{ index?: number }>("asked");
      const events: Happening[] = [{ key: "hello", text: HELP, catchUp: true }];
      if (shift && !shift.lunch && now - shift.at > 6 * 3600) events.push({ key: `lunch ${shift.in!.index}`, text: "Did you get your lunch?", catchUp: true });
      if (yes) events.push({ key: `yes ${yes.index}`, text: `${yes.yes.name} backs it up: no lunch on ${says.day(all.find((s) => s.lunch?.index === yes.index)!.at)}.`, catchUp: true });
      if (question) {
        const text = `${question.ask.name}: “I worked through lunch.” ${says.day(question.ask.at)}, ${says.time(question.ask.at)}. Did you see it? You can’t undo a yes. Payroll may see your name.`;
        events.push({ key: `ask ${question.ask.print}`, text, catchUp: true, notify: `Clocked On: ${question.ask.name} wants you to back up a lunch.` });
      }
      const options: Option[] = [
        ...(question ? [{ id: "yes", title: "Yes, I saw it" }, { id: "pass", title: "Say nothing" }] : []),
        // A question is answered on its own; "in" still works when he types it.
        ...(question || (l.shut > 0 && l.lines.length === 0) ? [] : open(all, now).map((k) => ({ id: k, title: { in: "In", out: "Out", "no-lunch": "No lunch", "got-lunch": "Got lunch" }[k] }))),
        ...(shift && worked(shift) && !shift.backed && pair?.name && asked?.index !== shift.lunch!.index ? [{ id: "ask", title: `Ask ${first(pair.name)}` }] : []),
        ...(all.length ? [{ id: "payday", title: "Check a pay stub" }] : []),
        ...((await d.kv.get<string>("stub")) ? [{ id: "send", title: "Make a payroll link" }] : []),
      ];
      return [{ ...HOME, events, options }];
    },

    async act(contract, me, _room, option): Promise<Reply> {
      if (option.id === "payday") return payday(contract, null);
      if (option.id === "send") { await d.openPage("#payday"); return { say: "Clocked On is open at your stub. Make the link there." }; }
      if (option.id === "ask") {
        const { l, shift } = await view(contract);
        const lunch = shift?.lunch;
        const name = await d.kv.get<string>("name");
        if (!lunch || !name) { await d.openPage(""); return { say: "Open Clocked On to ask." }; }
        const r = await d.backup.ask({ who: me, index: lunch.index, print: l.sealed[lunch.index]!.print }, lunch.about ?? lunch.at, name);
        return { say: r.reached ? `Asked ${r.name}.` : "That didn’t send. Open Clocked On for a link." };
      }
      if (option.id === "yes" || option.id === "pass") {
        const i = await d.backup.incoming();
        if (!i || i.answered) return { say: words.expired };
        if (option.id === "pass") { await d.backup.pass(i); return { say: words.dropped }; }
        const name = await d.kv.get<string>("name");
        if (!name) { await d.openPage(""); return { say: "Open Clocked On to add your name." }; }
        const account = d.account();
        const sent = await d.backup.answer(i, name, account ?? (await d.seed()));
        if (!sent) return { say: "That wasn’t signed, so nothing was sent." };
        // "In" is the next thing on offer, so say what it is for.
        const fresh = (await view(contract)).all.length === 0;
        return { say: sent.reached ? `${i.ask.name} has your yes.${fresh ? " Do you lose lunches too? Say “in” at your next shift." : ""}` : "Your yes didn’t send. Open Clocked On for a link." };
      }
      return writeLine(contract, option.id as Kind, null);
    },

    async read(contract, _me, _room, text): Promise<Reply> {
      const said = parse(text);
      if (said) {
        if (!said.at) return writeLine(contract, said.kind, null);
        const now = contract.now();
        const at = midnight(dateIn(now, d.zone), d.zone) + (said.at.h * 60 + said.at.m) * 60;
        // Just after midnight, "no lunch 11:30 pm" was yesterday.
        return writeLine(contract, said.kind, at > now && at - now > 12 * 3600 ? at - 86_400 : at);
      }
      const stub = /^\s*stub\s+(.+)$/i.exec(text);
      const hours = stub ? parseHours(stub[1]!) : null;
      if (hours !== null) return payday(contract, hours);
      if (/^\s*(pay ?day|pay|stub)\b/i.test(text)) return payday(contract, null);
      return { say: HELP };
    },
  };
}

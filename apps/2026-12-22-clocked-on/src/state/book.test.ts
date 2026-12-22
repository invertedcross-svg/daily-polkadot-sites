// Everything she can do with her log, on the fakes: what shows at once, what rolls back, what stays.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "../chain/errors.ts";
import { FakeContract } from "../chain/fake.ts";
import { FakeLive } from "../chain/fake.ts";
import { FakeFiles } from "../chain/files.ts";
import { localStore } from "../chain/host.ts";
import { rules } from "../chain/log.ts";
import { readAskHash, type Signal } from "../chain/backup.ts";
import { DEVON } from "../demo/sample.ts";
import { toFile } from "../domain/record.ts";
import { owed, worked } from "../domain/shifts.ts";
import { Backup } from "./backup.ts";
import { Book, shown, type Deps } from "./book.ts";
import { nextAt, setReminder } from "./reminder.ts";
import { createTx } from "./tx.ts";

const [ANA, BEN] = [`0x${"a1".repeat(20)}`, `0x${"b2".repeat(20)}`];
const START = 1_795_430_000;
const settle = () => new Promise((r) => setTimeout(r, 10));

function phone(over: Partial<Deps> & { contract?: FakeContract<ReturnType<typeof rules.initial>>; live?: FakeLive<Signal>; who?: string; secret?: number } = {}) {
  const contract = over.contract ?? new FakeContract(rules, START).as(over.who ?? ANA);
  const live = over.live ?? new FakeLive<Signal>();
  const kv = localStore(null), files = new FakeFiles();
  const rings: (number | string)[] = [];
  const now = () => contract.now();
  const net = { up: true };
  const book = new Book({
    sample: true, zone: "UTC", kv, tx: createTx(async () => contract), files, now, backup: new Backup(kv, live, now),
    bell: { ring: async (_t, at) => { rings.push(at); return 7; }, cancel: async (id) => { rings.push(`cancel ${id}`); } }, bellText: "",
    reader: async () => { if (!net.up) throw new ChainError({ code: "timeout", during: "connect" }); return contract; },
    signIn: async () => undefined, secret: async () => new Uint8Array(32).fill(over.secret ?? 1), seed: async () => new Uint8Array(32).fill(9), account: async () => null,
    username: async () => null, openRoom: async () => false, ...over,
  });
  return { book, contract, live, kv, files, net, rings, p: () => book.page.get(), owed: () => owed(shown(book.page.get())) };
}

test("a line shows at once, and counts once the network has it", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  a.contract.advance(18_000).delay = 5;
  const writing = a.book.write("no-lunch");
  assert.equal(a.p().sending?.kind, "no-lunch");
  assert.equal(a.owed(), 30);
  assert.equal(a.p().written.length, 1);
  assert.equal(await a.book.write("out"), false); // one at a time
  assert.equal(await writing, true);
  assert.deepEqual([a.p().sending, a.p().written.length, a.owed()], [null, 2, 30]);
});

test("a refused line rolls back, and a second try much later says when the first was", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  a.contract.advance(18_000);
  const first = a.contract.now();
  const no = () => { a.contract.failNext = new ChainError({ code: "declined" }); };
  no();
  assert.equal(await a.book.write("no-lunch"), false);
  assert.deepEqual([a.p().problem?.what, a.p().sending, a.owed()], ["not-sent", null, 0]);
  // The page is closed and opened again: the tap is still there to send.
  const later = phone({ contract: a.contract, kv: a.kv });
  await later.book.load();
  assert.deepEqual(later.p().problem, { what: "unsent", kind: "no-lunch", at: first });
  a.contract.advance(300);
  no();
  await a.book.write("no-lunch");
  a.contract.advance(3600);
  assert.equal(await a.book.write("no-lunch"), true);
  assert.equal(a.p().written.at(-1)?.about, Math.floor(first / 60) * 60);
  assert.equal(a.p().problem, null);
  a.contract.advance(60);
  await a.book.write("out");
  assert.equal(a.p().written.at(-1)?.about, null);
});

test("a send with no answer is looked up before anything is said", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  const send = a.contract.send.bind(a.contract);
  a.contract.send = async (p, s) => { await send(p, s); throw new ChainError({ code: "unconfirmed" }, "unknown"); };
  assert.equal(await a.book.write("no-lunch"), true);
  assert.equal(a.p().written.length, 2);
  a.contract.send = async () => { throw new ChainError({ code: "unconfirmed" }, "unknown"); };
  assert.equal(await a.book.write("out"), false);
  assert.ok(a.p().problem?.what === "not-sent" && a.p().problem.sent === "unknown");
});

test("with no connection it shows what the phone last saw, and writes nothing", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  a.net.up = false;
  assert.equal(await a.book.load(), false);
  assert.deepEqual([a.p().problem?.what, a.p().ready, a.p().written.length], ["offline", false, 1]);
  assert.equal(await a.book.write("out"), false);
  a.net.up = true;
  assert.equal(await a.book.load(), true);
  assert.equal(a.p().problem, null);
});

test("a log that comes with the sign-in is never given a second clock-in", async () => {
  const old = phone();
  await old.book.load();
  await old.book.write("in");
  const fresh = phone({ contract: old.contract.as(null) });
  await fresh.book.load();
  assert.equal(fresh.p().written.length, 0);
  (fresh.book.d as { signIn: Deps["signIn"] }).signIn = async () => { old.contract.as(ANA); };
  assert.equal(await fresh.book.write("in"), false);
  assert.deepEqual([fresh.p().written.length, fresh.p().sending, fresh.p().problem], [1, null, null]);
});

test("signed out, nothing is lost and she is told", async () => {
  const a = phone();
  a.contract.as(null);
  await a.book.load();
  assert.equal(await a.book.write("in"), false);
  assert.ok(a.p().problem?.what === "not-sent" && a.p().problem.failure.code === "no-account");
});

test("a new phone with another secret is locked until it gets the code", async () => {
  const old = phone();
  await old.kv.set("secret:log", "01".repeat(32));
  await old.book.load();
  await old.book.write("in");
  const code = await old.book.code();
  const kv = localStore(null);
  await kv.set("secret:log", "02".repeat(32));
  const fresh = phone({ contract: old.contract, kv, secret: 2 });
  (fresh.book.d as { secret: Deps["secret"] }).secret = async () => Uint8Array.from(Buffer.from((await kv.get<string>("secret:log"))!, "hex"));
  assert.equal(await fresh.book.load(), false);
  assert.equal(fresh.p().problem?.what, "locked");
  assert.equal(await fresh.book.write("out"), false); // never a second secret in one log
  assert.equal(await fresh.book.useCode("nonsense"), false);
  assert.equal(await fresh.book.useCode("03".repeat(32)), false);
  assert.equal(await kv.get("secret:log"), "02".repeat(32));
  assert.equal(await fresh.book.useCode(code), true);
  assert.equal(fresh.p().written.length, 1);
});

test("a coworker's yes comes by link the first time, live after that, and goes into the next line", async () => {
  const live = new FakeLive<Signal>();
  const ana = phone({ live });
  const ben = phone({ live, who: BEN });
  await ana.book.load();
  await ana.book.write("in");
  ana.contract.advance(18_000);
  await ana.book.write("no-lunch");
  await ana.book.ask("Ana");
  const asked = ana.p().asked!;
  assert.equal(asked.reached, false);
  ben.contract.clock = ana.contract.clock;
  const sent = await ben.book.answer({ ...readAskHash(asked.hash)!, answered: false }, "Ben");
  await settle();
  assert.equal(shown(ana.p()).at(-1)?.backed?.name, "Ben");
  assert.equal(await ana.book.takeYes(sent!.hash), true); // the link says the same
  await ana.book.write("out");
  assert.equal(ana.p().written.at(-1)?.yes?.name, "Ben");
  assert.equal(ana.p().yes, null);

  let heard = 0;
  const stop = await ben.book.d.backup.listen(async (i) => { heard++; await ben.book.answer(i, "Ben"); });
  ana.contract.advance(60_000);
  await ana.book.write("in");
  await ana.book.write("no-lunch");
  ben.contract.clock = ana.contract.clock;
  await ana.book.ask("Ana");
  await settle();
  stop();
  assert.equal(heard, 1);
  assert.equal(ana.p().asked?.reached, true);
  assert.deepEqual(shown(ana.p()).map((s) => s.backed?.name), ["Ben", "Ben"]);
});

test("a yes to another lunch, or an old question, goes nowhere", async () => {
  const ana = phone(), ben = phone({ who: BEN });
  await ana.book.load();
  await ana.book.write("in");
  await ana.book.write("no-lunch");
  await ana.book.ask("Ana");
  const q = readAskHash(ana.p().asked!.hash)!;
  const other = await ben.book.answer({ pair: q.pair, ask: { ...q.ask, print: `0x${"00".repeat(32)}` }, answered: false }, "Ben");
  assert.equal(await ana.book.takeYes(other!.hash), false);
  assert.equal(await ana.book.takeYes("#yes=cut"), false);
  ben.contract.advance(2 * 86_400);
  assert.equal(await ben.book.d.backup.arrived(q.pair, q.ask), null);
  assert.equal(await ben.book.answer({ ...q, answered: false }, "  "), null);
});

test("a record opens from its link and from its file, and a changed one says so", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  await a.book.write("no-lunch");
  const period = { start: START - 10, end: START + 86_400 };
  const r = (await a.book.record(period, "Ana"))!;
  const link = await a.book.send(r);
  const opened = await a.book.open(link.hash);
  assert.ok(opened.state === "open" && opened.fault === null && opened.checked === "yes" && opened.shifts.filter(worked).length === 1);
  assert.equal((await a.book.openFile(toFile(r, "words"))).state, "open");
  const forged = await a.book.openFile(toFile({ ...r, name: "Ana", lines: r.lines.map((l) => ({ ...l, at: l.at - 1 })) }, ""));
  assert.ok(forged.state === "open" && forged.fault === "changed");
  for (const cut of [link.hash.slice(0, 30), "#record=", link.hash.replace(/\.[\w-]{43}\./, ".x.")]) assert.equal((await a.book.open(cut)).state, "cut");
  a.net.up = false;
  const alone = await a.book.open(link.hash);
  assert.ok(alone.state === "open" && alone.checked === "no" && alone.fault === null);
  a.contract.advance(30 * 86_400);
  assert.equal((await a.book.open(link.hash.replace("sample1", "sample9"))).state, "gone");
});

test("the reminder is set when she clocks in and taken back once she answers", async () => {
  const a = phone();
  await setReminder(a.kv, 12 * 60 + 45);
  await a.book.load();
  await a.book.write("in");
  await settle();
  assert.deepEqual(a.rings, [nextAt(START, 765, 0)]);
  await a.book.write("no-lunch");
  await settle();
  assert.equal(a.rings.at(-1), "cancel 7");
  assert.equal(nextAt(0, 0, 0), 86_400);
  assert.equal(nextAt(0, 60, -300), 6 * 3600);
});

test("a page closed mid-send keeps the tap, and lets it go once the line turns out to have landed", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  a.contract.advance(18_000);
  const at = a.contract.now();
  const send = a.contract.send.bind(a.contract);
  a.contract.send = () => new Promise(() => undefined); // the approval is still open when she refreshes
  void a.book.write("no-lunch");
  await settle();
  const again = phone({ contract: a.contract, kv: a.kv });
  await again.book.load();
  assert.deepEqual(again.p().problem, { what: "unsent", kind: "no-lunch", at });
  a.contract.send = send;
  assert.equal(await phone({ contract: a.contract }).book.load(), true);
  const other = phone({ contract: a.contract }); // the same line, sent from another tab
  await other.book.load();
  await other.book.write("no-lunch");
  await other.book.write("out");
  await again.book.refresh();
  assert.deepEqual([again.p().problem, again.p().written.length], [null, 3]);
});

test("two tabs: the second one is refused, and shows what the first one wrote", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  const b = phone({ contract: a.contract });
  await b.book.load();
  const send = a.contract.send.bind(a.contract);
  a.contract.send = async (p, s) => { a.contract.send = send; await a.book.write("got-lunch"); return send(p, s); };
  assert.equal(await b.book.write("no-lunch"), false);
  assert.ok(b.p().problem?.what === "not-sent" && b.p().problem.failure.code === "reverted");
  assert.equal(b.p().written.at(-1)?.kind, "got-lunch");
  await b.book.refresh();
  assert.deepEqual([b.p().problem, b.owed()], [null, 0]);
});

test("a past lunch that did not send is never offered again without its time", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  a.contract.advance(33_000);
  a.contract.failNext = new ChainError({ code: "declined" });
  assert.equal(await a.book.addLate("no-lunch", a.contract.now() - 12_000), false);
  assert.ok(a.p().problem?.what === "not-sent" && a.p().problem.late);
  a.book.settle();
  assert.deepEqual([a.p().problem, await a.kv.get("unsent")], [null, null]);
});

test("a yes that comes after the next missed lunch is turned away, and a question from the future too", async () => {
  const ana = phone(), ben = phone({ who: BEN });
  await ana.book.load();
  await ana.book.write("in");
  await ana.book.write("no-lunch");
  await ana.book.ask("Ana");
  const q = readAskHash(ana.p().asked!.hash)!;
  const yes = (await ben.book.answer({ ...q, answered: false }, "Ben"))!;
  assert.equal(await ben.book.d.backup.arrived(q.pair, { ...q.ask, at: ben.contract.now() + 86_400 }), null);
  await ana.book.write("out");
  ana.contract.advance(80_000);
  await ana.book.write("in");
  await ana.book.write("no-lunch");
  assert.equal(await ana.book.takeYes(yes.hash), false);
});

test("she can ask someone else, and the first one can still answer", async () => {
  const live = new FakeLive<Signal>();
  const ana = phone({ live }), ben = phone({ live, who: BEN });
  await ana.book.load();
  await ana.book.write("in");
  await ana.book.write("no-lunch");
  await ana.book.ask("Ana");
  const first = readAskHash(ana.p().asked!.hash)!;
  await ana.book.d.backup.forget();
  await ana.book.ask("Ana");
  assert.notEqual(readAskHash(ana.p().asked!.hash)!.pair.secret, first.pair.secret);
  await ben.book.answer({ ...first, answered: false }, "Ben");
  await settle();
  assert.equal(shown(ana.p()).at(-1)?.backed?.name, "Ben");
  assert.deepEqual(await ana.book.d.backup.pair(), { ...first.pair, name: "Ben" });
});

test("a lunch tapped with no signal waits on the phone, and goes out once with both times", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  a.contract.advance(18_000);
  const tapped = a.contract.now();
  a.net.up = false;
  await a.book.load();
  assert.equal(await a.book.write("no-lunch"), false);
  assert.deepEqual([a.p().held, a.owed(), a.p().written.length], [[{ kind: "no-lunch", at: tapped }], 0, 1]);
  await a.book.write("got-lunch"); // one lunch a shift, held or not
  assert.deepEqual(a.p().held.map((h) => h.kind), ["no-lunch"]);
  // The page is closed in the basement and opened again there.
  const again = phone({ contract: a.contract, kv: a.kv });
  again.net.up = false;
  await again.book.load();
  assert.equal(again.p().held[0]?.at, tapped);
  a.contract.advance(1440);
  again.net.up = true;
  await again.book.load();
  await settle();
  const line = again.p().written.at(-1)!;
  assert.deepEqual([line.kind, line.about, line.held, line.at], ["no-lunch", Math.floor(tapped / 60) * 60, true, tapped + 1440]);
  assert.deepEqual([again.p().held, again.owed(), await a.kv.get("unsent")], [[], 30, null]);
  await again.book.refresh();
  await settle();
  assert.equal(again.p().written.length, 2);
});

test("the signal goes in the middle of a tap: it is held too, and a quick return is not late", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  a.contract.advance(18_000);
  a.net.up = false;
  assert.equal(await a.book.write("no-lunch"), false);
  assert.equal(a.p().held[0]?.kind, "no-lunch");
  a.contract.advance(120);
  a.net.up = true;
  await a.book.refresh();
  await settle();
  assert.deepEqual([a.p().written.at(-1)?.kind, a.p().written.at(-1)?.about, a.p().written.at(-1)?.held], ["no-lunch", null, undefined]);
});

test("a held lunch that is turned down waits for a tap, and one logged elsewhere is let go", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  a.contract.advance(18_000);
  a.net.up = false;
  await a.book.write("no-lunch");
  a.contract.advance(1440);
  a.net.up = true;
  a.contract.failNext = new ChainError({ code: "declined" });
  await a.book.refresh();
  await settle();
  assert.equal(a.p().problem?.what, "not-sent");
  await a.book.refresh(); // it never asks twice by itself
  await settle();
  assert.deepEqual([a.p().written.length, a.p().problem?.what], [1, "unsent"]);
  assert.equal(await a.book.write("no-lunch"), true);
  assert.equal(a.p().written.at(-1)?.held, true);

  await a.book.write("out");
  a.contract.advance(60_000);
  await a.book.write("in");
  a.net.up = false;
  await a.book.write("got-lunch");
  const chat = phone({ contract: a.contract });
  await chat.book.load();
  await chat.book.write("no-lunch");
  a.net.up = true;
  await a.book.refresh();
  await settle();
  assert.deepEqual([a.p().held, a.p().written.at(-1)?.kind, await a.kv.get("unsent")], [[], "no-lunch", null]);
});

test("a whole shift with no signal goes out in order, each line with its own time, and a refused one holds the rest", async () => {
  const a = phone();
  await a.book.load();
  a.net.up = false;
  await a.book.load();
  const began = a.contract.now();
  await a.book.write("in");
  await a.book.write("in"); // she is in already
  a.contract.advance(18_000);
  await a.book.write("no-lunch");
  a.contract.advance(9000);
  const left = a.contract.now();
  await a.book.write("out");
  assert.deepEqual(a.p().held.map((h) => h.kind), ["in", "no-lunch", "out"]);
  a.contract.advance(3600);
  a.net.up = true;
  a.contract.failNext = new ChainError({ code: "declined" });
  await a.book.refresh();
  await settle();
  await a.book.refresh();
  await settle();
  assert.deepEqual([a.p().written.length, a.p().held.length, a.p().problem], [0, 2, { what: "unsent", kind: "in", at: began }]);
  await a.book.write("in");
  await settle();
  const minute = (at: number) => Math.floor(at / 60) * 60;
  assert.deepEqual(a.p().written.map((l) => [l.kind, l.about, l.held]), [["in", minute(began), true], ["no-lunch", minute(began + 18_000), true], ["out", minute(left), true]]);
  const [shift, ...more] = shown(a.p());
  assert.deepEqual([shift!.at, shift!.out?.about, more.length, a.owed(), a.p().held], [minute(began), minute(left), 0, 30, []]);
});

test("a past lunch added with no signal waits on the phone, stays there if it is turned down, and goes out as added late", async () => {
  const a = phone();
  await a.book.load();
  a.net.up = false;
  await a.book.load();
  const noon = Math.floor((a.contract.now() - 2 * 86_400) / 60) * 60;
  assert.ok(await a.book.addLate("no-lunch", noon));
  assert.equal(await a.book.addLate("got-lunch", noon + 1800), false); // that day has its lunch, held or not
  assert.deepEqual([a.p().held, a.owed()], [[{ kind: "no-lunch", at: noon, late: true }], 0]);
  a.net.up = true;
  a.contract.failNext = new ChainError({ code: "declined" });
  await a.book.refresh();
  await settle();
  assert.deepEqual([a.p().written.length, a.p().held.length], [0, 1]);
  await a.book.refresh();
  await settle();
  const [line, ...more] = a.p().written;
  assert.deepEqual([line!.kind, line!.about, line!.held, more.length, a.owed(), a.p().held], ["no-lunch", noon, undefined, 0, 30, []]);
});

test("signed in, his account signs the yes; when it does not, nothing goes out until he says so", async () => {
  const live = new FakeLive<Signal>();
  const ana = phone({ live });
  await ana.book.load();
  await ana.book.write("in");
  await ana.book.write("no-lunch");
  await ana.book.ask("Ana");
  const q = { ...readAskHash(ana.p().asked!.hash)!, answered: false };
  const shy = phone({ live, who: BEN, account: async () => ({ key: DEVON.key, sign: async () => new Uint8Array() }) });
  assert.equal(await shy.book.answer(q, "Ben"), "unsigned");
  await settle();
  assert.equal(shown(ana.p()).at(-1)?.backed, null);
  const ben = phone({ live, who: BEN, account: async () => DEVON });
  assert.ok(await ben.book.answer(q, "Ben"));
  await settle();
  assert.equal(shown(ana.p()).at(-1)?.backed?.account, true);
  await ana.book.write("out");
  assert.equal(ana.p().written.at(-1)?.yes?.account, true); // and the log keeps which kind it was
});

test("a question names a line the network has, or he is told not to answer", async () => {
  const ana = phone();
  await ana.book.load();
  await ana.book.write("in");
  await ana.book.write("no-lunch");
  await ana.book.ask("Ana");
  const q = { ...readAskHash(ana.p().asked!.hash)!, answered: false };
  const ben = phone({ contract: ana.contract });
  assert.equal(await ben.book.loggedAt(q), ana.p().written.at(-1)!.at);
  assert.equal(await ben.book.loggedAt({ ...q, ask: { ...q.ask, index: 9 } }), null);
  ben.net.up = false;
  assert.equal(await ben.book.loggedAt(q), undefined);
});

test("a copy from a log that was wiped says it can't be checked, not that it was changed", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  await a.book.write("no-lunch");
  const r = (await a.book.record({ start: START - 10, end: START + 86_400 }, "Ana"))!;
  await a.book.keep();
  assert.equal(await a.book.kept(), 2);
  const fresh = phone(); // the same product on an empty network
  const got = await fresh.book.openFile(toFile(r, "words"));
  assert.ok(got.state === "open" && got.fault === null && got.checked === "gone" && got.until === null);
});

test("the reminder turned on mid-shift asks today, and off takes it back", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  const minute = 12 * 60 + 45;
  await a.book.remind(minute);
  assert.deepEqual(a.rings, [nextAt(START, minute, 0)]);
  await a.book.remind(null);
  assert.deepEqual([a.rings.at(-1), await a.kv.get("remind")], ["cancel 7", null]);
});

test("a wrong tap: the lunch changes once, an early clock-out opens again, and nothing counts twice", async () => {
  const a = phone();
  await a.book.load();
  await a.book.write("in");
  a.contract.advance(18_000);
  await a.book.write("no-lunch");
  const lunch = a.p().written.at(-1)!;
  a.contract.failNext = new ChainError({ code: "declined" });
  assert.equal(await a.book.fix("got-lunch", lunch.index), false);
  assert.deepEqual([a.owed(), a.p().problem?.what], [30, "not-sent"]);
  assert.equal(await a.book.fix("got-lunch", lunch.index), true);
  assert.equal(a.owed(), 0);
  assert.equal(await a.book.fix("no-lunch", lunch.index), false);
  await a.book.write("out");
  const out = a.p().written.at(-1)!;
  assert.equal(await a.book.fix("in", out.index), true);
  a.contract.advance(3600);
  await a.book.write("out");
  const all = shown(a.p());
  assert.deepEqual([all.length, all[0]!.out?.at, a.p().written.length], [1, a.contract.now(), 6]);
  a.contract.advance(17 * 3600);
  assert.equal(await a.book.fix("in", a.p().written.at(-1)!.index), false); // the next day it is too late
});

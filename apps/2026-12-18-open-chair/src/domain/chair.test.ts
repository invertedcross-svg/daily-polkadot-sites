import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { WINDOW, CHECK_IN_EARLY, barberActions, clientActions, myTurn, phase, queueFor, turnAt, type Booking, type Waiter } from "./chair.ts";

const T = 1_800_000_000;
const booking = (over: Partial<Booking> = {}): Booking => ({
  id: 1, chair: 0, client: "0xmarcus", start: T + 2 * 86400, deposit: 10_000_000n, slotMins: 30, cutoffMins: 1440,
  state: "booked", viaWaitlist: false, disputed: false, bookedAt: T, settledAt: 0, ...over,
});

test("a booking's phases follow the cut-off, check-in and slot end", () => {
  const b = booking();
  assert.equal(phase(b, T), "free-cancel");
  assert.equal(phase(b, b.start - 1440 * 60), "free-cancel");
  assert.equal(phase(b, b.start - 1440 * 60 + 1), "late");
  assert.equal(phase(b, b.start - CHECK_IN_EARLY), "check-in");
  assert.equal(phase(b, b.start + 30 * 60), "ended");
  assert.deepEqual(clientActions(b, b.start - 60), ["check-in", "cancel"]);
  assert.deepEqual(clientActions(b, b.start + 60), ["check-in"]);
  assert.deepEqual(barberActions(b, b.start + 30 * 60), ["settle"]);
  assert.deepEqual(barberActions(booking({ state: "checked-in" }), b.start + 40 * 60), ["wasnt-here"]);
});

test("phases never go backwards as time passes", () => {
  const order = ["free-cancel", "late", "check-in", "ended"];
  fc.assert(fc.property(fc.integer({ min: 0, max: 2880 }), fc.integer({ min: 0, max: 5 * 86400 }), fc.integer({ min: 0, max: 5 * 86400 }), (cut, a, b) => {
    const k = booking({ cutoffMins: cut });
    const [x, y] = [T + Math.min(a, b), T + Math.max(a, b)];
    assert.ok(order.indexOf(phase(k, x)) <= order.indexOf(phase(k, y)));
  }));
});

test("a freed slot's turns pass down the queue every 15 minutes, then open to all", () => {
  const o = { start: T + 3600 * 5, freedAt: T, who: ["0xsam", "0xdee", "0xli"] };
  assert.deepEqual(turnAt(o, T + 60), { kind: "turn", index: 0, who: "0xsam", opens: T, closes: T + WINDOW });
  assert.equal((turnAt(o, T + WINDOW) as { who: string }).who, "0xdee");
  assert.deepEqual(turnAt(o, T + 3 * WINDOW), { kind: "open", since: T + 3 * WINDOW });
  assert.deepEqual(myTurn(o, "0xli", T), { opens: T + 2 * WINDOW, closes: T + 3 * WINDOW, place: 2 });
  assert.equal(myTurn(o, "0xsam", T + WINDOW), null);
});

test("at any moment at most one person holds a freed slot, and each holds it for exactly 15 minutes", () => {
  fc.assert(fc.property(fc.uniqueArray(fc.integer({ min: 0, max: 0xffff }).map((n) => `0x${n.toString(16)}`), { minLength: 1, maxLength: 8 }), fc.integer({ min: 0, max: 3 * 3600 }), (who, dt) => {
    const o = { start: T + 86400, freedAt: T, who };
    const holders = who.filter((w) => { const m = myTurn(o, w, T + dt); return m && m.opens <= T + dt; });
    assert.ok(holders.length <= 1);
    const t = turnAt(o, T + dt);
    if (t.kind === "turn") { assert.equal(t.closes - t.opens, WINDOW); assert.deepEqual(holders, [t.who]); }
    else assert.equal(holders.length, 0);
  }));
});

test("the queue keeps join order and skips who freed it, who wants other times, and moves that aren't earlier", () => {
  const sat = booking({ id: 7, client: "0xsam", start: T + 4 * 86400 });
  const waiting: Waiter[] = [
    { who: "0xmarcus", from: T, until: T + 9 * 86400, moveFrom: 0, joinedAt: T },
    { who: "0xsam", from: T, until: T + 4 * 86400, moveFrom: 7, joinedAt: T + 1 },
    { who: "0xli", from: T + 5 * 86400, until: T + 6 * 86400, moveFrom: 0, joinedAt: T + 2 },
    { who: "0xdee", from: T, until: T + 9 * 86400, moveFrom: 0, joinedAt: T + 3 },
  ];
  const at = (id: number) => (id === 7 ? sat : undefined);
  assert.deepEqual(queueFor(waiting, T + 2 * 86400, "0xmarcus", at), ["0xsam", "0xdee"]);
  assert.deepEqual(queueFor(waiting, T + 5 * 86400, "0xmarcus", at), ["0xli", "0xdee"]);
  assert.deepEqual(queueFor(waiting, T + 7 * 86400, "0xmarcus", at), ["0xdee"]);
  assert.deepEqual(queueFor(waiting, T + 2 * 86400, "0xmarcus", at, (w) => w === "0xdee"), ["0xsam"]);
});

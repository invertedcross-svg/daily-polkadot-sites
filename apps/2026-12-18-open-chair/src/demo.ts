// The demo: the scenario from PRODUCT.md, played on the in-memory chair. Andre rents one chair in
// Oakland. Marcus, a nurse on rotating shifts, cancels his Friday 2:00 PM fade two days ahead, in
// time to get his $10 back. Sam, booked for Saturday 11:00 AM and waiting for anything earlier,
// is offered Friday with 15 minutes to take it; his deposit moves with him and Saturday passes to
// Dee. On Friday Sam checks in at the chair and pays $40 in one signature. Nothing goes on chain.

import { FakeChain } from "./chain/fake.ts";
import { UNIT } from "./domain/money.ts";
import { encodeWeek, type Week } from "./domain/schedule.ts";
import type { Hex } from "./chain/types.ts";

export const STAGES = ["start", "taken", "chair", "done", "andre"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_NAMES: Record<Stage, string> = {
  start: "A time opens", taken: "Sam moves up", chair: "At the chair", done: "Paid", andre: "Andre's day",
};

export const STAGE_WORDS: Record<Stage, string> = {
  start: "Wednesday 3:08 PM. Marcus cancelled Friday 2:00 PM two days ahead, so he got his $10 back. Sam is first on the waitlist, and it's his turn.",
  taken: "Sam took Friday 2:00 PM. His $10 deposit moved with him, and Saturday 11:00 AM went to the waitlist.",
  chair: "Friday 1:52 PM. Sam is at the chair: check-in is open.",
  done: "Sam checked in and paid $40 in one approval. His $10 came back.",
  andre: "Andre's view of Friday: who's coming, who came, and the waitlist.",
};

export const PEOPLE = {
  andre: "0xa11d4e0000000000000000000000000000000001",
  marcus: "0xa11d4e0000000000000000000000000000000002",
  sam: "0xa11d4e0000000000000000000000000000000003",
  dee: "0xa11d4e0000000000000000000000000000000004",
  keisha: "0xa11d4e0000000000000000000000000000000005",
  luis: "0xa11d4e0000000000000000000000000000000006",
  tomas: "0xa11d4e0000000000000000000000000000000007",
} as const;

export const NAMES: Record<string, string> = {
  [PEOPLE.andre]: "Andre", [PEOPLE.marcus]: "Marcus", [PEOPLE.sam]: "Sam", [PEOPLE.dee]: "Dee",
  [PEOPLE.keisha]: "Keisha", [PEOPLE.luis]: "Luis", [PEOPLE.tomas]: "Tomas",
};

export const TZ = "America/Los_Angeles";
// Tue to Fri 10:00 AM to 7:00 PM, Sat 9:00 AM to 5:00 PM; closed Sunday and Monday.
export const ANDRE_WEEK: Week = [[0, 0], [600, 1140], [600, 1140], [600, 1140], [600, 1140], [540, 1020], [0, 0]];

/** Pacific time in December is UTC-8. */
const pt = (day: number, hour: number, min = 0) => Date.UTC(2026, 11, day, hour + 8, min) / 1000;

export const MOMENTS = {
  marcusBooked: pt(9, 19, 12),
  samBooked: pt(14, 21, 40),
  samWaits: pt(14, 21, 41),
  marcusCancels: pt(16, 15, 4),
  start: pt(16, 15, 8),
  samTakes: pt(16, 15, 11),
  atTheChair: pt(18, 13, 52),
  friday2pm: pt(18, 14, 0),
  saturday11am: pt(19, 11, 0),
};

export class Demo {
  private constructor(readonly chain: FakeChain, readonly stage: Stage) {}

  static async start(stage: Stage = "start"): Promise<Demo> {
    const c = new FakeChain(pt(1, 9, 0), PEOPLE.andre);
    for (const who of Object.values(PEOPLE)) c.fund(who, 200n * UNIT);
    c.as(PEOPLE.andre).apply({
      fn: "openChair", account: ("0x" + "a1".repeat(32)) as Hex, name: "Andre's Chair", place: "Fruitvale, Oakland", timeZone: TZ,
      terms: { week: encodeWeek(ANDRE_WEEK), deposit: 10n * UNIT, price: 40n * UNIT, slotMins: 30, cutoffMins: 1440, peopleOnly: false, paused: false },
    });
    const book = (who: string, at: number, start: number) => { c.clock = at; return c.as(who).apply({ fn: "book", chair: 0, start, deposit: 10n * UNIT })!; };
    // Friday's other regulars, booked earlier in the month.
    book(PEOPLE.keisha, pt(2, 12), pt(18, 10, 30));
    book(PEOPLE.luis, pt(5, 18), pt(18, 12, 0));
    book(PEOPLE.tomas, pt(8, 9), pt(18, 16, 30));
    book(PEOPLE.marcus, MOMENTS.marcusBooked, MOMENTS.friday2pm);
    const samSat = book(PEOPLE.sam, MOMENTS.samBooked, MOMENTS.saturday11am);
    book(PEOPLE.keisha, pt(14, 8), pt(19, 9, 30));
    c.clock = MOMENTS.samWaits;
    c.as(PEOPLE.sam).apply({ fn: "joinWaitlist", chair: 0, from: pt(15, 0), until: pt(19, 17), moveFrom: samSat });
    c.clock = pt(15, 10);
    c.as(PEOPLE.dee).apply({ fn: "joinWaitlist", chair: 0, from: pt(15, 0), until: pt(20, 0), moveFrom: 0 });
    c.clock = MOMENTS.marcusCancels;
    c.as(PEOPLE.marcus).apply({ fn: "cancel", id: 4 });
    // Andre's chair since March, before this week (sample figures).
    const r = c.chairs[0].record;
    Object.assign(r, { bookings: r.bookings + 306, kept: r.kept + 284, onTime: r.onTime + 15, late: r.late + 2, noShows: r.noShows + 1, barberCancels: r.barberCancels + 4, fromWaitlist: r.fromWaitlist + 21 });
    r.cashReturned += 303n * 10n * UNIT;
    r.cashKept += 3n * 10n * UNIT;
    c.clock = MOMENTS.start;
    c.as(PEOPLE.sam);
    if (stage !== "start") {
      c.clock = MOMENTS.samTakes;
      c.apply({ fn: "take", chair: 0, start: MOMENTS.friday2pm, deposit: 0n });
    }
    if (stage === "chair" || stage === "done" || stage === "andre") {
      // Dee took the Saturday slot Sam left, inside Dee's own 15 minutes.
      c.clock = pt(16, 15, 19);
      c.as(PEOPLE.dee).apply({ fn: "take", chair: 0, start: MOMENTS.saturday11am, deposit: 10n * UNIT });
      c.as(PEOPLE.sam);
    }
    if (stage === "chair" || stage === "done" || stage === "andre") {
      // Friday morning: Keisha and Luis came in and checked in at the chair.
      const at = (who: string, t: number, pay: boolean) => {
        c.clock = t;
        const b = c.bookings.find((x) => x.client === who && x.state === "booked" && x.start <= t + 15 * 60 && x.start > t - 3600)!;
        c.as(who).apply({ fn: "checkIn", id: b.id, pay: pay ? { to: c.chairs[0].barberAccount, amount: 40n * UNIT } : null });
      };
      at(PEOPLE.keisha, pt(18, 10, 24), true);
      at(PEOPLE.luis, pt(18, 11, 57), false);
      c.as(PEOPLE.sam);
      c.clock = MOMENTS.atTheChair;
    }
    if (stage === "done" || stage === "andre") {
      const mine = c.bookings.find((b) => b.client === PEOPLE.sam && b.state === "booked" && b.start === MOMENTS.friday2pm)!;
      c.apply({ fn: "checkIn", id: mine.id, pay: { to: c.chairs[0].barberAccount, amount: 40n * UNIT } });
    }
    if (stage === "andre") c.as(PEOPLE.andre);
    c.delay = 0.45;
    return new Demo(c, stage);
  }
}

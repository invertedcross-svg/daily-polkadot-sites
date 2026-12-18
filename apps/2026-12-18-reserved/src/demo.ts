// The demo: the scenario from PRODUCT.md, played on the in-memory book. Cevichería Marisol in
// Little Havana, Miami: 6 tables for two, 4 for four and 2 for six, dinner Tuesday to Sunday
// 5:30 to 10:30 PM, a table kept 2 hours, a $10 a guest deposit for parties of six or more.
// Daniel books a table for four on Saturday at 8 from his sofa on Thursday night; on Saturday
// evening Marisol's plan shows who's seated, who's late and what's still to come. Nothing goes on chain.

import { FakeChain } from "./chain/fake.ts";
import type { Hex } from "./chain/types.ts";
import { emptyRules, type Booking } from "./domain/booking.ts";
import { UNIT } from "./domain/money.ts";
import { encodeWeek, type Week } from "./domain/schedule.ts";
import type { Details } from "./domain/seal.ts";

export const STAGES = ["guest", "booked", "plan", "phone"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_NAMES: Record<Stage, string> = {
  guest: "Daniel books", booked: "Booked", plan: "Saturday night", phone: "Phone bookings",
};

export const STAGE_WORDS: Record<Stage, string> = {
  guest: "Thursday, 11:04 PM. Daniel wants a table for four on Saturday at 8. Marisol is asleep; the book answers for her.",
  booked: "Daniel is booked. Marisol will see it in her bookings chat when she wakes up.",
  plan: "Saturday, 8:10 PM, on Marisol's phone by the till. Hannah said she's running 15 minutes late, so her table is held longer.",
  phone: "Saturday, 4:00 PM. Two people phoned. Marisol adds them to the same book, and it picks the tables.",
};

export const PEOPLE = {
  marisol: "0xc3c1000000000000000000000000000000000001",
  daniel: "0xc3c1000000000000000000000000000000000002",
  sofia: "0xc3c1000000000000000000000000000000000003",
  kevin: "0xc3c1000000000000000000000000000000000004",
  hannah: "0xc3c1000000000000000000000000000000000005",
  ana: "0xc3c1000000000000000000000000000000000006",
  luis: "0xc3c1000000000000000000000000000000000007",
} as const;

export const TZ = "America/New_York";
// Closed Monday; Tuesday to Sunday 5:30 PM to 10:30 PM.
export const HOURS: Week = [[0, 0], [1050, 1350], [1050, 1350], [1050, 1350], [1050, 1350], [1050, 1350], [1050, 1350]];
export const TABLES = [2, 2, 2, 2, 2, 2, 4, 4, 4, 4, 6, 6];

/** Miami in December is UTC-5. */
export const et = (day: number, hour: number, min = 0) => Date.UTC(2026, 11, day, hour + 5, min) / 1000;

export const MOMENTS = {
  thursdayNight: et(17, 23, 4),
  saturday8: et(19, 20, 0),
  saturdayFour: et(19, 16, 0),
  saturdayNow: et(19, 20, 10),
};

/** What a guest or Marisol wrote with each booking, keyed by booking id (sealed on Paseo; plain here). */
export type Sample = { details: Map<number, Details>; notes: Map<number, { text: string }[]> };

export class Demo {
  private constructor(readonly chain: FakeChain, readonly stage: Stage, readonly sample: Sample) {}

  /** What the booking form should show first on the guest stage: Daniel's Saturday at 8 for four. */
  get prefill() { return this.stage === "guest" ? { party: 4, start: MOMENTS.saturday8 } : null; }
  get tab(): "plan" | "add" | null { return this.stage === "plan" ? "plan" : this.stage === "phone" ? "add" : null; }

  static async start(stage: Stage = "guest"): Promise<Demo> {
    const c = new FakeChain(et(1, 10), PEOPLE.marisol);
    for (const who of Object.values(PEOPLE)) c.cash.set(who, 200n * UNIT);
    c.as(PEOPLE.marisol).apply({
      fn: "openRestaurant", name: "Cevichería Marisol", place: "Little Havana, Miami", timeZone: TZ, week: encodeWeek(HOURS),
      rules: { ...emptyRules(), slotMins: 15, depositFrom: 6, depositPerGuest: 10n * UNIT }, tables: TABLES, sealKey: ("0x" + "5e".repeat(32)) as Hex,
    });
    const details = new Map<number, Details>();
    const notes = new Map<number, { text: string }[]>();
    const guestKey = ("0x" + "9a".repeat(32)) as Hex;
    const book = (who: string, name: string, at: number, start: number, party: number, table: number, note?: string) => {
      c.clock = at;
      const id = c.as(who).apply({ fn: "book", restaurant: 0, start, party, table, guestKey, details: "0x01" as Hex, deposit: party >= 6 ? BigInt(party) * 10n * UNIT : 0n })!;
      details.set(id, { name, note });
      return id;
    };
    const entries = (at: number, list: { start: number; party: number; table: number; name: string; phone?: string }[]) => {
      c.clock = at;
      const first = c.bookings.length + 1;
      c.as(PEOPLE.marisol).apply({ fn: "addBookings", restaurant: 0, entries: list.map((e) => ({ start: e.start, party: e.party, table: e.table, details: "0x01" as Hex })) });
      list.forEach((e, i) => details.set(first + i, { name: e.name, phone: e.phone }));
      return first;
    };
    // Saturday's book, made over the week: phone calls Marisol added, and guests who booked by chat.
    const phoned = entries(et(14, 15), [
      { start: et(19, 18, 0), party: 2, table: 0, name: "Rosa", phone: "+1 305 555 0188" },
      { start: et(19, 18, 30), party: 4, table: 6, name: "The Bakers", phone: "+1 786 555 0123" },
      { start: et(19, 21, 0), party: 4, table: 7, name: "Mr Herrera", phone: "+1 305 555 0110" },
      { start: et(19, 21, 30), party: 2, table: 2, name: "Tom" },
    ]);
    const sofia = book(PEOPLE.sofia, "Sofía Méndez", et(15, 12), et(19, 19, 0), 4, 8, "Mum's birthday");
    const ana = book(PEOPLE.ana, "Ana", et(16, 9), et(19, 19, 30), 2, 1);
    const hannah = book(PEOPLE.hannah, "Hannah", et(16, 20), et(19, 19, 45), 2, 3);
    const kevin = book(PEOPLE.kevin, "Kevin", et(16, 21), et(19, 20, 30), 6, 11, "Work dinner, one vegetarian");
    const luis = book(PEOPLE.luis, "Luis", et(17, 8), et(19, 17, 30), 2, 4);
    const camila = entries(et(17, 18), [{ start: et(19, 19, 15), party: 6, table: 10, name: "Camila's group", phone: "+1 305 555 0151" }]);
    c.clock = MOMENTS.thursdayNight;
    c.as(PEOPLE.daniel);
    if (stage !== "guest") {
      const daniel = book(PEOPLE.daniel, "Daniel Ruiz", MOMENTS.thursdayNight + 60, MOMENTS.saturday8, 4, 9);
      c.clock = MOMENTS.thursdayNight + 90;
      c.as(PEOPLE.daniel);
      if (stage === "plan" || stage === "phone") {
        // Friday: Sofía asked for a candle and Marisol answered; Kevin and Daniel said they're coming.
        c.clock = et(18, 14);
        c.as(PEOPLE.sofia).apply({ fn: "note", id: sofia, body: "0x01" as Hex });
        c.clock = et(18, 16, 40);
        c.as(PEOPLE.marisol).apply({ fn: "note", id: sofia, body: "0x01" as Hex });
        notes.set(sofia, [{ text: "It's my mum's birthday, could you bring a candle with dessert?" }, { text: "Of course. We'll bring it out with the tres leches." }]);
        c.clock = et(18, 17);
        c.as(PEOPLE.kevin).apply({ fn: "coming", id: kevin });
        c.as(PEOPLE.daniel).apply({ fn: "coming", id: daniel });
      }
      if (stage === "phone") {
        c.clock = MOMENTS.saturdayFour;
        c.as(PEOPLE.marisol);
      }
      if (stage === "plan") {
        const seat = (id: number, at: number) => { c.clock = at; c.as(PEOPLE.marisol).apply({ fn: "arrived", id }); };
        seat(luis, et(19, 17, 32));
        seat(phoned, et(19, 18, 4)); // Rosa
        seat(phoned + 1, et(19, 18, 33)); // the Bakers
        seat(sofia, et(19, 19, 2));
        seat(camila, et(19, 19, 18));
        seat(ana, et(19, 19, 34));
        c.clock = et(19, 19, 52);
        c.as(PEOPLE.hannah).apply({ fn: "late", id: hannah, mins: 15 });
        seat(daniel, et(19, 20, 3));
        c.clock = MOMENTS.saturdayNow;
        c.as(PEOPLE.marisol);
      }
    }
    c.delay = 0.45;
    return new Demo(c, stage, { details, notes });
  }

  /** Details "sealed" for a booking or entries being sent, given to them once they exist. */
  pending: Details | null = null;
  pendingEntries: Details[] = [];
  pendingNote: { id: number; text: string } | null = null;

  /** A message "sealed" for the demo, kept once it was sent. */
  keepNote() {
    const n = this.pendingNote;
    if (!n) return;
    const list = this.sample.notes.get(n.id) ?? [];
    list.push({ text: n.text });
    this.sample.notes.set(n.id, list);
    this.pendingNote = null;
  }

  /** The demo's stand-in for opening a sealed name. */
  detailsOf(b: Booking) {
    const d = this.sample.details;
    if (!d.has(b.id)) {
      if (b.guest && this.pending) { d.set(b.id, this.pending); this.pending = null; }
      else if (!b.guest && this.pendingEntries.length) d.set(b.id, this.pendingEntries.shift()!);
    }
    return d.get(b.id) ?? null;
  }
}

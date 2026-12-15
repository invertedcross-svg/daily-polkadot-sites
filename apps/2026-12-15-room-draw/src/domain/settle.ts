// Turn revealed bids into the result every member's site must agree on, byte for byte.
// Any member can recompute this from the chain and the invite key, so it has to be fully
// deterministic: integer maths, fixed member order (the contract's), fixed fallbacks.

import { divide, evenSplit, check, standing, type Problem } from "./fair.ts";
import type { Bid, Meta } from "./codec.ts";

export interface SettleInput {
  drawId: number;
  round: number;
  meta: Meta;
  members: { who: string; bid: Bid | null }[]; // contract order
}

export interface Placement {
  who: string;
  room: number;
  price: number;
  value: number; // what this person said the room was worth
  surplus: number; // value - price
  /** For every room: how much better off this person is in their own room than in that one at its price. */
  margin: number[];
  bidCounted: "own" | "even"; // an unreadable or invalid bid counts as an even split
  capMet: boolean | null; // null when no cap
}

export interface Settlement {
  placements: Placement[]; // same order as members
  prices: number[]; // by room
  floor: number; // the lowest surplus
  capsIgnored: boolean;
  text: string; // canonical text whose keccak256 each member signs
}

/** A bid counts when it has one amount per room, they add up to the rent, and any cap is positive. */
export function bidIsUsable(b: Bid | null, rent: number, rooms: number): b is Bid {
  if (!b || b.values.length !== rooms) return false;
  const values = Array.from({ length: rooms }, () => b.values);
  return check({ rent, values, caps: [b.cap] }) === null;
}

export function settle(input: SettleInput): Settlement {
  const { meta, members } = input;
  const n = meta.rooms.length;
  if (members.length !== n) throw new Error("a draw needs one person per room");
  const even = evenSplit(meta.rent, n);
  const usable = members.map((m) => bidIsUsable(m.bid, meta.rent, n));
  const values = members.map((m, i) => (usable[i] ? m.bid!.values.slice() : even.slice()));
  const caps = members.map((m, i) => (usable[i] && m.bid!.cap != null ? m.bid!.cap : null));
  const hasCaps = caps.some((c) => c != null);
  let problem: Problem = hasCaps ? { rent: meta.rent, values, caps } : { rent: meta.rent, values };
  let out = divide(problem);
  let capsIgnored = false;
  if (!out.ok) {
    capsIgnored = true;
    problem = { rent: meta.rent, values };
    out = divide(problem);
  }
  if (!out.ok) throw new Error("no division found"); // cannot happen without caps
  const res = out;
  const placements: Placement[] = members.map((m, i) => {
    const room = res.roomOf[i]!;
    const price = res.prices[room]!;
    const surplus = res.surplus[i]!;
    const margin = standing(problem, res, i).map((elsewhere) => surplus - elsewhere);
    return {
      who: m.who.toLowerCase(),
      room,
      price,
      value: values[i]![room]!,
      surplus,
      margin,
      bidCounted: usable[i] ? "own" : "even",
      capMet: caps[i] == null ? null : price <= caps[i]!,
    };
  });
  const text = [
    "room-draw/v1",
    `draw=${input.drawId}`,
    `round=${input.round}`,
    `rent=${meta.rent}`,
    `members=${members.map((m) => m.who.toLowerCase()).join(",")}`,
    `rooms=${res.roomOf.join(",")}`,
    `prices=${res.prices.join(",")}`,
    `caps=${capsIgnored ? "ignored" : hasCaps ? "met" : "none"}`,
  ].join("|");
  return { placements, prices: res.prices.slice(), floor: res.floor, capsIgnored, text };
}

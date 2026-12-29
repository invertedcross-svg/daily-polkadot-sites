// What a giveaway is, and what one person sees of it. The rules are the contract's (OneEach.sol),
// written once more here so the sample, the chat's tests and the page all play by them.

import type { Hex } from "../chain/ports.ts";
import { partSeed, placeOf } from "./place.ts";

export const WHO = ["account", "person", "scanned"] as const;
export type Who = (typeof WHO)[number];
export const PHASES = ["none", "open", "sealed", "drawn", "off"] as const;
export type Phase = (typeof PHASES)[number];
export const STATES = ["none", "in", "passed", "collected"] as const;
export type State = (typeof STATES)[number];

export const MOST = 100_000;
export const LONGEST = 100 * 86400;
export const WEEK = 7 * 86400;
export const DAY = 86400;
export const WHAT_MAX = 60;
export const PLACE_MAX = 120;
export const FROM_MAX = 40;
export const NONE = `0x${"0".repeat(64)}` as Hex;

/** What the giver sets. All of it is theirs to choose. */
export interface Offer { /** Who is giving, in their own words. The contract checks nothing about it. */ from: string; what: string; place: string; count: number; who: Who; closesAt: number; every: number; shape: number; color: number }
export interface Giveaway extends Omit<Offer, "closesAt"> { giver: string; rounds: number }
export interface Round {
  phase: Phase;
  count: number;
  /** Missed out last time, everyone else, came after the draw. */
  size: [number, number, number];
  passed: number;
  collected: number;
  closesAt: number;
  drawBlock: number;
  drawnAt: number;
  seed: Hex;
  codes: Hex;
}
export interface Entry { account: string; state: State; box: Hex; key: Hex }
/** One person in one round. */
export interface Mine { state: State; part: number; index: number; rank: number; got: boolean; first: boolean }

export const people = (r: Round): number => r.size[0] + r.size[1] + r.size[2];
/** Everyone whose place is at or under this one gets one. */
export const cut = (r: Round): number => r.count + r.passed;
/** What a drawn round could still hand to someone who comes now. */
export const left = (r: Round): number => Math.max(0, cut(r) - people(r));
/** How many go home without one. Before the draw: if it were drawn now. */
export const without = (r: Round): number => Math.max(0, people(r) - cut(r));
/** How many got one and still hold it. */
export const winners = (r: Round): number => Math.min(cut(r), people(r)) - r.passed;

/** Place in line, from 1. */
export function rankOf(r: Round, part: number, index: number): number {
  if (part === 2) return r.size[0] + r.size[1] + index + 1;
  const n = r.size[part]!;
  return (part === 0 ? 0 : r.size[0]) + (r.seed === NONE ? index : placeOf(partSeed(r.seed, part), index, n)) + 1;
}

/** What someone can do in a round now. The screens and the chat both ask this. */
export type Turn =
  | "join" | "soon" | "drawing" | "draw" | "gone" | "leftover"
  | "in" | "got" | "missed" | "collected" | "passed" | "off";
export function turnOf(r: Round, m: Mine, now: number): Turn {
  if (m.state === "collected") return "collected";
  if (m.state === "passed") return "passed";
  if (r.phase === "off") return "off";
  if (r.phase === "sealed") return "drawing";
  if (r.phase === "open") return now >= r.closesAt ? "draw" : m.state === "in" ? "in" : "join";
  if (m.state === "in") return m.got ? "got" : "missed";
  return left(r) > 0 ? "leftover" : "gone";
}

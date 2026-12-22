// The record she hands over: one pay period of her log with the keys to those lines and no others.
// Whoever opens it checks it against the network's own copy, line by line.

import { aesGcmDecryptPacked, aesGcmEncryptPacked } from "@parity/product-sdk-crypto";
import { bytesToString, hexToBytes, stringToBytes, type Hex } from "viem";
import { brokenAt, keyOf, START, unseal, type Sealed } from "./seal.ts";
import { inPeriod, type Period } from "./payday.ts";
import { shifts, type Line, type Shift } from "./shifts.ts";
import { withTrueYes } from "./yes.ts";

export interface Record extends Period {
  v: 1;
  name: string;
  who: string;
  /** The place of the first line, and the print ahead of it. */
  from: number;
  before: Hex;
  lines: Sealed[];
  /** One key for each line, in order. */
  keys: Hex[];
  /** The clock her times are read on, such as America/New_York. */
  zone: string;
}

/**
 * Which lines cover a period: everything written in it, back to the start of the first shift and on
 * to the end of the last. Always one unbroken run, so no day in the middle can be left out. A late
 * line written after the period belongs to it too, and so does one that changed an answer in it. Each
 * brings every line in between.
 */
export function reach(lines: readonly Line[], period: Period): { from: number; to: number } | null {
  const mine = inPeriod(shifts(lines), period);
  const used = mine.flatMap((s) => [s.in, s.lunch, s.out, s.fixed ?? null]).flatMap((l) => (l ? [l.index] : []));
  // The line that carries a yes comes after the lunch it is about.
  for (const s of mine) if (s.backed) { const carrier = lines.find((l) => l.yes === s.backed); if (carrier) used.push(carrier.index); }
  for (const l of lines) if (l.at >= period.start && l.at < period.end) used.push(l.index);
  return used.length ? { from: Math.min(...used), to: Math.max(...used) } : null;
}

export function makeRecord(p: { sealed: readonly Sealed[]; lines: readonly Line[]; who: string; secret: Uint8Array; name: string; zone: string; period: Period }): Record | null {
  const r = reach(p.lines, p.period);
  if (!r) return null;
  const run = p.sealed.slice(r.from, r.to + 1);
  return {
    v: 1, ...p.period, name: p.name, who: p.who, zone: p.zone, from: r.from, before: p.sealed[r.from - 1]?.print ?? START,
    lines: run.map(({ at, print, body }) => ({ at, print, body })), keys: run.map((_, i) => keyOf(p.secret, p.who, r.from + i)),
  };
}

const HEX = (n: number) => new RegExp(`^0x[0-9a-f]{${n * 2}}$`);
const [WORD, ACCOUNT, BODY] = [HEX(32), HEX(20), HEX(192)];
const whole = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
const text = (x: unknown, max: number): x is string => typeof x === "string" && x.length > 0 && x.length <= max;
const like = (x: unknown, re: RegExp) => typeof x === "string" && re.test(x);

/** A record from bytes anyone could have made, or null when anything about it is wrong. */
export function parseRecord(json: string): Record | null {
  try {
    const r = JSON.parse(json) as Record;
    const ok = r.v === 1 && text(r.name, 80) && text(r.zone, 60) && like(r.who, ACCOUNT) && like(r.before, WORD) && whole(r.from) && whole(r.start) && whole(r.end)
      && r.start < r.end && Array.isArray(r.lines) && Array.isArray(r.keys) && r.lines.length > 0 && r.lines.length <= 2000 && r.lines.length === r.keys.length
      && r.keys.every((k) => like(k, WORD)) && r.lines.every((l) => whole(l?.at) && like(l.print, WORD) && like(l.body, BODY));
    if (!ok) return null;
    new Intl.DateTimeFormat("en-US", { timeZone: r.zone });
    return r;
  } catch { return null; }
}

export type Fault =
  /** A line was changed, dropped, added or moved. */
  | "changed"
  /** A line does not open with the key that came with it. */
  | "shut"
  /** The network's copy has other lines at these places. */
  | "differs"
  /** The network's copy has more lines in these dates than the record shows. */
  | "left-out";

/** `chain` is the network's lines from one before `from` to one after the last, or null when it can't be reached. */
export interface Chain { before: Sealed | null; lines: readonly Sealed[]; after: Sealed | null }

export function checkRecord(r: Record, chain: Chain | null): { shifts: Shift[]; fault: Fault | null } {
  const lines: Line[] = [];
  for (const [i, line] of r.lines.entries()) {
    const entry = unseal(line.body, r.keys[i]!);
    if (entry) lines.push({ ...entry, at: line.at, index: r.from + i });
  }
  const all = inPeriod(shifts(withTrueYes(lines, r.who, r.lines, r.from)), r);
  const fault = (): Fault | null => {
    if (r.from === 0 && r.before !== START) return "changed";
    if (brokenAt(r.who, r.from, r.before, r.lines) >= 0) return "changed";
    if (lines.length !== r.lines.length) return "shut";
    if (!chain) return null;
    if ((chain.before?.print ?? START) !== r.before) return "differs";
    if (chain.lines.length !== r.lines.length || chain.lines.some((l, i) => l.print !== r.lines[i]!.print || l.at !== r.lines[i]!.at)) return "differs";
    // Times are public, so lines just outside the record show whether it stops short.
    if ((chain.before && chain.before.at >= r.start) || (chain.after && chain.after.at < r.end)) return "left-out";
    return null;
  };
  return { shifts: all, fault: fault() };
}

// ---------------------------------------------------------------- as bytes, and as a file

export const sealRecord = (r: Record, key: Hex): Uint8Array => aesGcmEncryptPacked(stringToBytes(JSON.stringify(r)), hexToBytes(key));
export function openRecord(bytes: Uint8Array, key: Hex): Record | null {
  try { return parseRecord(bytesToString(aesGcmDecryptPacked(bytes, hexToBytes(key)))); } catch { return null; }
}

const MARK = "-----clocked on-----";
/** A saved copy: plain words on top for anyone, and below them what the check needs. */
export const toFile = (r: Record, words: string): string => `${words}\n\n${MARK}\n${JSON.stringify(r)}\n`;
export const fromFile = (file: string): Record | null => parseRecord(file.split(MARK)[1]?.trim() ?? "");

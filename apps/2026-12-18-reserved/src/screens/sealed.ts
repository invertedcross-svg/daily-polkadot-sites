// Opening what’s sealed on a page: a booking’s name, phone and request, and the messages between a
// guest and the restaurant. Only the two sides can: the restaurant opens with the guest’s public
// key from the booking, the guest with the restaurant’s. The demo has no keys, so it reads its
// sample instead.

import type { Booking, Restaurant } from "../domain/booking.ts";
import { bookingTopic, detailsTopic, entryTopic, fromHex, isZero, open, packDetails, seal, threadKey, toHex, unpackDetails, type Details, type KeyPair } from "../domain/seal.ts";
import type { Demo } from "../demo.ts";
import type { Hex } from "../chain/types.ts";

export interface Opener {
  /** The name, phone and request sealed with a booking, when this person may read them. */
  details(r: Restaurant, b: Booking): Details | null;
  /** Message `i` of a booking, opened. */
  note(r: Restaurant, b: Booking, i: number, body: string): string | null;
  /** Seal a guest’s details for a new booking at r ("0x" when there’s no key to seal with). */
  sealDetails(r: Restaurant, d: Details): Hex;
  /** Seal the restaurant’s own entry (only the restaurant reads it). */
  sealEntry(r: Restaurant, d: Details): Hex;
  /** Seal a message on a booking to the other side ("0x" when either side has no key). */
  sealNote(r: Restaurant, b: Booking, text: string): Hex;
  /** This person’s public key for sealed messages ("0x00…" when none). */
  publicKey(): Hex;
}

const ZERO = ("0x" + "00".repeat(32)) as Hex;

export function liveOpener(keys: KeyPair | null, me: () => string | null, random: (n: number) => Uint8Array): Opener {
  const tryOpen = (key: Uint8Array | null, body: string) => { if (!key || isZero(body)) return null; try { return open(key, fromHex(body)); } catch { return null; } };
  const theirs = (r: Restaurant, b: Booking) => (me() && r.owner === me() ? b.guestKey : r.sealKey);
  return {
    details(r, b) {
      if (!keys) return null;
      const who = me();
      if (!who) return null;
      if (r.owner === who) {
        if (b.guest === "") return unpackDetails(tryOpen(threadKey(keys.secret, keys.public, entryTopic(r.id)), b.details));
        return isZero(b.guestKey) ? null : unpackDetails(tryOpen(threadKey(keys.secret, fromHex(b.guestKey), detailsTopic(r.id)), b.details));
      }
      if (b.guest === who && !isZero(r.sealKey)) return unpackDetails(tryOpen(threadKey(keys.secret, fromHex(r.sealKey), detailsTopic(r.id)), b.details));
      return null;
    },
    note(r, b, _i, body) {
      const k = theirs(r, b);
      if (!keys || isZero(k)) return null;
      return tryOpen(threadKey(keys.secret, fromHex(k), bookingTopic(b.id)), body);
    },
    sealDetails(r, d) {
      if (!keys || isZero(r.sealKey)) return "0x" as Hex;
      return toHex(seal(threadKey(keys.secret, fromHex(r.sealKey), detailsTopic(r.id)), packDetails(d), random(24))) as Hex;
    },
    sealEntry(r, d) {
      if (!keys) return "0x" as Hex;
      return toHex(seal(threadKey(keys.secret, keys.public, entryTopic(r.id)), packDetails(d), random(24))) as Hex;
    },
    sealNote(r, b, text) {
      const k = theirs(r, b);
      if (!keys || isZero(k)) return "0x" as Hex;
      return toHex(seal(threadKey(keys.secret, fromHex(k), bookingTopic(b.id)), text, random(24))) as Hex;
    },
    publicKey: () => (keys ? (toHex(keys.public) as Hex) : ZERO),
  };
}

export function demoOpener(demo: Demo): Opener {
  return {
    details: (_r, b) => demo.detailsOf(b),
    note: (_r, b, i) => demo.sample.notes.get(b.id)?.[i]?.text ?? null,
    sealDetails: (_r, d) => { demo.pending = d; return "0x01" as Hex; },
    sealEntry: (_r, d) => { demo.pendingEntries.push(d); return "0x01" as Hex; },
    sealNote: (_r, b, text) => { demo.pendingNote = { id: b.id, text }; return "0x01" as Hex; },
    publicKey: () => ("0x" + "9a".repeat(32)) as Hex,
  };
}

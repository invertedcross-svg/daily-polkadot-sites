// The one thing the first screen offers under its buttons: the chat, the reminder or a copy to keep,
// each at the moment it helps.

import { current, worked, type Shift } from "../domain/shifts.ts";

export type Offer = "chat" | "remind" | "keep";
export interface Known {
  /** She has been shown the way to the chat. */
  chat: boolean;
  /** The minute she is asked about lunch, or null. */
  remind: number | null;
  /** Lines her newest copy covers. */
  kept: number;
}
/** A week of shifts: long enough to know whether she forgets. */
const WEEK = 5;

export function offerFor(all: readonly Shift[], lines: number, now: number, k: Known): Offer | null {
  const shift = current(all, now);
  // She just tapped "No lunch" in the page: next time it can be two words in the chat.
  if (!k.chat && shift && worked(shift)) return "chat";
  // Done for the day, so the reminder is for tomorrow.
  if (k.remind === null && !shift && all.length >= WEEK) return "remind";
  return lines > k.kept ? "keep" : null;
}

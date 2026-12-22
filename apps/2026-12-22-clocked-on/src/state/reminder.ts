// "Did you get lunch?" as a notification at her usual time. It is scheduled when she clocks in, because
// the app may stop the chat worker before lunch, and taken back once she has answered.

import type { KV } from "../chain/ports.ts";
import { isLunch, type Kind } from "../domain/shifts.ts";

export interface Bell {
  ring(text: string, at: number): Promise<number | null>;
  cancel(id: number): Promise<void>;
}

/** The first time after `now` that a clock `offset` minutes ahead of UTC shows this minute of the day. */
export function nextAt(now: number, minute: number, offset: number): number {
  const day = 86_400, today = Math.floor((now + offset * 60) / day) * day - offset * 60 + minute * 60;
  return today > now ? today : today + day;
}

export const reminder = (kv: KV): Promise<number | null> => kv.get<number>("remind");
export const setReminder = (kv: KV, minute: number | null): Promise<void> => kv.set("remind", minute);

/** After each line. A shift that starts within an hour of the reminder, or past it, gets none. */
export async function afterLine(kv: KV, bell: Bell, kind: Kind, now: number, offset: number, text: string): Promise<void> {
  const minute = await reminder(kv);
  if (kind === "in" && minute !== null) {
    const at = nextAt(now, minute, offset);
    if (at - now < 3600 || at - now > 12 * 3600) return;
    await kv.set("bell", await bell.ring(text, at));
  }
  if (isLunch(kind) || kind === "out") {
    const id = await kv.get<number>("bell");
    if (id !== null) { await kv.set("bell", null); await bell.cancel(id); }
  }
}

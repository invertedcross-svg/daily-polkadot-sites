// Plain text in and out of a room. Neither phone app draws the SDK's `Actions` messages, so options
// are numbered lines, and a typed number or an option's own words picks one.

export interface Option { id: string; title: string }

/** `text`, then the options as "1. Title" lines under `ask`. */
export const withOptions = (text: string, options: readonly Option[], ask: string): string =>
  (options.length === 0 ? text : `${text}\n\n${ask}\n${options.map((o, i) => `${i + 1}. ${o.title}`).join("\n")}`);

const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}$. ]+/gu, "").replace(/\s+/g, " ").replace(/[. ]+$/, "").trim();

/** The option a message picks: "2", "2." or the option's words, whole or from their start. */
export function pick(text: string, options: readonly Option[]): Option | null {
  const said = plain(text);
  if (/^\d{1,2}$/.test(said)) return options[Number(said) - 1] ?? null;
  if (said === "") return null;
  // "yes" is enough for "Yes, I saw it".
  return options.find((o) => plain(o.title) === said || (o.title.includes(",") && plain(o.title.split(",")[0]!) === said)) ?? (said.length >= 4 ? options.find((o) => plain(o.title).startsWith(said)) : undefined) ?? null;
}

/** One line for the chat list. The host refuses control and direction characters. */
export const listLine = (s: string, max = 100): string =>
  s.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** A typed message from the chat manager's action stream, or null for anything else. */
export function typedMessage(a: unknown): { roomId: string; text: string } | null {
  const o = a as { roomId?: unknown; payload?: { tag?: unknown; value?: { tag?: unknown; value?: { text?: unknown } } } } | null;
  if (typeof o?.roomId !== "string" || o.payload?.tag !== "MessagePosted" || o.payload.value?.tag !== "Text") return null;
  const text = o.payload.value.value?.text;
  return typeof text === "string" ? { roomId: o.roomId, text } : null;
}

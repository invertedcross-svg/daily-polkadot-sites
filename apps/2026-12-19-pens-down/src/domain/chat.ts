// What a team types in the quiz's room, as commands for its sheet. People type the way they write
// on paper: "4 Ulaanbaatar", "4. Ulaanbaatar", "Q4: Ulaanbaatar", several answers on several lines
// or with semicolons ("1 Paris; 2 Rome"), "hand in" when they're happy. A bare number picks one of
// the numbered options the bot offered. Nothing here throws, whatever is typed.

import { MAX_ANSWER } from "./answers.ts";

export type Command =
  | { kind: "answer"; q: number; text: string } // q is 1-based
  | { kind: "clear"; q: number }
  | { kind: "handin" }
  | { kind: "sheet" }
  | { kind: "pick"; n: number }
  | { kind: "help" }
  | { kind: "unknown" };

const HELP = new Set(["help", "?", "h", "commands"]);
const HANDIN = new Set(["hand in", "handin", "hand-in", "hand it in", "submit", "done", "hand in sheet", "hand in our sheet"]);
const SHEET = new Set(["sheet", "show", "show sheet", "show my sheet", "show our sheet", "my sheet", "our sheet", "my answers", "our answers", "answers"]);
const CLEAR_MARKS = new Set(["?", "-", "\u2013", "\u2014"]);

/** An answer as kept: trimmed and cut to MAX_ANSWER characters (never half a character). */
export function cutAnswer(text: string): string {
  return Array.from(text.trim()).slice(0, MAX_ANSWER).join("").trim();
}

function parseOne(raw: string, questions: number): Command {
  const word = raw.toLowerCase().replace(/\s+/g, " ").replace(/^\//, "").replace(/[.!]+$/, "").trim();
  if (HELP.has(word)) return { kind: "help" };
  if (HANDIN.has(word)) return { kind: "handin" };
  if (SHEET.has(word)) return { kind: "sheet" };

  const inRange = (q: number) => Number.isSafeInteger(q) && q >= 1 && q <= questions;

  const clear = /^clear\s*(?:q(?:uestion)?\s*|#\s*)?(\d{1,6})$/.exec(word);
  if (clear) {
    const q = Number(clear[1]);
    return inRange(q) ? { kind: "clear", q } : { kind: "unknown" };
  }

  const m = /^(q(?:uestion)?\s*|#\s*)?(\d{1,6})([\s\S]*)$/i.exec(raw);
  if (!m) return { kind: "unknown" };
  const prefixed = m[1] !== undefined && m[1] !== "";
  const n = Number(m[2]);
  const rest = m[3];
  if (rest === "") return !prefixed && n >= 1 ? { kind: "pick", n } : { kind: "unknown" };

  const r = /^(\s*)([.:)]|[-\u2013\u2014](?=\s|$))?\s*([\s\S]*)$/.exec(rest);
  if (!r) return { kind: "unknown" };
  const lead = r[1];
  const sep: string | undefined = r[2];
  const text = r[3].trim();
  if (sep === undefined && lead === "") return { kind: "unknown" }; // "4abc", "1990s"
  if (sep === "." && lead === "" && /^\.\d/.test(rest)) return { kind: "unknown" }; // "4.5"
  if (text === "") {
    if (sep !== undefined && "-\u2013\u2014".includes(sep)) return inRange(n) ? { kind: "clear", q: n } : { kind: "unknown" };
    return !prefixed && n >= 1 ? { kind: "pick", n } : { kind: "unknown" }; // "4." or "4)" picks option 4
  }
  if (!inRange(n)) return { kind: "unknown" };
  if (CLEAR_MARKS.has(text)) return { kind: "clear", q: n };
  return { kind: "answer", q: n, text: cutAnswer(text) };
}

/**
 * The commands in one message, in order: one per line or per ";"-separated part. Empty parts are
 * skipped, so an empty message gives none. Question numbers outside 1..questions are "unknown".
 */
export function parseTeamMessage(text: string, questions: number): Command[] {
  const out: Command[] = [];
  for (const part of String(text).split(/[\r\n;]+/)) {
    const raw = part.trim();
    if (raw !== "") out.push(parseOne(raw, questions));
  }
  return out;
}

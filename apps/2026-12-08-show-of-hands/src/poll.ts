// Pure poll logic for Show of Hands: no DOM, no chain. Tested in tools/test-poll.ts.

/** Limits enforced by the ShowOfHands contract (keep in step with contracts/ShowOfHands.sol). */
export const LIMITS = {
  questionBytes: 140,
  optionBytes: 60,
  minOptions: 2,
  maxOptions: 6,
  minMinutes: 5,
  maxMinutes: 30 * 24 * 60,
} as const;

export interface Poll {
  id: number;
  creator: string;
  opensAt: number; // seconds
  closesAt: number; // seconds
  now: number; // the chain's clock when read, seconds
  voters: number;
  question: string;
  options: string[];
  counts: number[];
}

export interface Summary {
  id: number;
  question: string;
  closesAt: number;
  voters: number;
  creator: string;
}

export const DURATIONS = [
  { key: "1h", label: "1 hour", minutes: 60 },
  { key: "1d", label: "1 day", minutes: 24 * 60 },
  { key: "3d", label: "3 days", minutes: 3 * 24 * 60 },
  { key: "1w", label: "1 week", minutes: 7 * 24 * 60 },
] as const;

const enc = new TextEncoder();
export const byteLength = (s: string) => enc.encode(s).length;

/** Trim and squash inner runs of whitespace, as the text will be stored. */
export const clean = (s: string) => s.replace(/\s+/g, " ").trim();

export interface Draft {
  question: string;
  options: string[];
  minutes: number;
}

export interface DraftCheck {
  ok: boolean;
  question?: string;
  /** One message per option field (index-aligned), empty string when fine. */
  options: string[];
  form?: string;
}

/** Validate a draft the way the contract will, with plain-language messages. */
export function checkDraft(d: Draft): DraftCheck {
  const out: DraftCheck = { ok: true, options: d.options.map(() => "") };
  const q = clean(d.question);
  if (!q) out.question = "Write the question you want the room to answer.";
  else if (byteLength(q) > LIMITS.questionBytes) out.question = `Keep the question under ${LIMITS.questionBytes} characters. It's ${byteLength(q)} now.`;
  const filled = d.options.map(clean);
  const seen = new Map<string, number>();
  filled.forEach((o, i) => {
    if (!o) return;
    if (byteLength(o) > LIMITS.optionBytes) out.options[i] = `Keep answers under ${LIMITS.optionBytes} characters.`;
    const k = o.toLocaleLowerCase();
    if (seen.has(k)) out.options[i] = "This answer is already on the list.";
    else seen.set(k, i);
  });
  const count = filled.filter(Boolean).length;
  if (count < LIMITS.minOptions) out.form = "Add at least two answers to choose between.";
  if (count > LIMITS.maxOptions) out.form = `A poll can have up to ${LIMITS.maxOptions} answers.`;
  if (d.minutes < LIMITS.minMinutes || d.minutes > LIMITS.maxMinutes) out.form = "Pick when the poll should close.";
  out.ok = !out.question && !out.form && out.options.every((m) => !m);
  return out;
}

/** The exact arguments the contract receives, or null if the draft isn't valid. */
export function toArgs(d: Draft): { question: string; options: string[]; minutes: number } | null {
  if (!checkDraft(d).ok) return null;
  return { question: clean(d.question), options: d.options.map(clean).filter(Boolean), minutes: d.minutes };
}

/**
 * Whole-number percentages that always add up to 100 (largest remainder method),
 * so the bars never read 33 + 33 + 33. All zeros when nobody has voted.
 */
export function percentages(counts: number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total === 0) return counts.map(() => 0);
  const raw = counts.map((c) => (c * 100) / total);
  const floor = raw.map(Math.floor);
  let left = 100 - floor.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) { if (left <= 0) break; floor[i]++; left--; }
  return floor;
}

/** Indexes of the answers with the most hands; empty when nobody has voted. */
export function leaders(counts: number[]): number[] {
  const max = Math.max(0, ...counts);
  if (max === 0) return [];
  return counts.flatMap((c, i) => (c === max ? [i] : []));
}

export const isOpen = (p: Pick<Poll, "closesAt" | "now">, localDrift = 0) => p.now + localDrift < p.closesAt;

/** "4 h 12 min left", "2 days left", "Closed". */
export function timeLeft(secondsLeft: number): string {
  if (secondsLeft <= 0) return "Closed";
  const m = Math.ceil(secondsLeft / 60);
  if (m < 60) return `${m} min left`;
  const h = Math.floor(m / 60), rm = m % 60;
  if (h < 24) return rm ? `${h} h ${rm} min left` : `${h} h left`;
  const d = Math.floor(h / 24), rh = h % 24;
  if (d < 3 && rh) return `${d} day${d > 1 ? "s" : ""} ${rh} h left`;
  return `${d} days left`;
}

/** 0 to 1: how much of the voting window has passed. */
export function elapsed(p: Pick<Poll, "opensAt" | "closesAt" | "now">): number {
  const span = p.closesAt - p.opensAt;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (p.now - p.opensAt) / span));
}

/** The headline under a poll: who's ahead, a tie, a decision, or nobody yet. */
export function verdict(p: Pick<Poll, "options" | "counts" | "closesAt" | "now">): string {
  const lead = leaders(p.counts);
  const open = isOpen(p);
  if (!lead.length) return open ? "No hands yet" : "Closed with no hands raised";
  if (lead.length > 1) {
    const names = lead.map((i) => p.options[i]);
    if (names.join("").length > 44) return open ? `${["", "", "Two", "Three", "Four", "Five", "Six"][names.length]} answers are tied` : `Closed in a ${names.length}-way tie`;
    const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    return open ? `${list} are tied` : `Closed in a tie: ${list}`;
  }
  return open ? `${p.options[lead[0]]} is leading` : `Decided: ${p.options[lead[0]]}`;
}

/** Read "#p=12" from a location hash. */
export function pollIdFromHash(hash: string): number | null {
  const m = /^#p=(\d{1,9})$/.exec(hash);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 ? n : null;
}

export const shortAddr = (a: string, n = 4) => (a.length > 2 * n + 3 ? `${a.slice(0, n + (a.startsWith("0x") ? 2 : 0))}…${a.slice(-n)}` : a);

/** Plain words for each contract error. */
export const ERROR_WORDS: Record<string, string> = {
  QuestionEmpty: "The question is empty.",
  QuestionTooLong: `The question is longer than ${LIMITS.questionBytes} characters.`,
  TooFewOptions: "A poll needs at least two answers.",
  TooManyOptions: `A poll can have up to ${LIMITS.maxOptions} answers.`,
  OptionEmpty: "One of the answers is empty.",
  OptionTooLong: `One of the answers is longer than ${LIMITS.optionBytes} characters.`,
  DuplicateOption: "Two answers are the same.",
  DurationOutOfRange: "The closing time is outside what a poll allows (5 minutes to 30 days).",
  NoSuchPoll: "There's no poll with this number on Paseo.",
  PollClosed: "This poll has closed, so hands can't be raised or moved.",
  NoSuchOption: "That answer isn't on this poll.",
  SameChoice: "Your hand is already on that answer.",
};

/** A local poll for trying the app without the Polkadot app. Nothing is sent. */
export function samplePoll(nowSec: number): Poll {
  return {
    id: 0,
    creator: "0x5a1e5a1e5a1e5a1e5a1e5a1e5a1e5a1e5a1e0001",
    opensAt: nowSec - 3 * 3600,
    closesAt: nowSec + 21 * 3600 + 25 * 60,
    now: nowSec,
    voters: 11,
    question: "Where should Friday's team lunch be?",
    options: ["The Thai place on Merchant Street", "Tacos by the harbour", "Pizza in the office", "Salad bar, quick and light"],
    counts: [4, 5, 1, 1],
  };
}

/** Apply a hand (option index) for one voter to a poll copy, moving it if they had one. */
export function applyHand(p: Poll, prev: number | null, next: number): Poll {
  const counts = p.counts.slice();
  let voters = p.voters;
  if (prev === null) voters++;
  else counts[prev] = Math.max(0, counts[prev] - 1);
  counts[next]++;
  return { ...p, counts, voters };
}

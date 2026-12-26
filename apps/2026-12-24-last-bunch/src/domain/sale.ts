// One stall's falling price, exactly as contracts/LastBunch.sol has it. Pure: no SDK, no clock.
// Times are unix seconds, money is CASH base units.

export interface Terms {
  stall: string;
  /** Where it stands, in the grower's words. */
  place: string;
  what: string;
  count: number;
  /** The price starts here, loses `step` every `every` seconds, and never goes under `floor`. */
  from: bigint;
  floor: bigint;
  step: bigint;
  every: number;
  closesAt: number;
  collectBy: number;
}

/** "waiting": paid, nothing handed over yet. "collected": has the flowers. "returned": has the money back. */
export type Claim = "waiting" | "collected" | "returned";
export interface Yes { who: string; paid: bigint; at: number; state: Claim; name: string }

export interface Sale extends Terms {
  id: number;
  grower: string;
  openedAt: number;
  /** When the last bunch went. 0 while there are bunches left. */
  stoppedAt: number;
  lastPrice: bigint;
  /** When a buyer last said they had their flowers. 0 before the first. */
  handedAt: number;
  /** Bunches sold for coins at the stall. */
  byHand: number;
  collected: number;
  settled: number;
  /** The grower called it off. */
  off: boolean;
  yeses: readonly Yes[];
}

/** The contract's refusals, by its own error names. */
export type No =
  | "BadWords" | "BadCount" | "BadPrice" | "BadTimes" | "NotYours" | "OwnStall" | "NotRunning" | "StillFalling" | "OneEach"
  | "PriceMoved" | "NotThatMany" | "NoYes" | "AlreadyDone" | "TooLate" | "TooEarly" | "SomebodyThere" | "NothingToSettle";
/** A move's outcome: the sale after it and the CASH it hands out, or the name of the refusal. */
export type Moved = { sale: Sale; pays: readonly { to: string; amount: bigint }[] } | No;

const HALF_DAY = 12 * 3600;
export const MOST_BUNCHES = 60;
export const [STALL_BYTES, PLACE_BYTES, WHAT_BYTES, NAME_BYTES] = [40, 48, 60, 24];
/** One hand-over is the sign that the grower is there, for this long. */
export const THERE = 900;
export const bytes = (text: string) => new TextEncoder().encode(text).length;
const fits = (text: string, max: number) => { const n = bytes(text); return n > 0 && n <= max; };

// ---------------------------------------------------------------- reading a sale

type Clock = Pick<Sale, "from" | "floor" | "step" | "every" | "openedAt">;

export function priceAt(s: Clock, at: number): bigint {
  const fallen = BigInt(Math.floor(Math.max(0, at - s.openedAt) / s.every)) * s.step;
  return fallen >= s.from - s.floor ? s.floor : s.from - fallen;
}

export const left = (s: Sale) => s.count - s.byHand - s.yeses.length;
export const running = (s: Sale, now: number) => !s.off && s.stoppedAt === 0 && now < s.closesAt;
/** What everybody pays: where the last bunch stopped it, or where the clock was when it closed. */
export const lastPrice = (s: Sale) => (s.stoppedAt !== 0 ? s.lastPrice : priceAt(s, s.closesAt - 1));
export const priceNow = (s: Sale, now: number) => (running(s, now) ? priceAt(s, now) : lastPrice(s));

/** The next fall while the sale runs, or null when the price has reached its lowest. */
export function nextFall(s: Sale, now: number): { at: number; price: bigint } | null {
  if (!running(s, now) || priceAt(s, now) === s.floor) return null;
  const at = s.openedAt + (Math.floor(Math.max(0, now - s.openedAt) / s.every) + 1) * s.every;
  return at < s.closesAt ? { at, price: priceAt(s, at) } : null;
}

/** The first moment the price is at or under `price`, if bunches last. Null when it closes first. */
export function reaches(s: Clock & { closesAt: number }, price: bigint): number | null {
  if (price >= s.from) return s.openedAt;
  if (price < s.floor) return null;
  const falls = (s.from - price + s.step - 1n) / s.step;
  const at = s.openedAt + Number(falls) * s.every;
  return at < s.closesAt ? at : null;
}

export const yesOf = (s: Sale, who: string | null) => s.yeses.find((y) => y.who === who?.toLowerCase()) ?? null;
/** What comes back to someone who paid `paid`. */
export const back = (s: Sale, y: Yes) => (s.off || y.state === "returned" ? y.paid : y.paid - lastPrice(s));

/** What the grower has been paid through the page, and what is still to come. */
export function takings(s: Sale): { got: bigint; coming: bigint; byHandFrom: number } {
  if (s.off) return { got: 0n, coming: 0n, byHandFrom: s.byHand };
  const n = (state: Claim) => BigInt(s.yeses.filter((y) => y.state === state).length);
  return { got: n("collected") * lastPrice(s), coming: n("waiting") * lastPrice(s), byHandFrom: s.byHand };
}

/** Something settle() can still do: refunds after a call-off, or money left after collecting ended. */
export const canSettle = (s: Sale, now: number) => (s.off || now > s.collectBy) && s.yeses.slice(s.settled).some((y) => y.state === "waiting");

// ---------------------------------------------------------------- the moves

export function open(t: Terms, id: number, grower: string, now: number): Sale | No {
  if (!fits(t.stall, STALL_BYTES) || !fits(t.place, PLACE_BYTES) || !fits(t.what, WHAT_BYTES)) return "BadWords";
  if (t.count < 1 || t.count > MOST_BUNCHES) return "BadCount";
  if (t.floor <= 0n || t.from < t.floor || t.step <= 0n) return "BadPrice";
  if (t.every < 60 || t.closesAt <= now || t.closesAt > now + HALF_DAY) return "BadTimes";
  if (t.collectBy < t.closesAt || t.collectBy > t.closesAt + HALF_DAY) return "BadTimes";
  return { ...t, id, grower, openedAt: now, stoppedAt: 0, handedAt: 0, lastPrice: 0n, byHand: 0, collected: 0, settled: 0, off: false, yeses: [] };
}

const stopIfEmpty = (s: Sale, now: number): Sale => (left(s) === 0 ? { ...s, stoppedAt: now, lastPrice: priceAt(s, now) } : s);

/** Takes a bunch at the price of this moment, never over `most`. The caller pays `price`. */
export function sayYes(s: Sale, who: string, most: bigint, name: string, now: number): { sale: Sale; price: bigint } | No {
  if (!running(s, now)) return "NotRunning";
  if (who === s.grower) return "OwnStall";
  if (yesOf(s, who)) return "OneEach";
  if (!fits(name, NAME_BYTES)) return "BadWords";
  const price = priceAt(s, now);
  if (price > most) return "PriceMoved";
  return { sale: stopIfEmpty({ ...s, yeses: [...s.yeses, { who, paid: price, at: now, state: "waiting", name }] }, now), price };
}

export function sellByHand(s: Sale, who: string, bunches: number, now: number): Moved {
  if (who !== s.grower) return "NotYours";
  if (!running(s, now)) return "NotRunning";
  if (bunches < 1 || bunches > left(s)) return "NotThatMany";
  return { sale: stopIfEmpty({ ...s, byHand: s.byHand + bunches }, now), pays: [] };
}

export function callOff(s: Sale, who: string, now: number): Moved {
  if (who !== s.grower) return "NotYours";
  if (s.off || s.collected > 0) return "AlreadyDone";
  if (now > s.collectBy) return "TooLate";
  return { sale: { ...s, off: true }, pays: [] };
}

function claim(s: Sale, who: string, now: number, state: Claim): { sale: Sale; yes: Yes } | No {
  const yes = yesOf(s, who);
  if (!yes) return "NoYes";
  if (s.off || yes.state !== "waiting") return "AlreadyDone";
  if (running(s, now)) return "StillFalling";
  return { yes, sale: { ...s, yeses: s.yeses.map((y) => (y === yes ? { ...y, state } : y)) } };
}

/** "I have my flowers": the grower gets the last price, the buyer the difference. */
export function collect(s: Sale, who: string, now: number): Moved {
  const c = claim(s, who, now, "collected");
  if (typeof c === "string") return c;
  const last = lastPrice(s);
  return { sale: { ...c.sale, collected: s.collected + 1, handedAt: now }, pays: [{ to: s.grower, amount: last }, { to: who, amount: c.yes.paid - last }] };
}

/** "Nobody was at the stall": everything back, and this account can never say yes there again. Not while others are being served. */
export function nobodyThere(s: Sale, who: string, now: number): Moved {
  const c = claim(s, who, now, "returned");
  if (typeof c === "string") return c;
  if (now > s.collectBy) return "TooLate";
  if (now < s.handedAt + THERE) return "SomebodyThere";
  return { sale: c.sale, pays: [{ to: who, amount: c.yes.paid }] };
}

/** Anyone can call it: refunds after a call-off, or what is left once collecting has ended. */
export function settle(s: Sale, most: number, now: number): Moved {
  if (!s.off && now <= s.collectBy) return "TooEarly";
  const end = Math.min(s.settled + most, s.yeses.length);
  if (s.settled >= end) return "NothingToSettle";
  const last = s.off ? 0n : lastPrice(s);
  const due = s.yeses.slice(s.settled, end).filter((y) => y.state === "waiting");
  return {
    sale: { ...s, settled: end, yeses: s.yeses.map((y) => (due.includes(y) ? { ...y, state: s.off ? "returned" : "collected" } : y)) },
    pays: [...due.map((y) => ({ to: y.who, amount: y.paid - last })), { to: s.grower, amount: last * BigInt(due.length) }],
  };
}

// ---------------------------------------------------------------- opening a stall

const EVERY = 180;
const NICKEL = 50_000n;
/**
 * The fall a grower gets from three answers: every three minutes, in whole nickels, reaching the
 * lowest price about four fifths of the way through, so it stays there for the last few minutes.
 */
export function fallFor(from: bigint, floor: bigint, minutes: number): { every: number; step: bigint } {
  const falls = BigInt(Math.max(1, Math.floor((minutes * 60 * 0.8) / EVERY)));
  const exact = from > floor ? (from - floor + falls - 1n) / falls : 0n;
  const step = ((exact + NICKEL - 1n) / NICKEL) * NICKEL;
  return { every: EVERY, step: step > 0n ? step : NICKEL };
}

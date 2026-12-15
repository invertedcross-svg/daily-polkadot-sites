// Editing a bid keeps it valid at every moment: the amounts always add up to the rent.

/** Set one room to `target` (clamped to what's possible) and take or give the difference evenly across the other rooms, never below zero. */
export function setRoom(values: number[], room: number, target: number, rent: number): number[] {
  const out = values.slice();
  const others = out.map((_, i) => i).filter((i) => i !== room);
  const othersTotal = others.reduce((a, i) => a + out[i]!, 0);
  const t = Math.max(0, Math.min(Math.round(target), out[room]! + othersTotal));
  let delta = t - out[room]!; // > 0: take from others; < 0: give to others
  out[room] = t;
  if (delta < 0) {
    spread(out, others, -delta, () => true);
    return out;
  }
  while (delta > 0) {
    const able = others.filter((i) => out[i]! > 0);
    if (!able.length) break;
    const share = Math.max(1, Math.floor(delta / able.length));
    for (const i of able) {
      const take = Math.min(share, out[i]!, delta);
      out[i]! -= take;
      delta -= take;
      if (!delta) break;
    }
  }
  if (out.reduce((a, b) => a + b, 0) !== rent) throw new Error("split lost track of the rent");
  return out;
}

function spread(out: number[], rooms: number[], amount: number, ok: (i: number) => boolean) {
  const eligible = rooms.filter(ok);
  const each = Math.floor(amount / eligible.length);
  let rest = amount - each * eligible.length;
  for (const i of eligible) { out[i]! += each + (rest > 0 ? 1 : 0); if (rest > 0) rest--; }
}

/** Move value across the boundary between room k and room k+1 (the ribbon's divider k). */
export function moveDivider(values: number[], k: number, position: number): number[] {
  const out = values.slice();
  const before = out.slice(0, k).reduce((a, b) => a + b, 0);
  const pair = out[k]! + out[k + 1]!;
  const left = Math.max(0, Math.min(pair, Math.round(position - before)));
  out[k] = left;
  out[k + 1] = pair - left;
  return out;
}

/** Where divider k sits, as an amount from the start of the ribbon. */
export function dividerAt(values: number[], k: number): number {
  return values.slice(0, k + 1).reduce((a, b) => a + b, 0);
}

// Reads "At Last 3", "$2 on moon river" or "piano man" as a song on the list and an amount.

import { parseCash } from "./cash.ts";

export interface Asked { song: number | null; amount: bigint | null; /** What was typed as the title. */ title: string; /** Titles it may have meant. */ near: number[] }

const plain = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();

/** Letters to change, add or drop to get from one word to the other. */
function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

function find(said: string, songs: readonly string[]): { song: number | null; near: number[] } {
  const all = songs.map(plain);
  const same = all.indexOf(said);
  if (same >= 0) return { song: same, near: [] };
  if (said.length < 2) return { song: null, near: [] };
  const inside = all.flatMap((t, i) => (t.includes(said) ? [i] : []));
  if (inside.length === 1) return { song: inside[0]!, near: [] };
  const near = inside.length > 0 ? inside : all.map((t, i) => [apart(said, t), i] as const).filter(([d, i]) => d <= Math.max(1, Math.floor(all[i]!.length / 4))).sort((x, y) => x[0] - y[0]).map(([, i]) => i);
  return { song: null, near: near.slice(0, 3) };
}

export function readAsk(text: string, songs: readonly string[]): Asked {
  const t = text.trim().slice(0, 200);
  const whole = find(plain(t), songs);
  if (whole.song !== null && plain(songs[whole.song]!) === plain(t)) return { song: whole.song, amount: null, title: t, near: [] };
  const last = /^(.*?)[\s,:]+(?:for\s+)?(\$?\s?\d[\d,.]*)$/i.exec(t), first = /^(?:put\s+)?(\$?\s?\d[\d,.]*)\s+(?:dollars?\s+)?(?:on\s+)?(.+)$/i.exec(t);
  const [title, sum] = last ? [last[1]!, last[2]!] : first ? [first[2]!, first[1]!] : [t, ""];
  return { ...find(plain(title), songs), amount: sum ? parseCash(sum.replace(/[.,]+$/, "")) : null, title: title.trim() };
}

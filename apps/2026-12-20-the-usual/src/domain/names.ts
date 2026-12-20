// Names on chain. The contract keeps a quiz's and a team's name as bytes32: UTF-8, right-padded
// with zero bytes. Long names are cut at a character boundary so a name never ends in half a letter.

export const NAME_BYTES = 32;

/** The name as bytes32: trimmed, UTF-8, cut to whole characters within 32 bytes, zero-padded. */
export function nameToBytes32(s: string): `0x${string}` {
  const enc = new TextEncoder();
  const out = new Uint8Array(NAME_BYTES);
  let used = 0;
  for (const ch of s.trim()) {
    const b = enc.encode(ch);
    if (used + b.length > NAME_BYTES) break;
    out.set(b, used);
    used += b.length;
  }
  return `0x${Array.from(out, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** The name in a bytes32 (or any hex): trailing zero bytes dropped, bad UTF-8 shown as "\uFFFD". */
export function bytes32ToName(h: string): string {
  const hex = h.startsWith("0x") || h.startsWith("0X") ? h.slice(2) : h;
  if (hex.length % 2 !== 0 || /[^0-9a-f]/i.test(hex)) return "";
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  let end = bytes.length;
  while (end > 0 && bytes[end - 1] === 0) end--;
  return new TextDecoder("utf-8", { fatal: false, ignoreBOM: true }).decode(bytes.subarray(0, end));
}

/** How many bytes a name takes on chain before cutting (for a "too long" hint). */
export const nameBytes = (s: string) => new TextEncoder().encode(s.trim()).length;

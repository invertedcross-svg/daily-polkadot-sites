// Small shared pieces for the screens. initials() and copy() follow Room Draw in this repo.
import { h } from "../ui/dom.ts";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts.at(-1)![0] : "")).toUpperCase();
}

export const short = (addr: string) => `${addr.slice(0, 6)}…${addr.slice(-4)}`;

/** Copy text, with a fallback for webviews without the async clipboard. */
export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back */ }
  try {
    const ta = h("textarea", { value: text, readonly: true, style: "position:fixed;opacity:0" });
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch { return false; }
}

/** A day and time in the viewer's own words: "Tue 22 Dec, 19:00". */
export function longWhen(unix: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(unix * 1000));
  } catch { return new Date(unix * 1000).toLocaleString(); }
}

/** Loading placeholder blocks while Paseo answers. */
export function skeleton(lines = 3): HTMLElement {
  return h("section.page.skeleton", { "aria-label": "Loading" },
    h("div.sk.sk-eyebrow"), h("div.sk.sk-title"),
    Array.from({ length: lines }, () => h("div.sk.sk-line")),
    h("div.sk.sk-block"));
}

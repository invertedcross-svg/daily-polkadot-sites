import { h } from "../ui/dom.ts";
import type { Step } from "../state/view.ts";

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const when = (unix: number) => dayFmt.format(new Date(unix * 1000));

export function stepper(steps: Step[]): HTMLElement {
  const cur = steps.find((s) => s.state === "current" || s.state === "stuck");
  return h("ol.stepper", { "aria-label": `Progress: ${cur ? cur.label : "all done"}` },
    steps.map((s, i) => h("li", { class: `step ${s.state}`, "aria-current": s.state === "current" ? "step" : undefined },
      h("span.step-dot", { "aria-hidden": "true" }, s.state === "done" ? "✓" : s.state === "stuck" ? "!" : String(i + 1)),
      h("span.step-label", s.label),
      h("span.sr-only", s.state === "done" ? " (done)" : s.state === "stuck" ? " (stopped)" : s.state === "current" ? " (now)" : ""),
    )));
}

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

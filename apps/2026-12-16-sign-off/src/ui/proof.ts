// The review clock: the job's money as one bar in a crop-marked proof panel, split into kickoff
// and rest, with the one clock that's running under it. Held money is printed a hair out of
// register (the magenta plate offset from its key outline); paid money snaps into register.

import { euros } from "../domain/money.ts";
import { span } from "../domain/clock.ts";
import type { JobView } from "../state/view.ts";
import { h } from "./dom.ts";

type PartState = "open" | "held" | "ready" | "paid" | "back";

function parts(v: JobView): { kickoff: PartState; rest: PartState } {
  const j = v.job;
  if (j.phase === "open" || j.phase === "cancelled") return { kickoff: "open", rest: "open" };
  const kickoff: PartState = j.kickoffPaid ? "paid" : j.phase === "refunded" ? "back" : "held";
  const rest: PartState = j.phase === "paid" ? "paid" : j.phase === "refunded" ? "back" : v.tone === "ready" ? "ready" : "held";
  return { kickoff, rest };
}

const WORD: Record<PartState, string> = { open: "Not locked yet", held: "Held", ready: "Ready to collect", paid: "Paid", back: "Back" };

/** "4d 03h", "5h 12m", "12m", "0m". */
export function countdown(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const d = Math.floor(s / 86_400), hh = Math.floor((s % 86_400) / 3600), mm = Math.floor((s % 3600) / 60);
  const p = (n: number) => String(n).padStart(2, "0");
  if (d) return `${d}d ${p(hh)}h`;
  if (hh) return `${hh}h ${p(mm)}m`;
  return `${mm}m`;
}

function headline(v: JobView): { label: string; amount: bigint } {
  const m = v.money;
  const you = v.role === "freelancer";
  switch (v.job.phase) {
    case "open": return { label: v.role === "invitee" ? "To lock" : "Waiting to be locked", amount: m.total };
    case "cancelled": return { label: "Withdrawn", amount: m.total };
    case "paid": return { label: you ? "Paid to you" : `Paid to ${v.freelancer}`, amount: m.toFreelancer };
    case "refunded": return { label: v.role === "client" ? (m.waitingBack ? "Yours to take back" : "Back to you") : `Back to ${v.client}`, amount: m.toClient };
    default:
      if (v.tone === "ready") return { label: you ? "Ready for you to collect" : `Ready for ${v.freelancer} to collect`, amount: v.job.amount - v.job.kickoff };
      return { label: "Held by the contract", amount: m.held };
  }
}

export function proofPanel(v: JobView, now: number): HTMLElement {
  const j = v.job;
  const p = parts(v);
  const head = headline(v);
  const k = j.kickoff, rest = j.amount - j.kickoff;
  const share = k > 0n ? Number((k * 10_000n) / j.amount) / 100 : 0;
  const who = (s: PartState, part: "kickoff" | "rest") => {
    if (s === "paid") return v.role === "freelancer" ? "Paid to you" : `Paid to ${v.freelancer}`;
    if (s === "back") return v.role === "client" ? "Back to you" : `Back to ${v.client}`;
    if (s === "ready") return WORD.ready;
    if (s === "open") return WORD.open;
    return part === "kickoff" ? `${v.role === "freelancer" ? "Yours" : `${v.freelancer}'s`} on delivery` : "Held for sign-off";
  };
  const seg = (part: "kickoff" | "rest", amount: bigint, s: PartState, width: number) =>
    h("div.seg", { dataset: { state: s, part }, style: `--w:${width}` },
      h("span.seg-ink", { "aria-hidden": "true" }),
      h("span.seg-key", { "aria-hidden": "true" }),
      s === "paid" ? h("span.stamp", { "aria-hidden": "true" }, part === "rest" && j.phase === "paid" ? "Signed off" : "Paid") : null,
    );
  const legend = (part: "kickoff" | "rest", amount: bigint, s: PartState, title: string) =>
    h("div.legend-item", { dataset: { state: s } }, h("span.legend-dot", { "aria-hidden": "true" }), h("span.legend-text", h("b", `${title} ${euros(amount)}`), h("span", who(s, part))));

  const c = v.clock;
  const clockEl = c
    ? h("div.clock", { dataset: { whose: c.whose, over: c.over ? "yes" : "no", tone: v.tone } },
        h("div.clock-head",
          h("p.clock-label", c.label, c.other ? h("span.clock-other", ` · ${c.other}`) : null),
          h("p.clock-count", { "aria-hidden": "true" }, c.over ? "0m" : countdown(c.end - now)),
        ),
        h("div.track", {
          role: "meter", "aria-valuemin": "0", "aria-valuemax": String(c.end - c.start), "aria-valuenow": String(Math.max(0, Math.min(c.end - c.start, c.end - now))),
          "aria-label": c.label, "aria-valuetext": c.over ? "Time is up" : `${span(c.end - now)} left of ${c.days} day${c.days === 1 ? "" : "s"}`,
          style: `--left:${(1 - c.ratio).toFixed(4)}`,
        },
          h("span.track-fill", { "aria-hidden": "true" }),
          h("span.ticks", { "aria-hidden": "true", style: `--days:${Math.min(c.days, 14)}` }),
        ),
        h("p.clock-then", c.then),
      )
    : null;

  const summary = `${head.label}: ${euros(head.amount)} of ${euros(j.amount)}. ${p.kickoff !== "open" && k > 0n ? `Kickoff ${euros(k)}: ${who(p.kickoff, "kickoff")}. ` : ""}Rest ${euros(rest)}: ${who(p.rest, "rest")}.`;
  return h("figure.proof", { dataset: { tone: v.tone, phase: j.phase } },
    h("span.crop.tl", { "aria-hidden": "true" }), h("span.crop.tr", { "aria-hidden": "true" }), h("span.crop.bl", { "aria-hidden": "true" }), h("span.crop.br", { "aria-hidden": "true" }),
    h("div.proof-head",
      h("p.proof-label", head.label),
      h("p.proof-amount", euros(head.amount), head.amount !== j.amount ? h("span.proof-of", ` of ${euros(j.amount)}`) : null),
    ),
    h("div.bar", { "aria-hidden": "true" },
      k > 0n ? seg("kickoff", k, p.kickoff, share) : null,
      seg("rest", rest, p.rest, 100 - share),
    ),
    h("div.legend", k > 0n ? legend("kickoff", k, p.kickoff, "Kickoff") : null, legend("rest", rest, p.rest, k > 0n ? "Rest" : "All")),
    clockEl,
    h("figcaption.sr-only", summary),
  );
}

/** A loading stand-in with the panel's shape. */
export function proofSkeleton(): HTMLElement {
  return h("figure.proof.skeleton", { "aria-hidden": "true" },
    h("span.crop.tl"), h("span.crop.tr"), h("span.crop.bl"), h("span.crop.br"),
    h("div.sk.sk-line"), h("div.sk.sk-big"), h("div.sk.sk-bar"), h("div.sk.sk-line"),
  );
}

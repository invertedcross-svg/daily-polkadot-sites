// The budget sheet: the signature interaction. One row per line the voters approved. Each bar is
// the line's whole approved amount: solid green for what has been paid, hatched amber for what open
// requests hold, and, while someone writes a request, a dashed slice for the amount they're typing,
// so they see what it would leave before they ask. Bars are images with a full sentence for screen
// readers; the figures are also printed under each bar.

import { h } from "./dom.ts";
import { barOf, left, type Line } from "../domain/fund.ts";
import { dollars } from "../domain/money.ts";

export interface Preview { line: number; amount: bigint }

const pct = (x: number) => `${(x * 100).toFixed(2)}%`;

export function lineSentence(l: Line, pending = 0n): string {
  const parts = [`${dollars(l.spent)} paid`];
  if (l.held > 0n) parts.push(`${dollars(l.held)} waiting for signatures`);
  if (pending > 0n) parts.push(`${dollars(pending)} in the request you're writing`);
  const rest = left(l) - pending;
  parts.push(rest < 0n ? `${dollars(-rest)} more than the line has left` : `${dollars(rest)} left`);
  return `${l.name}: ${parts.join(", ")}, of ${dollars(l.approved)} approved.`;
}

export function bar(l: Line, pending = 0n, over = false): HTMLElement {
  const b = barOf(l, pending > left(l) ? left(l) : pending);
  return h("div.bar", { role: "img", "aria-label": lineSentence(l, pending), class: over ? "over" : undefined },
    h("i.seg.paid", { style: `width:${pct(b.spent)}` }),
    h("i.seg.held", { style: `width:${pct(b.held)}` }),
    pending > 0n ? h("i.seg.pending", { style: `width:${pct(b.pending)}` }) : null,
  );
}

export function lineRow(l: Line, i: number, opts: { preview?: Preview | null; curatorLine?: number; onPick?: (i: number) => void } = {}): HTMLElement {
  const pending = opts.preview?.line === i ? opts.preview.amount : 0n;
  const over = pending > left(l);
  const after = left(l) - pending;
  const head = h("div.line-head",
    h("span.line-name", l.name, opts.curatorLine === i ? h("span.tag", "curator pay") : null),
    h("span.line-left", { class: over ? "over" : undefined },
      h("b.num", dollars(pending ? (after < 0n ? -after : after) : left(l))),
      pending ? (over ? " over the line" : " left after this") : " left"),
  );
  const foot = h("p.line-foot",
    h("span", `${dollars(l.spent)} paid`),
    l.held > 0n ? h("span.held-words", `${dollars(l.held)} waiting`) : null,
    h("span", `of ${dollars(l.approved)}`),
  );
  const body = [head, bar(l, pending, over), foot];
  return opts.onPick
    ? h("li.line.pickable", { dataset: { line: String(i) } }, h("button.line-btn", { type: "button", "aria-pressed": String(opts.preview?.line === i), onclick: () => opts.onPick!(i) }, body))
    : h("li.line", { dataset: { line: String(i) } }, body);
}

export function budgetSheet(lines: Line[], opts: { preview?: Preview | null; curatorLine?: number; onPick?: (i: number) => void } = {}): HTMLElement {
  return h("ol.budget", { "aria-label": "Budget lines" }, lines.map((l, i) => lineRow(l, i, opts)));
}

export function legend(): HTMLElement {
  return h("p.legend", { "aria-hidden": "true" },
    h("span", h("i.key.paid"), "Paid"),
    h("span", h("i.key.held"), "Waiting for signatures"),
    h("span", h("i.key.left"), "Left"),
  );
}

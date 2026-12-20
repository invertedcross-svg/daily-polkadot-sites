// The answer sheet: a paper sheet with one ruled line per question, the question number set large
// in the margin, the team's answers in biro. While a round is open the lines are fields; once
// marked, each line carries a tick or a cross. The signature moment (DESIGN.md, "Motion") is
// handing it in: a rule sweeps down the sheet, every line locks, and the sheet lifts away.

import { h, reduceMotion } from "./dom.ts";
import { tickSvg, crossSvg } from "./pile.ts";
import { MAX_ANSWER } from "../domain/answers.ts";

export interface PaperOpts {
  round: number;
  teamName: string;
  questions: number;
  answers: string[];
  editable: boolean;
  /** Per question once marked: true right, false wrong. */
  marks?: boolean[] | null;
  onInput?: (q: number, value: string) => void;
  /** A line under the title: "8 of 8 written", "Handed in 8:06 pm", "Marked: 7 of 8". */
  note?: string;
}

export function answerSheet(o: PaperOpts): HTMLElement {
  const lines = h("ol.lines");
  for (let q = 0; q < o.questions; q++) {
    const v = o.answers[q] ?? "";
    const mark = o.marks ? o.marks[q] : null;
    const field = o.editable
      ? h("input.ans", {
          type: "text", value: v, maxLength: MAX_ANSWER, autocomplete: "off", autocapitalize: "sentences", spellcheck: false,
          enterKeyHint: q === o.questions - 1 ? "done" : "next", "aria-label": `Answer ${q + 1}`, id: `ans-${q + 1}`,
          oninput: (e: Event) => o.onInput?.(q, (e.target as HTMLInputElement).value),
          onkeydown: (e: KeyboardEvent) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const next = document.getElementById(`ans-${q + 2}`);
            if (next) (next as HTMLInputElement).focus(); else (e.target as HTMLInputElement).blur();
          },
        })
      : h("span.ans", { class: v ? undefined : "empty" }, v || "Left blank");
    lines.append(h("li.line", { class: mark === true ? "right" : mark === false ? "wrong" : undefined },
      h("label.qn", { htmlFor: o.editable ? `ans-${q + 1}` : undefined, "aria-hidden": o.editable ? undefined : "true" }, String(q + 1)),
      field,
      mark === true ? tickSvg("line-mark tick") : mark === false ? crossSvg("line-mark cross") : null,
      mark != null ? h("span.sr-only", mark ? "right" : "wrong") : null,
    ));
  }
  return h("article.paper", { "aria-label": `${o.teamName}, round ${o.round} sheet` },
    h("header.paper-head",
      h("h2.paper-round", `Round ${o.round}`),
      h("p.paper-team", o.teamName),
      o.note ? h("p.paper-note", o.note) : null,
    ),
    lines,
  );
}

/** The signature moment: a rule sweeps down the sheet, the lines lock, the sheet lifts away. */
export async function handInMoment(paper: HTMLElement | null): Promise<void> {
  if (!paper || reduceMotion()) return;
  paper.classList.add("sealing");
  const sweep = h("span.sweep", { "aria-hidden": "true" });
  paper.append(sweep);
  const lines = [...paper.querySelectorAll<HTMLElement>(".line")];
  sweep.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${paper.offsetHeight - 4}px)`, opacity: 1 }], { duration: 520, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" });
  lines.forEach((l, i) => l.animate([{ backgroundSize: "0% 2px" }, { backgroundSize: "100% 2px" }], { duration: 220, delay: 40 + i * (440 / Math.max(lines.length, 1)), easing: "ease-out", fill: "forwards" }));
  await new Promise((r) => setTimeout(r, 560));
  await paper.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-18px) rotate(-1.2deg) scale(0.97)", opacity: 1, offset: 0.4 }, { transform: "translateY(-46px) rotate(-2deg) scale(0.94)", opacity: 0 }], { duration: 420, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" }).finished.catch(() => undefined);
}

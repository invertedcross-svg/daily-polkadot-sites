// The home page. The first screen is the product's own moment, live: question 1 of the sample
// night's round 3, every team's answer falling into piles over the table, and you can tap the
// right pile. Below it, the night in the order it happens: pens down, the table, the pot, the
// chat, then how a night runs and what it can't do.

import { h, replace } from "../ui/dom.ts";
import { photo, credits } from "../ui/photo.ts";
import { pileBoard, markPile } from "../ui/pile.ts";
import { answerSheet } from "../ui/paper.ts";
import { standingsTable } from "../ui/table.ts";
import { reveal } from "../ui/motion.ts";
import type { Ctx } from "../app.ts";
import { groupAnswers } from "../domain/answers.ts";
import { formatCash } from "../domain/money.ts";
import { payouts } from "../domain/score.ts";
import { TEAMS, ROUND3, PAPER_ANSWERS, ADDR } from "../demo.ts";
import type { Quiz } from "../domain/quiz.ts";

export class HomeScreen {
  constructor(private main: HTMLElement, private ctx: Ctx) {}

  async start() {
    replace(this.main, this.first(), this.pensDown(), this.table(), this.pot(), this.chat(), this.how(), this.foot());
    reveal(this.main);
  }

  destroy() {}

  private first(): HTMLElement {
    const answers = ROUND3.map((s, i) => ({ team: i, text: s ? s[0] : PAPER_ANSWERS[i]?.[0] ?? "" })).filter((_, i) => i !== 4);
    const groups = groupAnswers(answers);
    const right = groups.map(() => false);
    const names = TEAMS.map((t) => t.name);
    const status = h("p.hero-status", { "aria-live": "polite" });
    const board = pileBoard({
      groups, teamNames: names, right, intro: true, question: 1, bare: true,
      onToggle: (g) => {
        right[g] = !right[g];
        board.classList.remove("hint");
        markPile(board.querySelector<HTMLElement>(`.pile[data-group="${g}"]`), right[g]);
        const teams = groups.filter((_, i) => right[i]).reduce((a, x) => a + x.teams.length, 0);
        status.textContent = teams ? `${teams} ${teams === 1 ? "team gets" : "teams get"} the point.` : "";
      },
    });
    // Until the first tap, a faint tick draws itself on the right pile and fades, to show what a tap does.
    board.classList.add("hero-piles", "hint");
    return h("section.hero.night-scope", { "aria-labelledby": "hero-title" },
      photo("table-round", { eager: true, decorative: true, sizes: "100vw", className: "hero-photo" }),
      h("div.hero-q", { "aria-hidden": "true" }, h("span.hero-qnum", "1"), h("span.hero-qtext", "Capital of Mongolia?")),
      h("div.hero-board", board, status),
      h("div.hero-copy",
        h("h1#hero-title", "Mark a quiz round in a minute."),
        h("div.hero-actions",
          h("a.btn.primary", { href: "#host" }, "Host a quiz night"),
          h("a.btn.ghost", { href: "#demo=marking" }, "Try the sample night"),
        ),
      ),
    );
  }

  private pensDown(): HTMLElement {
    const marks = [true, true, true, true, true, true, true, true];
    return h("section.band.split", { "aria-labelledby": "pens-title" },
      h("div.band-copy", { "data-reveal": "" },
        h("h2#pens-title", "Pens down locks every sheet at once."),
        h("p", "Each team writes on its own phone and can hand in as often as it likes. When you call pens down, Paseo stops taking sheets from every table at the same moment."),
        h("p", "Sheets are sealed on the phone before they leave it. Only you and that team can open them, never the next table."),
      ),
      h("div.band-sheet", { "data-reveal": "", style: "--i:1" },
        answerSheet({ round: 3, teamName: "Quiz Team Aguilera", questions: 8, answers: ROUND3[0] ?? [], editable: false, marks, note: "Handed in 8:06 pm. Marked: 8 of 8." }),
      ),
    );
  }

  private table(): HTMLElement {
    const q = sampleAfterRound3();
    // Not the split of the band above: the heading leads, then the table and a real phone side by side.
    return h("section.band.table-band", { "aria-labelledby": "table-title" },
      h("div.band-copy.narrow", { "data-reveal": "" },
        h("h2#table-title", "Every table has its score before you've read the next question."),
        h("p", "Send a round's marks and every phone shows its own ticks and its place, while the table reorders on every screen at once."),
      ),
      h("div.table-pair",
        h("div.table-wrap", { "data-reveal": "", style: "--i:1" }, standingsTable(q, { me: ADDR.priya, showRound: true })),
        h("figure.phone-shot", { "data-reveal": "", style: "--i:2" },
          h("img", { src: "./hero/marked-phone-dark.webp", width: "780", height: "1688", loading: "lazy", decoding: "async", alt: "Quiz Team Aguilera's phone after round 3 is marked: plus 8, second with 20 points, and their sheet back from the host with a tick on every line" }),
          h("figcaption", "Priya's phone at Quiz Team Aguilera, the moment the marks land.")),
      ),
    );
  }

  private pot(): HTMLElement {
    const q = sampleAfterRound3();
    const final = [37, 39, 31, 37, 19, 28];
    const pay = payouts(q.pot, q.splitBps, final);
    const top = pay.reduce((m, x) => (x > m ? x : m), 0n);
    return h("section.pot.night-scope", { "aria-labelledby": "pot-title" },
      photo("table-toast", { decorative: true, sizes: "100vw", className: "pot-photo" }),
      h("div.pot-copy", { "data-reveal": "" },
        h("p.pot-num", { "aria-hidden": "true" }, formatCash(q.pot)),
        h("h2#pot-title", "The pot pays itself out."),
        h("p", "Captains pay the entry from the Polkadot app at the door. The split is fixed before question one, and the winners collect from their own phones, ties shared to the cent."),
        h("ul.pot-lines", TEAMS.map((t, i) => ({ t, i })).filter(({ i }) => pay[i] > 0n).sort((a, b) => (pay[b.i] > pay[a.i] ? 1 : pay[b.i] < pay[a.i] ? -1 : a.i - b.i))
          .map(({ t, i }) => h("li", h("span", `${pay[i] === top ? "1st" : "Joint 2nd"}: ${t.name}`), h("span.amt", formatCash(pay[i]))))),
      ),
    );
  }

  private chat(): HTMLElement {
    // The team's room as it reads, in the worker's own words (src/worker/logic.ts).
    const msgs: [("bot" | "me"), string][] = [
      ["bot", "Round 4 is open: 8 questions. Reply with answers like 4 Ulaanbaatar, then hand in."],
      ["me", "1 Lyon\n2 Mercury\n3 Ottawa"],
      ["me", "5 Ada Lovelace; 6 Saturn"],
      ["bot", "Your sheet for round 4, 5 of 8 written."],
      ["me", "hand in"],
      ["bot", "Handed in round 4: 5 of 8 answered. You can change it until pens down."],
    ];
    return h("section.band.chat-band", { "aria-labelledby": "chat-title" },
      h("div.band-copy.narrow", { "data-reveal": "" },
        h("h2#chat-title", "Answer from your team's room in Chats."),
        h("p", "Each team gets its own room for the night in the Polkadot app. It says when a round opens and takes answers the way you'd text them. Nobody at the next table sees it."),
      ),
      h("ol.room", { "data-reveal": "", style: "--i:1", "aria-label": "Quiz Team Aguilera's room, round 4" },
        h("li.room-head", { "aria-hidden": "true" }, h("span.room-name", "The Wheatsheaf, Tuesday"), h("span.room-sub", "Quiz Team Aguilera")),
        msgs.map(([who, text], i) => h("li.msg", { class: who, style: `--i:${i + 2}` }, h("span.sr-only", who === "bot" ? "Pens Down: " : "Priya: "), ...text.split("\n").flatMap((l, k) => (k ? [h("br"), l] : [l])))),
      ),
    );
  }

  private how(): HTMLElement {
    const steps = [
      ["Make the night", "Name it, set the rounds, the entry and the split. Put the quiz number on the pub's screen."],
      ["Teams join", "One captain per table pays the entry in one approval. Teams without the app play on paper: take their cash and add them."],
      ["Each round", "Open it, read your questions, say pens down. Every phone's sheet locks together."],
      ["Mark by piles", "Every spelling of an answer lands in one pile. Tap the right ones, send the marks."],
      ["Finish", "The pot goes out by your split. Winners collect before the last bus."],
    ];
    return h("section.band.how", { id: "how", "aria-labelledby": "how-title" },
      h("h2#how-title", { "data-reveal": "" }, "How a night runs"),
      h("ol.steps", steps.map(([t, d], i) => h("li.night-step", { "data-reveal": "", style: `--i:${i}` }, h("h3", t), h("p", d)))),
      h("div.limits", { "data-reveal": "" },
        h("h3", "What it can't do"),
        h("p", "It can't stop someone Googling on a second phone, any more than paper can. It tells you when a team's sheet was left for another app while a round was open, and you decide what to make of it. Each team needs one phone with the Polkadot app to play on its phone; everyone else plays on paper. On Paseo the pot is test money."),
      ),
      h("div.how-actions", { "data-reveal": "" },
        h("a.btn.primary", { href: "#host" }, "Host a quiz night"),
        h("a.btn.ghost", { href: "#demo=sheet" }, "See a team's phone"),
      ),
    );
  }

  private foot(): HTMLElement {
    return h("footer.foot",
      h("p", credits(["table-round", "table-toast"])),
      h("p", "Pens Down is a daily site built for the Polkadot app. It runs on Paseo, Polkadot's test network."),
    );
  }
}

/** The sample night as it stands after round 3, for the home page's table. */
function sampleAfterRound3(): Quiz {
  const scores = [20, 21, 16, 19, 11, 18];
  const last = [255, 255, 0b10111101, 0b10110011, 0b00101111, 0b11111110];
  return {
    id: 1, host: ADDR.dev, name: "The Wheatsheaf, Tuesday", entryPerHead: 2_000_000n, rounds: 6, questions: 8, splitBps: [7000, 3000, 0],
    hostKey: "0x", finishBy: 0, currentRound: 3, roundOpen: false, markedRounds: 3, state: "open", pot: 44_000_000n,
    teams: TEAMS.map((t, i) => ({ index: i, who: t.captain ? ADDR[t.captain] : ADDR.dev, name: t.name, players: t.players, score: scores[i], paper: !t.captain })),
    handedIn: [], masks: [[], [], last],
  };
}

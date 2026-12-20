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
    const status = h("p.hero-status", { "aria-live": "polite" }, "Tap the right pile.");
    const board = pileBoard({
      groups, teamNames: names, right, intro: true, question: 1,
      onToggle: (g) => {
        right[g] = !right[g];
        markPile(board.querySelector<HTMLElement>(`.pile[data-group="${g}"]`), right[g]);
        const teams = groups.filter((_, i) => right[i]).reduce((a, x) => a + x.teams.length, 0);
        status.textContent = teams ? `${teams} ${teams === 1 ? "team gets" : "teams get"} the point.` : "Tap the right pile.";
      },
    });
    board.classList.add("hero-piles");
    return h("section.hero.night-scope", { "aria-labelledby": "hero-title" },
      photo("table-round", { eager: true, decorative: true, sizes: "100vw", className: "hero-photo" }),
      h("div.hero-q", { "aria-hidden": "true" }, h("span.hero-qnum", "1"), h("span.hero-qtext", "Capital of Mongolia?")),
      h("div.hero-board", board, status),
      h("div.hero-copy",
        h("h1#hero-title", "Mark a quiz round in a minute."),
        h("p.hero-lede", "One phone per team. You mark piles, not sheets."),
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
        h("p", "Each team writes on its own phone and hands in when it's happy, as often as it likes. When you say pens down, Paseo stops taking sheets from every table at the same moment, and nobody can change a word, you included."),
        h("p", "Sheets are sealed on the team's phone before they leave it, so the next table can't read them, and neither can anyone looking at the chain. Only you and the team can open them."),
      ),
      h("div.band-sheet", { "data-reveal": "", style: "--i:1" },
        answerSheet({ round: 3, teamName: "Quiz Team Aguilera", questions: 8, answers: ROUND3[0] ?? [], editable: false, marks, note: "Handed in 8:06 pm. Marked: 8 of 8." }),
      ),
    );
  }

  private table(): HTMLElement {
    const q = sampleAfterRound3();
    return h("section.band.table-band", { "aria-labelledby": "table-title" },
      h("div.band-copy.narrow", { "data-reveal": "" },
        h("h2#table-title", "Every table has its score before you've read the next question."),
        h("p", "Send a round's marks and each team's phone shows its ticks, its round and its place. No whiteboard, no totals added wrong, no shouting the scores over the music."),
        h("figure.phone-shot",
          h("img", { src: "./hero/marked-phone-dark.webp", width: "780", height: "1688", loading: "lazy", decoding: "async", alt: "Quiz Team Aguilera's phone after round 3 is marked: plus 8, second with 20 points, and their sheet back from the host" }),
          h("figcaption", "Priya's phone at Quiz Team Aguilera, the moment the marks land.")),
      ),
      h("div.table-wrap", { "data-reveal": "", style: "--i:1" }, standingsTable(q, { me: ADDR.priya, showRound: true })),
    );
  }

  private pot(): HTMLElement {
    const q = sampleAfterRound3();
    const final = [37, 39, 31, 37, 19, 28];
    const pay = payouts(q.pot, q.splitBps, final);
    return h("section.pot.night-scope", { "aria-labelledby": "pot-title" },
      photo("table-toast", { decorative: true, sizes: "100vw", className: "pot-photo" }),
      h("div.pot-copy", { "data-reveal": "" },
        h("p.pot-num", { "aria-hidden": "true" }, formatCash(q.pot)),
        h("h2#pot-title", "The pot pays itself out."),
        h("p", "Captains pay the entry from the Polkadot app as they sit down, so nobody needs cash. You fix the split before the first question. At the end the winners collect from their own phones, and teams that tie share their places to the cent."),
        h("ul.pot-lines", TEAMS.map((t, i) => ({ t, i })).filter(({ i }) => pay[i] > 0n).sort((a, b) => (pay[b.i] > pay[a.i] ? 1 : pay[b.i] < pay[a.i] ? -1 : a.i - b.i))
          .map(({ t, i }) => h("li", h("span", `${pay[i] === pay.reduce((m, x) => (x > m ? x : m), 0n) ? "1st" : "Joint 2nd"}: ${t.name}`), h("span.amt", formatCash(pay[i]))))),
      ),
    );
  }

  private chat(): HTMLElement {
    const lines: [string, string][] = [
      ["4 Ulaanbaatar", "writes answer 4 on your sheet"],
      ["4 -", "rubs it out"],
      ["sheet", "shows what you've written"],
      ["hand in", "seals the sheet and hands it in"],
    ];
    return h("section.band.chat-band", { "aria-labelledby": "chat-title" },
      h("div.band-copy", { "data-reveal": "" },
        h("h2#chat-title", "Or answer from the quiz's room in Chats."),
        h("p", "Every team gets the night's room in the Polkadot app. It tells you when a round opens and when pens down is coming, and takes answers the way you'd text them. The room is your team's alone: nobody at the next table sees it."),
      ),
      h("dl.typed", { "data-reveal": "", style: "--i:1" }, lines.map(([k, v]) => h("div.typed-row", h("dt", k), h("dd", v)))),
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

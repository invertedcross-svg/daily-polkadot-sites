// The demo: the Polkadot education fund 2027 from PRODUCT.md's scenario, run on the in-memory
// contract (the same rules as OpenBooks.sol). Every number is fixed, so it plays the same way
// every time. Nothing here touches Paseo.
//
//   Ana (Lisbon), Tomasz (Kraków) and Joy (Manila): the three curators; 2 of 3 sign a payout
//   Kemi (Lagos): runs the workshops; verified as a person in the Polkadot app
//   Rafael (São Paulo): translates; not verified, so all three curators sign his payouts

import { educationFund, NAMES, PEOPLE, type FakeChain } from "./chain/fake.ts";
import { UNIT } from "./domain/money.ts";

export type Viewer = "kemi" | "ana" | "tomasz" | "joy" | "rafael" | "voter";
export const VIEWERS: { id: Viewer; name: string; role: string }[] = [
  { id: "kemi", name: "Kemi", role: "runs workshops" },
  { id: "ana", name: "Ana", role: "curator" },
  { id: "tomasz", name: "Tomasz", role: "curator" },
  { id: "joy", name: "Joy", role: "curator" },
  { id: "rafael", name: "Rafael", role: "translator" },
  { id: "voter", name: "A voter", role: "just looking" },
];
export const ADDR: Record<Viewer, string | null> = {
  kemi: PEOPLE.kemi, ana: PEOPLE.ana, tomasz: PEOPLE.tomasz, joy: PEOPLE.joy, rafael: PEOPLE.rafael, voter: null,
};

export type Stage = "start" | "asked" | "signed" | "paid";
export const STAGES: Stage[] = ["start", "asked", "signed", "paid"];
/** Who the page shows at each moment, and what they do next. */
export const STAGE_VIEWER: Record<Stage, Viewer> = { start: "kemi", asked: "ana", signed: "tomasz", paid: "voter" };
export const STAGE_WORDS: Record<Stage, string> = {
  start: "Kemi is about to ask for $400 for two workshops.",
  asked: "Kemi asked. Ana, a curator, is about to sign.",
  signed: "Ana signed. Tomasz's signature will pay it.",
  paid: "Paid. This is what any voter sees.",
};
/** What each numbered moment is, for its link's name. */
export const STAGE_NAMES: Record<Stage, string> = { start: "Kemi asks", asked: "Ana signs", signed: "Tomasz signs and pays", paid: "What voters see" };

const $ = (n: number) => BigInt(n) * UNIT;
const DAY = 86_400;
export const KEMI_ASK = { line: 1, amount: $(400), purpose: "Two validator workshops in Lagos, 24 and 31 January", link: "https://example.org/lagos-validator-workshops" };

export class Demo {
  readonly names = NAMES;
  /** Set once the person tries something themselves, so the banner stops describing the preset moment. */
  note: string | null = null;
  private constructor(readonly chain: FakeChain, public viewer: Viewer, readonly stage: Stage) {}

  static async start(stage: Stage): Promise<Demo> {
    const c = educationFund();
    const as = (v: Viewer) => c.act(ADDR[v]);
    const run = async (v: Viewer, call: Parameters<FakeChain["prepare"]>[0]) => { as(v); await c.send(await c.prepare(call)); };
    // What happened in the fund's first weeks.
    c.advance(2 * DAY);
    await run("kemi", { fn: "ask", line: 1, amount: $(1_200), purpose: "Three workshops in Accra on setting up a wallet", link: "" });
    await run("ana", { fn: "sign", id: 0 });
    c.advance(DAY / 3);
    await run("joy", { fn: "sign", id: 0 });
    c.advance(DAY);
    await run("rafael", { fn: "ask", line: 2, amount: $(2_400), purpose: "Portuguese translation of the staking and governance guides", link: "" });
    await run("tomasz", { fn: "sign", id: 1 });
    await run("ana", { fn: "sign", id: 1 });
    c.advance(DAY / 2);
    await run("joy", { fn: "sign", id: 1 });
    c.advance(2 * DAY);
    await run("ana", { fn: "ask", line: 4, amount: $(1_500), purpose: "Curator pay for January: reviewing and paying requests", link: "" });
    await run("tomasz", { fn: "sign", id: 2 });
    await run("joy", { fn: "sign", id: 2 });
    c.advance(DAY);
    await run("kemi", { fn: "ask", line: 3, amount: $(5_000), purpose: "Venue deposit for a conference in Lagos", link: "" });
    await run("tomasz", { fn: "refuse", id: 3 });
    await run("joy", { fn: "refuse", id: 3 });
    c.advance(4 * DAY);
    // The scenario's moment.
    if (stage !== "start") await run("kemi", { fn: "ask", ...KEMI_ASK });
    if (stage === "signed" || stage === "paid") { c.advance(3 * 3600); await run("ana", { fn: "sign", id: 4 }); }
    if (stage === "paid") { c.advance(9 * 3600); await run("tomasz", { fn: "sign", id: 4 }); }
    c.latency = 260;
    const d = new Demo(c, STAGE_VIEWER[stage], stage);
    d.view(d.viewer);
    return d;
  }

  view(v: Viewer) { this.viewer = v; this.chain.act(ADDR[v]); }
}

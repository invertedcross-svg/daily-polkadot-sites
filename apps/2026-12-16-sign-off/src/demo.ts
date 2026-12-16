// The demo: a week of Ana Vella's work in December 2026, run on the in-memory contract (the same
// rules as SignOff.sol), with both sides' views and both sides' rooms in Chats. Every number and
// every key is fixed, so it plays the same way every time. Nothing here touches Paseo.
//
//   Ana Vella, illustrator in Valletta (Europe/Malta)
//   Marco Ferreira, Harbour Street Roasters, Toronto: "Roastery logo", €600
//   Ines Duarte, Pão Bakery, Austin: "Menu board", €250

import { FakeChain, MemoryFiles } from "./chain/fake.ts";
import { invite, inviteHash } from "./domain/crypto.ts";
import { DAY, type Terms } from "./domain/job.ts";
import { PLANCK_PER_PAS } from "./domain/money.ts";
import { sealClient, sealWords, type Words } from "./domain/words.ts";
import { KeyRing, type KV } from "./state/keys.ts";
import { sealDelivery, secretFor } from "./state/deliver.ts";
import { bakeryMenu, colourGuide, roasterLogo, svgItem } from "./ui/art.ts";
import { toHex } from "./domain/crypto.ts";

export const ANA = "0x0000000000000000000000000000000000a17a00";
export const MARCO = "0x00000000000000000000000000000000004a2c00";
export const INES = "0x0000000000000000000000000000000000135e00";
/** A past client in Valletta, so Ana has a record when Marco first looks. */
export const LUCA = "0x00000000000000000000000000000000001ca000";

export type Viewer = "ana" | "marco";
export const PEOPLE: Record<Viewer, { name: string; addr: string; tz: string; city: string }> = {
  ana: { name: "Ana Vella", addr: ANA, tz: "Europe/Malta", city: "Valletta" },
  marco: { name: "Marco Ferreira", addr: MARCO, tz: "America/Toronto", city: "Toronto" },
};

export type Stage = "start" | "locked" | "delivered" | "changes" | "silence" | "signed" | "paid";
export const STAGES: Stage[] = ["start", "locked", "delivered", "changes", "silence", "signed", "paid"];

const utc = (d: number, h: number, m = 0) => Date.UTC(2026, 11, d, h, m) / 1000;
const nov = (d: number, h: number) => Date.UTC(2026, 10, d, h) / 1000;
const PAS = (n: number) => BigInt(n) * PLANCK_PER_PAS;

/** A small fixed generator for the demo's keys and nonces (never for anything real). */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s >>> 24; };
}
const bytes = (n: number, g: () => number) => Uint8Array.from({ length: n }, () => g());

class MemKV implements KV {
  private m = new Map<string, string>();
  async get<T>(k: string) { const v = this.m.get(k); return v ? (JSON.parse(v) as T) : null; }
  async set(k: string, v: unknown) { this.m.set(k, JSON.stringify(v)); }
}

const LOGO_WORDS: Words = {
  title: "Roastery logo", from: "Ana Vella", to: "Marco Ferreira", toOrg: "Harbour Street Roasters", tz: "Europe/Malta",
  checklist: ["Three logo concepts", "The chosen logo as SVG and PNG", "A one-page colour guide"],
  note: "Two rounds of changes on the chosen concept.",
};
const SAMPLE_WORDS: Words = {
  title: "Sample: café window sign", from: "Ana Vella", to: "Luca Borg", toOrg: "Kapitali Café, Valletta", tz: "Europe/Malta",
  checklist: ["Window sign artwork", "Print-ready PDF"],
};
const MENU_WORDS: Words = {
  title: "Menu board", from: "Ana Vella", to: "Ines Duarte", toOrg: "Pão Bakery", tz: "Europe/Malta",
  checklist: ["Illustrated menu board, 60 × 90 cm", "Print-ready PDF"],
};

interface Event {
  stage?: Stage; label: string; at: number; run(d: Demo): Promise<void>;
  /** The job and phase this moment acts on; once that phase has passed (the viewer did it themselves), Skip ahead names the next moment instead. */
  needs?: ["logo" | "menu", string];
}

export class Demo {
  chain = new FakeChain({ now: nov(16, 9), people: { [ANA]: 2, [MARCO]: 2, [INES]: 1, [LUCA]: 2 }, balances: { [MARCO]: PAS(1500), [INES]: PAS(600), [LUCA]: PAS(400) } });
  files = new MemoryFiles();
  /** One device for the demo, holding what both of them would hold on theirs. */
  keys = new KeyRing(new MemKV());
  viewer: Viewer = "marco";
  logo = -1;
  menu = -1;
  focus = -1;
  private gen = seeded(1612);
  private links = new Map<number, Uint8Array>();
  private step = 0;
  private listeners = new Set<() => void>();

  private events: Event[] = [
    { label: "Ana's earlier job for a café in Valletta", at: nov(16, 9), run: async (d) => {
      const id = await d.write(SAMPLE_WORDS, { amount: PAS(180), rounds: 1, deliverBy: nov(20, 17) });
      d.chain.setNow(nov(16, 15));
      await d.lock(id, LUCA, { name: "Luca Borg", tz: "Europe/Malta" });
      d.chain.setNow(nov(19, 12));
      await d.deliver(id, [svgItem("sign-proof.svg", bakeryMenu())], [svgItem("sign.svg", bakeryMenu(false))]);
      d.chain.setNow(nov(20, 9));
      d.chain.run(LUCA, { fn: "signOff", id });
      d.chain.run(ANA, { fn: "collect", id, secret: toHex((await d.keys.secret(id))!) });
    } },
    { label: "Ana writes the menu board for Ines", at: utc(3, 12), run: async (d) => {
      d.menu = await d.write(MENU_WORDS, { amount: PAS(250), rounds: 1, deliverBy: utc(10, 17) });
      d.chain.setNow(utc(3, 18));
      await d.lock(d.menu, INES, { name: "Ines Duarte", tz: "America/Chicago" });
    } },
    { label: "Ana writes the roastery logo for Marco", at: utc(7, 9), run: async (d) => {
      d.logo = await d.write(LOGO_WORDS, { amount: PAS(600), rounds: 2, deliverBy: utc(11, 17) });
      d.focus = d.logo;
    } },
    { stage: "start", label: "Marco opens the link", at: utc(7, 13, 25), run: async (d) => { d.viewer = "marco"; d.focus = d.logo; } },
    { stage: "locked", label: "Marco locks €600", needs: ["logo", "open"], at: utc(7, 13, 30), run: async (d) => {
      if (await d.phase(d.logo) === "open") await d.lock(d.logo, MARCO, { name: "Marco Ferreira", tz: "America/Toronto" });
      d.viewer = "ana";
    } },
    { label: "Ana delivers the menu board to Ines", at: utc(9, 10), run: async (d) => {
      await d.deliverFor(d.menu);
    } },
    { stage: "delivered", label: "Ana delivers three concepts", needs: ["logo", "locked"], at: utc(11, 14), run: async (d) => {
      if (await d.phase(d.logo) === "locked") await d.deliverFor(d.logo);
      d.viewer = "marco"; d.focus = d.logo;
    } },
    { stage: "changes", label: "Marco asks for changes", needs: ["logo", "delivered"], at: utc(12, 14), run: async (d) => {
      if (await d.phase(d.logo) === "delivered") d.chain.run(MARCO, { fn: "askChanges", id: d.logo });
      d.viewer = "ana"; d.focus = d.logo;
    } },
    { stage: "silence", label: "Ines's review time runs out", at: utc(14, 10), run: async (d) => { d.viewer = "ana"; d.focus = d.menu; } },
    { label: "Ana collects €125 from Ines's job", needs: ["menu", "delivered"], at: utc(14, 10, 2), run: async (d) => {
      if (await d.phase(d.menu) === "delivered") d.chain.run(ANA, { fn: "collect", id: d.menu, secret: toHex((await d.keys.secret(d.menu))!) });
      d.focus = d.logo;
    } },
    { label: "Ana delivers the changes", needs: ["logo", "changes"], at: utc(14, 15), run: async (d) => {
      if (await d.phase(d.logo) === "changes") await d.deliverFor(d.logo);
      d.viewer = "marco"; d.focus = d.logo;
    } },
    { stage: "signed", label: "Marco signs off", needs: ["logo", "delivered"], at: utc(15, 17, 20), run: async (d) => {
      if (await d.phase(d.logo) === "delivered") d.chain.run(MARCO, { fn: "signOff", id: d.logo });
      d.viewer = "ana"; d.focus = d.logo;
    } },
    { stage: "paid", label: "Ana collects €300", needs: ["logo", "released"], at: utc(15, 17, 22), run: async (d) => {
      if (await d.phase(d.logo) === "released") d.chain.run(ANA, { fn: "collect", id: d.logo, secret: toHex((await d.keys.secret(d.logo))!) });
      d.viewer = "marco"; d.focus = d.logo;
    } },
  ];

  static async start(stage: Stage = "start"): Promise<Demo> {
    const d = new Demo();
    const target = d.events.findIndex((e) => e.stage === (stage ?? "start"));
    await d.playTo(target < 0 ? d.events.findIndex((e) => e.stage === "start") : target);
    d.chain.onChange(() => { if (!d.playing) d.emit(); });
    return d;
  }

  get me() { return PEOPLE[this.viewer]; }

  setViewer(v: Viewer) {
    this.viewer = v;
    if (v === "marco" && this.focus === this.menu) this.focus = this.logo;
    this.chain.as(PEOPLE[v].addr);
  }

  /** What "Skip ahead" does next, if anything is left. */
  next(): { label: string; at: number } | null {
    for (let n = this.step; n < this.events.length; n++) {
      const e = this.events[n];
      if (e.needs && this.chain.phaseNow(this[e.needs[0]]) !== e.needs[1]) continue;
      return { label: e.label, at: e.at };
    }
    return null;
  }

  /** Plays up to and including the next moment that still applies. */
  async skip() {
    let n = this.step;
    while (n < this.events.length) {
      const e = this.events[n];
      if (!e.needs || this.chain.phaseNow(this[e.needs[0]]) === e.needs[1]) break;
      n++;
    }
    if (n < this.events.length) await this.playTo(n);
    else await this.playTo(this.events.length - 1);
  }

  onChange(f: () => void) { this.listeners.add(f); return () => this.listeners.delete(f); }
  private emit() { for (const f of this.listeners) f(); }

  /** True while events play: the chain changes hands mid-way, so nobody should look until it's done. */
  private playing = false;

  private async playTo(n: number) {
    this.playing = true;
    try {
      while (this.step <= n && this.step < this.events.length) {
        const e = this.events[this.step++];
        this.chain.setNow(e.at);
        await e.run(this);
      }
    } finally {
      this.chain.as(PEOPLE[this.viewer].addr);
      this.playing = false;
    }
  }

  async phase(id: number) { return (await this.chain.getJob(id))?.phase; }

  link(id: number) { return this.links.get(id) ?? null; }

  async write(w: Words, t: { amount: bigint; rounds: number; deliverBy: number }): Promise<number> {
    const link = bytes(16, this.gen);
    const terms: Terms = {
      sealedTerms: await sealWords(link, w, bytes(12, this.gen)), items: w.checklist.length, amount: t.amount, kickoffBps: 5000,
      deliverBy: t.deliverBy, rounds: t.rounds, reviewDays: 5, turnaroundDays: 3, peopleOnly: false, inviteHash: inviteHash(link),
    };
    const id = this.chain.run(ANA, { fn: "create", terms });
    this.links.set(id, link);
    await this.keys.saveLink(id, link);
    return id;
  }

  async lock(id: number, who: string, c: { name: string; tz: string }) {
    const link = this.links.get(id)!;
    const job = (await this.chain.getJob(id))!;
    this.chain.run(who, { fn: "lock", id, invite: invite(link), note: await sealClient(link, c, bytes(12, this.gen)), value: job.amount });
  }

  /** Ana's delivery, exactly as the page does it, with fixed keys and nonces. */
  async deliver(id: number, previews: ReturnType<typeof svgItem>[], full: ReturnType<typeof svgItem>[]) {
    const link = this.links.get(id)!;
    const secret = await secretFor(this.keys, id, this.gen);
    const d = await sealDelivery(this.files, link, secret, previews, full, undefined, () => bytes(12, this.gen));
    this.chain.run(ANA, { fn: "deliver", id, ...d });
  }

  /** What Ana delivers when you press Deliver in her view: the next sample for that job. */
  async deliverFor(id: number) {
    const ph = await this.phase(id);
    if (id === this.menu) return this.deliver(id, [svgItem("menu-board-proof.svg", bakeryMenu())], [svgItem("menu-board.svg", bakeryMenu(false))]);
    if (ph === "locked") {
      return this.deliver(id, [svgItem("concept-a-proof.svg", roasterLogo("A")), svgItem("concept-b-proof.svg", roasterLogo("B")), svgItem("concept-c-proof.svg", roasterLogo("C"))],
        [svgItem("concept-a.svg", roasterLogo("A", false, false)), svgItem("concept-b.svg", roasterLogo("B", false, false)), svgItem("concept-c.svg", roasterLogo("C", false, false))]);
    }
    return this.deliver(id, [svgItem("concept-b-warm-proof.svg", roasterLogo("B", true)), svgItem("colour-guide-proof.svg", colourGuide(true))],
      [svgItem("roastery-logo.svg", roasterLogo("B", true, false)), svgItem("colour-guide.svg", colourGuide(true, false))]);
  }

  /** Time for the demo's own "now", for the ticking clock: the chain's clock. */
  now() { return this.chain.now(); }
}

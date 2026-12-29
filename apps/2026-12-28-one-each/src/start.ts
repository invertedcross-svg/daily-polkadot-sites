// The page: three painted floors, and what stands on them. Each screen is a step in the browser's
// history, so back goes back one.

import { cancelNotification, localStore, notify, secretFor } from "./chain/host.ts";
import { fakeProof, postCall, readLine, type Seen, type World as Gives } from "./chain/gives.ts";
import { FakeFiles, type FakeContract } from "./chain/fake.ts";
import { boxOf, sealCodes } from "./domain/codes.ts";
import { giveHash, readGive } from "./domain/link.ts";
import { CODE, GIVER, KEYS, OPENS, sample, stageFor, type Stage } from "./demo/sample.ts";
import { openStage } from "./demo/scenario.ts";
import { APP_URL, WEB_URL } from "./site.ts";
import type { App } from "./state/app.ts";
import type { Tx } from "./state/tx.ts";
import { World } from "./state/world.ts";
import { allPage } from "./ui/all.ts";
import { calm, el, put } from "./ui/el.ts";
import { GivePage } from "./ui/give.ts";
import { beat, go, say, tray, world, type Ctx, type Place, type Shown } from "./ui/parts.ts";
import { Sheet } from "./ui/sheet.ts";
import { Stage as Scene, type Spot } from "./ui/stage.ts";
import { TakePage } from "./ui/take.ts";
import { Writer } from "./ui/write.ts";
import "@fontsource-variable/familjen-grotesk/wght.css";
import "@fontsource-variable/league-spartan/wght.css";
import "./ui/style.css";

const POLL = 8000;

export function start(app: App): void {
  let gone = false;
  const begin = () => {
    const { place } = app.state.get();
    if (gone || place === "looking") return;
    gone = true;
    document.documentElement.dataset.place = place;
    history.scrollRestoration = "manual";
    void open(app, stageFor(location.hash, place), place === "app");
  };
  app.state.subscribe(begin);
  begin();
}

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

async function worldOn(app: App, stage: Stage | null): Promise<{ w: World; tx: Tx }> {
  if (!stage) {
    const kv = await app.kv;
    const reader = async () => {
      const c = await app.reader();
      if (c.me() === null) { const kept = await kv.get<{ h160?: unknown }>("account").catch(() => null); c.watching = typeof kept?.h160 === "string" && /^0x[0-9a-f]{40}$/.test(kept.h160) ? kept.h160 : null; }
      return c;
    };
    return { w: new World({ sample: false, reader, signer: () => app.signer(), kv, files: app.files, person: app.person, username: () => app.username(), secret: (p) => secretFor(kv, p), random }), tx: app.tx };
  }
  const { contract, tx } = openStage(sample, stage, 210);
  const files = new FakeFiles(), secret = async () => new Uint8Array(32).fill(7);
  const w = new World({
    sample: true, reader: async () => contract, signer: async () => contract, kv: localStore(null), files, secret, username: async () => null, random: (n) => new Uint8Array(n).fill(9),
    person: async () => (stage === "stranger" ? { ok: false, why: "none" } : { ok: true, proof: fakeProof(contract.me()!) }),
  });
  if (stage === "code") await sampleCode(files, contract);
  setInterval(() => contract.advance(1), 1000);
  return { w, tx };
}
/** The sample's code: sealed to this phone the same way a real one is. */
async function sampleCode(files: FakeFiles, c: FakeContract<Gives>): Promise<void> {
  const digest = await files.put(await sealCodes([CODE], [boxOf(new Uint8Array(32).fill(7))], new Uint8Array(32).fill(9)));
  const me = c.me();
  c.as(GIVER).run(postCall(KEYS, 1, digest)).as(me);
}

async function open(app: App, stage: Stage | null, inHost: boolean): Promise<void> {
  const { w, tx } = await worldOn(app, stage);
  const root = document.getElementById("app")!;
  const scene = new Scene(), sheet = new Sheet(tx);
  const top = el("header", { class: "top" });
  const [a, b, bar, c] = [el("div", { class: "in" }), el("section", { class: "b" }), el("div", { class: "bar" }), el("section", { class: "c" })];
  const page = el("main", { class: "page", tabindex: "-1" }, el("section", { class: "a" }, top, a), b, bar, c);
  root.replaceChildren(scene.canvas, page, sheet.el);

  let place: Place = { at: "write" };
  const reminders = new Map<number, number>();
  const ctx: Ctx = {
    w, sheet, inApp: inHost || stage !== null,
    go: (p) => { history.pushState(p, ""); enter(p); },
    draw: () => draw(),
    // The sample's link opens the sample: nobody should wait in line for a loaf that isn't there.
    linkTo: (id) => (stage ? `${WEB_URL}#demo=join` : id < 0 ? `${APP_URL}${location.hash}` : `${WEB_URL}${giveHash(id)}`),
    remind: async (text, at, id) => {
      if (stage) return true;
      const old = reminders.get(id);
      if (old) await cancelNotification(old);
      const n = await notify(text, `${APP_URL}${giveHash(id)}`, at);
      if (n !== null) reminders.set(id, n);
      return n !== null;
    },
  };
  const writer = new Writer(ctx), give = new GivePage(ctx), take = new TakePage(ctx);
  const turn = (s: Seen, now: number) => take.pick(s, now).turn;

  function enter(p: Place): void {
    place = p;
    w.watching = p.at === "give" || p.at === "take" ? p.id : null;
    if (p.at === "give") give.show(p.id);
    if (p.at === "take") take.show();
    if (w.watching !== null) void w.look();
    scrollTo(0, 0);
    draw(true);
    page.focus({ preventScroll: true });
  }
  const shown = (): Shown => {
    switch (place.at) {
      case "write": return writer.write();
      case "all": return allPage(ctx, turn);
      case "give": return give.give(w.find(place.id));
      case "take": return take.take(ctx.inApp ? w.find(place.id) : null);
      case "bad": return { a: [say("This link is cut short."), null, world("tray")], b: [say("Ask for it again.")], bar: [go("Give something away", () => ctx.go({ at: "write" }))], worlds: { tray: tray(0, { shape: 0, color: 0 }, 12) } };
    }
  };
  let last: Shown = { a: [] };
  function draw(fresh = false): void {
    const { all } = w.state.get();
    last = shown();
    put(top, el("h1", {}, place.at === "write" ? "One Each" : el("button", { type: "button", "data-key": "home", onclick: () => ctx.go({ at: "write" }) }, "One Each")),
      place.at === "write" ? writer.examples() : null,
      place.at !== "all" && !(place.at === "write" && stage) && all?.length ? el("button", { type: "button", class: "nav", "data-key": "all", onclick: () => ctx.go({ at: "all" }) }, "Giveaways") : null);
    put(a, last.a);
    put(b, last.b?.length ? el("div", { class: "in" }, last.b) : null);
    put(bar, last.bar ?? []);
    put(c, last.c?.length ? el("div", { class: "in" }, last.c) : null);
    page.dataset.at = place.at;
    lay(fresh);
  }
  function lay(fresh = false): void {
    const spots: Spot[] = [];
    for (const node of page.querySelectorAll<HTMLElement>("[data-world]")) {
      const lie = last.worlds?.[node.dataset.world!], within = node.closest("section");
      if (lie && within) spots.push({ el: node, within, ...lie(node.clientWidth, node.clientHeight) });
    }
    scene.show(spots, fresh && first);
  }
  /** Numbers at the counter, read with every look while the giver's screen is open. */
  async function counter(): Promise<void> {
    if (place.at !== "give") return;
    const s = w.find(place.id);
    if (!s) return;
    const { round, r } = give.pick(s, w.state.get().now);
    if (r.phase !== "drawn") return;
    const line = await readLine(await w.contract(), s.id, round, r).catch(() => null);
    if (!line) return;
    const done = line.filter((e) => e.state === "collected").map((e) => e.rank), gave = line.filter((e) => e.state === "passed").map((e) => e.rank), key = `${s.id} ${round} ${done.join()} ${gave.join()}`;
    if (give.numbers?.key === key) return;
    // The newest goes last: whoever was not there at the look before.
    const was = new Set(give.numbers?.done ?? []);
    give.numbers = { key, done: [...done.filter((n) => was.has(n)), ...done.filter((n) => !was.has(n))], gave };
    draw();
  }

  // Where to begin: the sample's stage, a link, or this person's own.
  await Promise.race([w.look(), new Promise((r) => setTimeout(r, stage ? 5000 : 400))]);
  const { now, all } = w.state.get();
  let first = true;
  writer.start(stage && stage !== "empty" ? "loaves" : null, now || Math.floor(Date.now() / 1000));
  const link = stage ? null : readGive(location.hash);
  const begin: Place = stage ? OPENS[stage] : link === "bad" ? { at: "bad" } : link ? { at: "take", id: link } : all?.length ? { at: "all" } : { at: "write" };
  history.replaceState(begin, "");
  enter(begin);
  addEventListener("popstate", (e) => { sheet.away(); enter((e.state as Place | null) ?? { at: "write" }); });
  new ResizeObserver(() => lay()).observe(page);
  w.state.subscribe(() => { draw(); void counter(); });
  void counter();
  // The seconds since a hand-over are what shows it is happening now.
  setInterval(() => { if (place.at === "take" && !document.hidden) void (stage ? w.look() : Promise.resolve(draw())); }, 1000);
  setInterval(() => { if (!last.lively || calm() || document.hidden) return; beat.n++; last = shown(); lay(); }, 480);
  if (!stage) {
    const look = () => { if (!document.hidden) void w.look(); };
    setInterval(look, POLL);
    document.addEventListener("visibilitychange", look);
    if (all === null) { const off = w.state.subscribe((s) => { if (s.all === null) return; off(); if (place.at === "write" && s.all.length && !location.hash) ctx.go({ at: "all" }); }); }
    // A link shows a giver their own side of it.
    const mine = w.state.subscribe((s) => { if (place.at !== "take") return; const g = w.find(place.id); if (g && s.me && g.g.giver === s.me) { mine(); history.replaceState({ at: "give", id: g.id }, ""); enter({ at: "give", id: g.id }); } });
  }
  await document.fonts.ready;
  draw();
  first = false;
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.removeAttribute("data-wait")));
}

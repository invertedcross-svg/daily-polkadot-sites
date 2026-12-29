// The page: one sea, one shore, and what stands on them. Each screen is a step in the browser's
// history, so back goes back one.

import { bytesToHex } from "viem";
import { cancelNotification, localStore, notify } from "./chain/host.ts";
import { OPENS, PEOPLE, PLAYERS, SampleFiles, TRAILER, sample, sampleBook, stageFor, type Player, type Stage } from "./demo/sample.ts";
import { openStage } from "./demo/scenario.ts";
import { readInvite, readLend, readYes } from "./domain/link.ts";
import { capital } from "./domain/say.ts";
import { APP_URL, WEB_URL, idFromHash } from "./site.ts";
import type { App } from "./state/app.ts";
import { BOOK } from "./state/book.ts";
import type { Tx } from "./state/tx.ts";
import { World } from "./state/world.ts";
import { calm, el, put } from "./ui/el.ts";
import { LinkPage } from "./ui/links.ts";
import { LoanPage } from "./ui/loan.ts";
import type { Ctx, Place, Shown } from "./ui/parts.ts";
import { Sea } from "./ui/sea.ts";
import { Sheet } from "./ui/sheet.ts";
import { Writer } from "./ui/write.ts";
import "@fontsource-variable/overpass/wght.css";
import "@fontsource-variable/rokkitt/wght.css";
import "./ui/style.css";

const POLL = 10_000;
const wide = () => matchMedia("(min-width: 900px)").matches;

export function start(app: App): void {
  let gone = false;
  const go = () => {
    const { place } = app.state.get();
    if (gone || place === "looking") return;
    gone = true;
    document.documentElement.dataset.place = place;
    history.scrollRestoration = "manual";
    void open(app, stageFor(location.hash, place), place === "app");
  };
  app.state.subscribe(go);
  go();
}

const random = (n: number) => bytesToHex(crypto.getRandomValues(new Uint8Array(n)));

/** The sample at one of its stages, or the person's own loans. */
function worldOn(app: App, stage: Stage | null) {
  if (!stage) {
    const reader = async () => {
      const c = await app.reader();
      if (c.me() === null) {
        const kept = await (await app.kv).get<{ h160?: unknown }>("account").catch(() => null);
        c.watching = typeof kept?.h160 === "string" && /^0x[0-9a-f]{40}$/.test(kept.h160) ? kept.h160 : null;
      }
      return c;
    };
    return app.kv.then((kv) => ({ w: new World({ sample: false, reader, signer: () => app.signer(), kv, files: app.files, live: app.live, username: () => app.username(), random }), tx: app.tx, become: null }));
  }
  const { contract, live, tx } = openStage(sample, stage, 210);
  let n = 0;
  const kv = localStore(null), files = new SampleFiles();
  const w = new World({ sample: true, reader: async () => contract, signer: async () => contract, kv, files, live, username: async () => null, random: (k) => (`0x${(++n).toString(16).padStart(k * 2, "0")}`) as `0x${string}` });
  const become = async (who: Player) => {
    contract.as(PEOPLE[who]);
    await kv.set(BOOK, sampleBook(who, stage !== "start"));
  };
  setInterval(() => contract.advance(1), 1000);
  const first = Object.entries(PEOPLE).find(([, a]) => a === sample.stages[stage].as)?.[0] as Player | undefined;
  return Promise.resolve(first ? become(first) : undefined).then(() => ({ w, tx, become }));
}

async function open(app: App, stage: Stage | null, inHost: boolean): Promise<void> {
  const { w, tx, become }: { w: World; tx: Tx; become: ((who: Player) => Promise<void>) | null } = await worldOn(app, stage);
  const root = document.getElementById("app")!;
  const sea = new Sea(), sheet = new Sheet(tx);
  const top = el("header", { class: "top" });
  const water = el("div", { class: "in" }), shore = el("div", { class: "in" });
  const page = el("main", { class: "page", tabindex: "-1" }, el("section", { class: "sea" }, top, water), el("section", { class: "sand" }, shore));
  root.replaceChildren(sea.canvas, page, sheet.el);

  let place: Place = { at: "write" };
  let reminders: Record<string, number> = {};
  const ctx: Ctx = {
    w, sheet, inApp: inHost || stage !== null,
    go: (p) => { history.pushState(p, ""); enter(p); },
    draw: () => draw(),
    as: become ? (who, p) => { void become(who).then(() => w.look()).then(() => ctx.go(p)); } : null,
    // The sample's links open the sample: nobody should put money down for someone who isn't there.
    linkTo: (hash) => (stage ? `${WEB_URL}#demo=${hash.startsWith("#lend=") ? "join" : "invite"}` : `${WEB_URL}${hash}`),
    remind: async (text, at, id) => {
      if (stage) return true;
      if (reminders[id]) await cancelNotification(reminders[id]);
      const n = await notify(text, `${APP_URL}#loan=${id}`, at);
      if (n !== null) reminders = { ...reminders, [id]: n };
      return n !== null;
    },
  };
  const writer = new Writer(ctx), loans = new LoanPage(ctx), links = new LinkPage(ctx);
  loans.onAgain = (thing, amount) => { writer.again(thing, amount, w.state.get().now); ctx.go({ at: "write" }); };

  function enter(p: Place): void {
    const same = p.at === place.at && p.at === "loan";
    place = p;
    if (p.at === "join" || p.at === "invite") links.show(p.hash);
    if (p.at === "loan" && !same) { const f = loans.flood; loans.show(p.id); loans.flood = f; }
    if (p.at === "send") void w.name().then((n) => { writer.from ||= n; draw(); });
    scrollTo(0, 0);
    draw();
    page.focus({ preventScroll: true });
  }
  const shown = (): Shown => {
    switch (place.at) {
      case "write": case "yes": return writer.write();
      case "send": return writer.send();
      case "loans": return loans.list();
      case "loan": return loans.loan(w.find(place.id));
      case "claim": return loans.claim(w.find(place.id));
      case "join": return links.join();
      case "invite": return links.invite();
    }
  };
  let rising = 0;
  let last: Shown = { sea: [], sand: [] };
  function draw(): void {
    const { mine, me } = w.state.get();
    last = shown();
    const list = (mine?.length ?? 0) > 0;
    put(top, el("h1", {}, place.at === "write" ? "Comes Back" : el("button", { type: "button", "data-key": "home", onclick: () => { if (place.at !== "write") ctx.go({ at: "write" }); } }, "Comes Back")),
      list ? el("button", { type: "button", class: "nav", "data-key": "loans", "aria-current": place.at === "loans" ? "page" : null, onclick: () => ctx.go({ at: "loans" }) }, "Loans") : null,
      become && place.at !== "write" && place.at !== "send" ? el("div", { class: "switch", role: "group", "aria-label": "Sample" }, el("span", {}, "Sample, as"), PLAYERS.map((who) => el("button", { type: "button", "data-content": true, "data-key": `as-${who}`, "aria-pressed": me === PEOPLE[who] ? "true" : "false", onclick: () => { void become(who).then(() => w.look()).then(() => { if (place.at === "loan" || place.at === "claim") ctx.go({ at: "loan", id: (place as { id: number }).id }); else ctx.go({ at: "loans" }); }); } }, capital(who)))) : last.top ?? null);
    const leaving = last.over && loans.flood ? ghost() : null;
    put(water, last.sea);
    put(shore, last.sand);
    page.classList.toggle("is-over", last.over === true);
    page.dataset.at = place.at;
    fit();
    if (leaving) root.append(leaving);
  }
  /** What stood on the sand stays there until the water has gone over it. */
  function ghost(): HTMLElement | null {
    if (calm() || sea.canvas.hidden) return null;
    const old = shore.parentElement!, r = old.getBoundingClientRect(), g = old.cloneNode(true) as HTMLElement;
    g.classList.add("ghost");
    g.setAttribute("aria-hidden", "true");
    g.style.cssText = `left:${r.left}px;top:${r.top + scrollY}px;width:${r.width}px;height:${r.height}px`;
    setTimeout(() => g.remove(), 900);
    return g;
  }
  /** Puts the water's edge where the sea section ends, and on toward the day. */
  function fit(): void {
    const side = wide(), box = page.firstElementChild!.getBoundingClientRect(), over = last.over === true;
    const width = document.documentElement.clientWidth, height = Math.min(1600, Math.max(innerHeight, page.offsetHeight));
    const strong = shore.querySelector(".mark.strong:last-child"), s = strong?.getBoundingClientRect();
    const from = side ? box.right : box.bottom + scrollY, to = s ? (side ? s.left : s.top + scrollY) : from;
    const edge = over ? sea.over() : from + Math.max(0, to - from - ((last.gone ?? 0) >= 1 ? -8 : 26)) * (last.gone ?? 0);
    const surge = over && loans.flood && !calm();
    void sea.place({ width, height, edge, side, surge });
    if (over) loans.flood = false;
    // What stands on the sand comes back once the water has passed it.
    if (surge) { page.classList.add("is-rising"); clearTimeout(rising); rising = window.setTimeout(() => page.classList.remove("is-rising"), 1250); }
    else if (!over) page.classList.remove("is-rising");
  }

  // Where to begin: the sample's stage, a link, or the person's own loans.
  const hash = stage ? (OPENS[stage].startsWith("#") ? OPENS[stage] : "") : location.hash;
  await Promise.race([w.look(), new Promise((r) => setTimeout(r, stage ? 5000 : 400))]);
  const { now, mine } = w.state.get();
  writer.start(stage && stage !== "empty" ? "trailer" : null, now || Math.floor(Date.now() / 1000));
  const id = idFromHash(hash, "loan");
  let first: Place = { at: "write" };
  if (stage && OPENS[stage] === "loan") first = { at: "loan", id: TRAILER };
  else if (stage && OPENS[stage] === "loans") first = { at: "loans" };
  else if (readLend(hash)) first = { at: "join", hash };
  else if (readInvite(hash)) first = { at: "invite", hash };
  else if (readYes(hash)) { const who = await w.hear(hash); const j = w.state.get().book.judges.find((x) => x.name === who); if (j) writer.pick(j); }
  else if (typeof id === "number") first = { at: "loan", id };
  else if (!stage && mine?.length) first = { at: "loans" };
  history.replaceState(first, "");
  enter(first);
  addEventListener("popstate", (e) => { sheet.away(); enter((e.state as Place | null) ?? { at: "write" }); });
  new ResizeObserver(() => fit()).observe(page);
  w.state.subscribe(() => draw());
  if (!stage) {
    const look = () => { if (!document.hidden) void w.look(); };
    setInterval(look, POLL);
    document.addEventListener("visibilitychange", look);
    // The first look may be slower than the first paint. Then a person with loans lands on them.
    if (mine === null) { const off = w.state.subscribe((s) => { if (s.mine === null) return; off(); if (place.at === "write" && s.mine.length && !hash) ctx.go({ at: "loans" }); }); }
  }
  await document.fonts.ready;
  draw();
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.removeAttribute("data-wait")));
}

// The page: one poster, and what this person can do about it. Each screen is a step in the browser's
// history, so back goes back one.

import { notify } from "./chain/host.ts";
import { localStore } from "./chain/host.ts";
import { PretendClock } from "./chain/clock.ts";
import { OPENS, SampleFiles, sample, stageFor, type Stage } from "./demo/sample.ts";
import { openStage } from "./demo/scenario.ts";
import { formatCash } from "./domain/cash.ts";
import { COLORS } from "./domain/poster.ts";
import { APP_URL, WEB_URL, idFromHash } from "./site.ts";
import type { App } from "./state/app.ts";
import type { Tx } from "./state/tx.ts";
import { World } from "./state/world.ts";
import type { Listed } from "./chain/bestoffer.ts";
import { el, put, said } from "./ui/el.ts";
import { ListPage } from "./ui/list.ts";
import { LotPage } from "./ui/lot.ts";
import { NewPage } from "./ui/new.ts";
import { go, type Ctx, type Place } from "./ui/parts.ts";
import { Sheet } from "./ui/sheet.ts";
import { Stage as Poster, frame } from "./ui/stage.ts";
import { loadFaces } from "./ui/text.ts";
import { trouble } from "./ui/words.ts";
import "@fontsource-variable/overpass/wght.css";
import "./ui/style.css";

const POLL = 8_000;

export function start(app: App): void {
  let gone = false;
  const begin = () => {
    const { place } = app.state.get();
    if (gone || place === "looking") return;
    gone = true;
    document.documentElement.dataset.place = place;
    history.scrollRestoration = "manual";
    void open(app, stageFor(location.hash, place));
  };
  app.state.subscribe(begin);
  begin();
}

/** Where a link leads: one thing, everything a seller has, or the form. Null when it says nothing. */
function placeIn(hash: string): Place | null {
  const id = idFromHash(hash, "lot"), who = /^#stall=(0x[0-9a-f]{40})$/i.exec(hash)?.[1];
  return id === "bad" ? { at: "lot", id: 999_999_999 } : id ? { at: "lot", id } : who ? { at: "stall", who: who.toLowerCase() } : hash === "#new" ? { at: "new" } : null;
}
interface Ground { w: World; tx: Tx; skip: ((to: number) => void) | null }
/** The sample at one of its stages, or the chain. */
async function groundOf(app: App, stage: Stage | null): Promise<Ground> {
  const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
  if (!stage) {
    const kv = await app.kv;
    const reader = async () => {
      const c = await app.reader();
      if (c.me() === null) { const k = await kv.get<{ h160?: unknown }>("account").catch(() => null); c.watching = typeof k?.h160 === "string" && /^0x[0-9a-f]{40}$/.test(k.h160) ? k.h160 : null; }
      return c;
    };
    return { w: new World({ sample: false, reader, signer: () => app.signer(), kv, files: app.files, clock: app.clock, username: () => app.username(), random }), tx: app.tx, skip: null };
  }
  const { contract, tx } = openStage(sample, stage, 180), clock = new PretendClock(), kv = localStore(null);
  clock.works = stage !== "noclock";
  let n = 0;
  const w = new World({ sample: true, reader: async () => contract, signer: async () => contract, kv, files: new SampleFiles(), clock, username: async () => "Kim", random: (k) => new Uint8Array(k).fill(++n) });
  if (stage === "sealed" || stage === "soon" || stage === "open") { const { YOURS, GUITAR } = await import("./demo/sample.ts"); await kv.set(`offer:${GUITAR}`, { amount: YOURS.amount.toString(), salt: YOURS.salt, name: YOURS.name }); }
  setInterval(() => { contract.advance(1); }, 1000);
  return { w, tx, skip: (to) => { contract.advance(Math.max(0, to - contract.now())); void w.look(); } };
}

async function open(app: App, stage: Stage | null): Promise<void> {
  const { w, tx, skip } = await groundOf(app, stage);
  const root = document.getElementById("app")!, sheet = new Sheet(tx);
  const top = el("header", { class: "top" }), page = el("main", { class: "page", tabindex: "-1" }, top);
  root.replaceChildren(page, sheet.el);
  let place: Place = { at: "home" };
  let stall: { who: string; list: Listed[] | null; by: string } = { who: "", list: null, by: "" };

  const ctx: Ctx = {
    w, sheet, app, skip, sample: stage !== null,
    go: (p) => { history.pushState(p, "", stage ? undefined : p.at === "lot" ? `#lot=${p.id}` : p.at === "stall" ? `#stall=${p.who}` : p.at === "new" ? "#new" : "#"); void enter(p); },
    draw: () => draw(),
    linkTo: (what) => `${WEB_URL}#${stage ? "demo=start" : typeof what === "number" ? `lot=${what}` : `stall=${what}`}`,
    again: (l, p) => {
      const next: Place = { at: "new" };
      history.pushState(next, "");
      void enter(next).then(() => news.fill({ name: l.name, floor: formatCash(l.floor), hold: formatCash(l.hold), ...(p ? { by: p.by, place: p.place, note: p.note, color: p.color } : {}) }, p?.picture && p.image ? { picture: p.picture, image: p.image } : null));
    },
    remind: async (text, at, id) => { if (!stage) await notify(text, `${APP_URL}#lot=${id}`, at); },
  };
  const lots = new LotPage(ctx), news = new NewPage(ctx), list = new ListPage(ctx);

  /** True when a screen has taken long enough to say that it is coming. */
  let slow = false;
  async function enter(p: Place): Promise<void> {
    place = p;
    slow = false;
    const timer = setTimeout(() => { slow = true; draw(); }, 500);
    await w.put(p.at === "lot" ? p.id : null);
    if (place !== p) return;
    if (p.at === "lot") await lots.show();
    if (p.at === "stall") { stall = { who: p.who, list: null, by: "" }; await showStall(p.who); }
    if (p.at === "new") news.show(w.state.get().now || Math.floor(Date.now() / 1000), !w.state.get().selling?.length);
    clearTimeout(timer);
    slow = true; // whatever is still missing now says so
    scrollTo(0, 0);
    draw();
    page.focus({ preventScroll: true });
  }
  async function showStall(who: string): Promise<void> {
    const all = await w.stall(who).catch(() => []), first = all[0] ? await w.poster(all[0].lot.poster) : null;
    stall = { who, list: all, by: first?.by ?? "" };
  }

  // A page with nothing on it is still a poster: what happened stands where the thing's name would.
  const bare = new Poster();
  const nothing = (sign: string, terms: string, ...kids: HTMLElement[]): HTMLElement[] => {
    page.dataset.at = "lot";
    void bare.set(sign, null);
    bare.draw({ offers: [], seen: null, best: 0, me: null });
    return [bare.el, el("section", { class: "deal" }, el("p", { class: "line" }, terms), ...kids)];
  };
  /** While the chain is read: the poster with nothing on it yet. */
  const waiting = (): HTMLElement[] => { page.dataset.at = "lot"; bare.draw({ offers: [], seen: null, best: 0, me: null }); void bare.set("One moment", null); return [bare.el, el("section", { class: "deal" })]; };
  let shown = "";
  /** Puts a screen's own elements on the page, once. */
  function mount(key: string, kids: () => HTMLElement[]): void {
    if (shown === key) return;
    shown = key;
    page.dataset.at = place.at;
    page.replaceChildren(top, ...kids());
  }
  function draw(): void {
    const v = w.state.get(), f = frame(), full = v.full;
    const busy = [v.selling, v.wanting].some((l) => (l?.length ?? 0) > 0);
    document.documentElement.style.setProperty("--u", `${f.u}px`);
    const seller = full && full !== "gone" ? full.lot.seller : null;
    put(top,
      el("button", { type: "button", class: "home", "data-key": "home", onclick: () => { if (place.at !== "home") ctx.go(stage && !busy ? { at: "new" } : { at: "home" }); } }, "Best Offer"),
      place.at === "lot" && seller && lots.poster ? el("button", { type: "button", class: "by", "data-key": "by", "data-content": true, onclick: () => ctx.go({ at: "stall", who: seller }) }, said(lots.poster.by)) : null);
    if (place.at === "lot") {
      if (!full || full === "gone") document.documentElement.style.setProperty("--bar", COLORS.lime);
      if (full === "gone") mount("gone", () => nothing("No such thing", "This link leads nowhere. Ask for it again.", go("Sell something", "again", () => ctx.go({ at: "new" }))));
      else if (!full || lots.of !== full.id) { if (v.trouble || slow) mount(v.trouble ? "trouble" : "wait", () => (v.trouble ? nothing("Can’t reach it", trouble(v.trouble), go("Try again", "retry", () => void enter(place))) : waiting())); }
      else {
        document.documentElement.style.setProperty("--bar", COLORS[lots.poster?.color ?? "lime"]);
        mount(`lot ${full.id}`, () => [lots.stage.el, lots.deal]);
        page.dataset.at = "lot";
        lots.stage.fit(f);
        lots.draw();
      }
      return;
    }
    if (place.at === "new" || (place.at === "home" && v.selling !== null && !busy)) {
      mount("new", () => [news.el]);
      if (place.at === "home") { place = { at: "new" }; page.dataset.at = "new"; news.show(v.now, true); }
      news.fit();
      return;
    }
    if (place.at === "home" && v.selling === null) { if (v.trouble || slow) mount(v.trouble ? "trouble" : "wait", () => (v.trouble ? nothing("Can’t reach it", trouble(v.trouble), go("Try again", "retry", () => void enter(place))) : waiting())); return; }
    mount("list", () => [list.el]);
    if (place.at === "home") list.draw("Yours", [{ name: "You sell", list: v.selling ?? [] }, { name: "You offered", list: v.wanting ?? [] }], true);
    else list.draw(stall.by || "For sale", [{ name: "", list: stall.list ?? [] }], false);
  }

  await loadFaces();
  document.documentElement.style.setProperty("--u", `${frame().u}px`);
  const first: Place = stage ? OPENS[stage] : placeIn(location.hash) ?? { at: "home" };
  history.replaceState(first, "");
  const waits = setTimeout(shownNow, 1200);
  w.state.subscribe(() => draw());
  await enter(first);
  if (stage === "new") await news.fill({ name: "Folding bike", floor: "60", hold: "200", day: 3, hour: 9, place: "12 Alder Street", by: "Alder Street Finds", note: "New tires. The bell is missing.", color: "yellow" }, await fetch("./things/bike.webp").then((r) => r.blob()).catch(() => null));
  addEventListener("popstate", (e) => { sheet.away(); void enter((e.state as Place | null) ?? { at: "home" }); });
  addEventListener("hashchange", () => { const p = placeIn(location.hash); if (!stage && p && JSON.stringify(p) !== JSON.stringify(place)) void enter(p); });
  // A scroll bar that comes or goes changes the width without a resize event.
  new ResizeObserver(() => { draw(); bare.fit(); }).observe(document.documentElement);
  addEventListener("resize", () => { draw(); bare.fit(); });

  // Nothing waits for a tap when the clock strikes: the page looks again at that second.
  let due = 0;
  setInterval(() => {
    const v = w.state.get(), f = v.full;
    if (document.hidden || !f || f === "gone" || f.lot.state !== "selling" || v.seen) return;
    void (stage ? w.look() : Date.now() / 1000 >= World.opensFor(f.lot.opensAt) && Date.now() - due > 3000 ? ((due = Date.now()), w.look()) : undefined);
  }, 1000);
  if (!stage) {
    const look = () => { if (!document.hidden) void w.look(); };
    setInterval(look, POLL);
    document.addEventListener("visibilitychange", look);
  }
  clearTimeout(waits);
  shownNow();
  function shownNow(): void { requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.removeAttribute("data-wait"))); }
}

// The way between the screens. Each one is a step in the browser's history, so back goes back one.

import type { Contract } from "./chain/ports.ts";
import { FIRST, stageFor, type Stage } from "./demo/sample.ts";
import type { Sale } from "./domain/sale.ts";
import { trouble } from "./domain/words.ts";
import { growerFromHash, idFromHash } from "./site.ts";
import type { App } from "./state/app.ts";
import { Clay } from "./ui/clay.ts";
import { fill, h } from "./ui/h.ts";
import { Home } from "./ui/home.ts";
import { Opening } from "./ui/open.ts";
import { Sheet, type Ask } from "./ui/sheet.ts";
import { signScreen } from "./ui/sign.ts";
import { Stall } from "./ui/stall.ts";
import { World } from "./ui/world.ts";
import "./ui/app.css";

type Place = { at: "home" } | { at: "stall"; id: number } | { at: "open" } | { at: "sign"; id: number } | { at: "torn" };

export function start(app: App): void {
  const root = document.getElementById("app")!;
  const settled = app.state.get().place === "looking" ? app.state.subscribe(() => { if (app.state.get().place !== "looking") { settled?.(); void run(app, root); } }) : null;
  if (!settled) void run(app, root);
}

async function run(app: App, root: HTMLElement): Promise<void> {
  const place = app.state.get().place === "app" ? "app" : "browser";
  const stage: Stage | null = stageFor(location.hash, place);
  document.documentElement.dataset.place = place;
  const w = new World(app, stage);
  const sheet = new Sheet(w.tx);
  const painted = () => document.documentElement.removeAttribute("data-wait");
  let contract: Contract | null = null;
  void (stage ? null : app.reader().then((c) => { contract = c; }, () => undefined));

  let where: Place = { at: "home" };
  let screen: { update?: () => Promise<void> | void; tick?: () => void } = {};
  const same = (a: Place, b: Place) => JSON.stringify(a) === JSON.stringify(b);

  // history.back() lands a moment later. Whatever comes next waits for it, or its popstate would undo the move.
  let landing: Promise<void> | null = null, landed: () => void = () => undefined;
  const stepBack = () => { landing = new Promise((done) => { landed = () => { landing = null; done(); }; }); setTimeout(landed, 1000); history.back(); };

  const go = (to: Place, replace = false): void => {
    if (landing) { void landing.then(() => go(to, replace)); return; }
    if (same(to, where) && root.firstChild) { void w.read(); return; }
    if (replace) history.replaceState(to, ""); else history.pushState(to, "");
    show(to);
  };
  const ways = {
    ask: (a: Ask): void => {
      if (landing) { void landing.then(() => ways.ask(a)); return; }
      history.pushState({ ...where, sheet: a.name }, ""); sheet.open(a);
    },
    home: () => go({ at: "home" }),
    openLike: (s: Sale) => { like = s; go({ at: "open" }); },
    sign: (s: Sale) => go({ at: "sign", id: s.id }),
    contract: () => w.demoContract ?? contract,
  };
  let like: Sale | null = null;

  sheet.onClose = () => {
    sheet.shut();
    void w.read();
    if ((history.state as { sheet?: string } | null)?.sheet) stepBack();
  };
  addEventListener("popstate", (e) => {
    const to = (e.state as (Place & { sheet?: string }) | null) ?? { at: "home" };
    if (sheet.ask) { sheet.shut(); void w.read(); }
    if (to.sheet) { history.back(); return; } // a sheet is not opened again from the history
    if (!same(strip(to), where)) show(strip(to));
    landed();
  });

  function show(to: Place): void {
    where = to;
    scrollTo(0, 0);
    switch (to.at) {
      case "stall": {
        const s = new Stall(w, ways);
        s.sheetChanged = () => sheet.update();
        s.closeSheet = () => sheet.dismiss();
        screen = { update: () => s.update(w.state.get()), tick: () => s.tick() };
        waiting(s.el);
        void w.visit(to.id);
        break;
      }
      case "home": {
        const s = new Home(w, (id) => go({ at: "stall", id }), () => { void w.last().catch(() => null).then((x) => { like = x; go({ at: "open" }); }); });
        screen = { update: () => s.update(w.state.get()) };
        waiting(s.el);
        void w.visit(null);
        break;
      }
      case "open": {
        const s = new Opening(w, ways, () => { void w.last().then((x) => { if (x) go({ at: "stall", id: x.id }, true); }); });
        screen = {};
        root.replaceChildren(s.el);
        void s.start(like).then(painted);
        break;
      }
      case "sign": {
        const s = w.state.get().sale;
        if (!s || s.id !== to.id) { go({ at: "stall", id: to.id }, true); break; }
        screen = {};
        root.replaceChildren(signScreen(s, stage !== null, () => history.back()));
        break;
      }
      case "torn": screen = {}; root.replaceChildren(torn(() => go({ at: "home" }))); break;
    }
  }

  /** The new screen takes over once its first read is in. Until then the last one stays, or a quiet line. */
  function waiting(el: HTMLElement): void {
    const at = where;
    const still = setTimeout(() => { if (where === at && !el.isConnected) root.replaceChildren(h("main", { class: "stall" }, h("p", { class: "line", role: "status" }, "Asking the stall for its price"))); }, root.firstChild ? 600 : 0);
    const off = w.state.subscribe((s) => {
      if (where !== at) { off(); clearTimeout(still); return; }
      const has = at.at === "stall" ? s.sale?.id === at.id : s.open !== null;
      if (s.trouble && !el.isConnected) {
        clearTimeout(still);
        const gone = s.trouble.code === "reverted";
        if (gone) { off(); show({ at: "torn" }); painted(); return; }
        fill(root, h("main", { class: "stall lost" }, h("h1", null, "No answer"), h("p", { class: "line", role: "alert" }, trouble(s.trouble)),
          h("button", { class: "slab ink", type: "button", "data-key": "act", onclick: () => void w.read() }, "Try again")));
        painted();
        return;
      }
      if (!has) return;
      clearTimeout(still);
      if (!el.isConnected) root.replaceChildren(el);
      void Promise.resolve(screen.update?.()).then(() => { if (sheet.ask) sheet.update(); painted(); });
    });
  }

  document.body.append(sheet.el);
  w.onTick(() => { screen.tick?.(); if (sheet.ask) sheet.update(); });

  const grower = growerFromHash(location.hash), id = idFromHash(location.hash, "sale");
  let first: Place = { at: "home" };
  if (stage) first = FIRST[stage];
  else if (grower === "bad" || id === "bad") first = { at: "torn" };
  else if (id !== null) first = { at: "stall", id };
  else if (grower !== null) first = await w.newest(grower).then((n): Place => (n > 0 ? { at: "stall", id: n } : { at: "torn" }), (): Place => ({ at: "home" }));
  if (stage === "again") like = await w.last();
  go(first, true);
  if (first.at === "torn") painted();
}

const strip = (p: Place & { sheet?: string }): Place => { const { sheet: _, ...rest } = p; return rest as Place; };

function torn(home: () => void): HTMLElement {
  const clay = new Clay();
  clay.edge = matchMedia("(min-width: 900px)").matches ? 40 : 16;
  void clay.show({ text: "?", height: 0.5, tint: "coral" });
  return h("main", { class: "stall" }, h("header", { class: "top" }, h("h1", null, "Last Bunch")),
    h("div", { class: "tally" }, h("p", { class: "count" }, "No stall here")),
    h("div", { class: "price" }, h("div", { class: "number", role: "group" }, clay.el)),
    h("div", { class: "under" }, h("p", { class: "line" }, "The link is broken. Scan the sign again."), h("button", { class: "slab coral", type: "button", "data-key": "act", onclick: home }, "See all stalls")));
}

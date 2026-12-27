// The way between the screens. Each one is a step in the browser's history, so back goes back one.

import { openPageCall, setPageCall, type PageSeen } from "./chain/minute.ts";
import type { Terms } from "./domain/meter.ts";
import { money, price, readTimesIn } from "./domain/words.ts";
import { HARBOR, LINA, nextMove, PEOPLE, ROOM, sample, stageFor, TRADES, type Stage } from "./demo/sample.ts";
import { idFromHash, joinerFromHash } from "./site.ts";
import type { App } from "./state/app.ts";
import { aboutScreen } from "./ui/about.ts";
import { CallScreen, type CallWays } from "./ui/call.ts";
import { PageScreen, ReachScreen, type Choice } from "./ui/caller.ts";
import { Desk } from "./ui/desk.ts";
import { fill, h } from "./ui/h.ts";
import { Instrument } from "./ui/instrument.ts";
import { go as button, Screen, type Shell } from "./ui/parts.ts";
import { AddScreen, JoinScreen, PeopleScreen } from "./ui/people.ts";
import type { Place } from "./ui/place.ts";
import { draftOf, opening, PICKS, priceScreen, type Draft } from "./ui/price.ts";
import { Sheet, type Ask } from "./ui/sheet.ts";
import { World } from "./ui/world.ts";
import "./ui/style.css";

interface Live { screen: Screen; update?(): void }

export function start(app: App): void {
  const root = document.getElementById("app")!;
  const run = () => {
    const place = app.state.get().place === "app" ? "app" : "browser";
    document.documentElement.dataset.place = place;
    history.scrollRestoration = "manual"; // a new screen starts at its top, also after a step back
    void open(app, root, stageFor(location.hash, place));
  };
  if (app.state.get().place !== "looking") { run(); return; }
  const off = app.state.subscribe(() => { if (app.state.get().place !== "looking") { off(); run(); } });
}

const samePlace = (a: Place, b: Place) => a.at === b.at && ("id" in a ? a.id : 0) === ("id" in b ? b.id : 0);

/** One run of the page: on the sample when `stage` names one, on the person's own data when it is null. */
async function open(app: App, root: HTMLElement, stage: Stage | null): Promise<void> {
  readTimesIn(stage ? "America/New_York" : undefined);
  const w = new World(app, stage);
  const sheet = new Sheet(w.tx, () => w.signIn());
  const strip = h("aside", { class: "strip", "aria-label": "The sample" });
  document.body.append(sheet.el, strip);

  let draft: Draft = draftOf(), trade = 1, editing: number | null = null;
  let choice: { page: number; ch: Choice } | null = null;
  let where: Place | null = null, live: Live | null = null;

  const painted = () => {
    if (!document.documentElement.hasAttribute("data-wait")) return;
    void document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => document.documentElement.removeAttribute("data-wait"), 60))));
  };

  // history.back() lands a moment later. Whatever comes next waits for it, or its popstate would undo the move.
  let landing: Promise<void> | null = null, landed = (): void => undefined;
  const stepBack = () => {
    landing = new Promise((done) => { landed = () => { landing = null; done(); }; });
    setTimeout(landed, 1000);
    history.back();
  };
  const go = (to: Place, replace = false): void => {
    if (landing) { void landing.then(() => go(to, replace)); return; }
    if (where && samePlace(to, where)) { void w.read(); return; }
    if (replace) history.replaceState(to, ""); else history.pushState(to, "");
    show(to);
  };
  const ask = (a: Ask): void => {
    if (landing) { void landing.then(() => ask(a)); return; }
    history.pushState({ ...where, sheet: true }, "");
    sheet.open(a);
  };
  sheet.onClose = () => {
    sheet.shut();
    void w.read();
    if ((history.state as { sheet?: boolean } | null)?.sheet) stepBack();
  };
  addEventListener("popstate", (e) => {
    const { sheet: was, ...to } = (e.state ?? { at: "price" }) as Place & { sheet?: boolean };
    if (sheet.ask) { sheet.shut(); void w.read(); }
    if (was) { history.back(); return; } // a sheet is not opened again from the history
    if (!where || !samePlace(to as Place, where)) show(to as Place);
    landed();
  });

  const home = () => { void homePlace(w).then((to) => go(to)); };
  const shell: Shell = { sample: stage !== null, home };
  const terms = (): Terms => ({ name: draft.name, about: draft.about, rate: draft.rate, free: draft.free, every: draft.every, walkIn: draft.walkIn });
  const ways: CallWays = { ask, desk: (id) => go({ at: "desk", id }), page: (id) => go({ at: "page", id }) };

  const set = (next: Live) => {
    const first = live === null;
    live = next;
    root.replaceChildren(next.screen.el);
    scrollTo(0, 0);
    next.update?.();
    drawStrip();
    if (!first) next.screen.focus();
    painted();
  };

  function show(to: Place): void {
    where = to;
    w.forget();
    switch (to.at) {
      case "price":
        void w.visit(null);
        set({ screen: priceScreen(draft, { sample: shell.sample, home: editing === null ? undefined : home, button: editing === null ? "Get my link" : "Keep this price", pick: (i) => { trade = i; draft.name = draft.about = ""; }, next: () => { if (editing === null) go({ at: "about" }); else history.back(); } }) });
        break;
      case "about": {
        void w.visit(null);
        // The sample types for the person: each price on the first screen has a trade behind it.
        if (stage && editing === null && draft.name === "") Object.assign(draft, TRADES[draft.other === null ? trade : 1]);
        const put = () => set({ screen: aboutScreen(draft, { ...shell, hint: stage ? TRADES[trade]! : null, button: editing === null ? "Make my page" : "Save it", price: () => (editing === null ? history.back() : go({ at: "price" })), next: save }) });
        if (!stage && editing === null && draft.name === "") void w.appName().then((n) => { draft.name ||= n; if (where === to) put(); });
        put();
        break;
      }
      case "change": {
        const fill = (p: PageSeen) => { editing = to.id; draft = { ...p.terms, other: PICKS.some((x) => x.rate === p.terms.rate) ? null : String(Number(p.terms.rate) / 1e6) }; go({ at: "about" }, true); };
        const { page } = w.state.get();
        if (page?.id === to.id) fill(page); else void w.visit({ page: to.id }).then(() => { const p = w.state.get().page; if (where === to && p) fill(p); });
        break;
      }
      case "desk": editing = null; load(to, { page: to.id }, () => new Desk(w, shell, { ...ways, change: () => go({ at: "change", id: to.id }), people: () => go({ at: "people", id: to.id }), call: (id) => go({ at: "call", id }), chat: () => undefined })); break;
      case "people": load(to, { page: to.id }, () => new PeopleScreen(w, shell, { ask })); break;
      case "join": load(to, { page: to.id }, () => new JoinScreen(w, shell, ways)); break;
      case "add": load(to, { page: to.id }, () => new AddScreen(w, to, shell, () => go({ at: "people", id: to.id }, true))); break;
      case "call": load(to, { call: to.id }, () => new CallScreen(w, to.id, shell, ways)); break;
      case "page": case "reach": load(to, { page: to.id }, async () => {
        const { page } = w.state.get(), me = w.me();
        if (page!.people.some((p) => p.who === me)) return { at: "desk", id: to.id };
        const mine = await w.openCall(to.id);
        if (mine !== null) return { at: "call", id: mine };
        if (choice?.page !== to.id) choice = { page: to.id, ch: { limit: 0n, typed: null, note: await w.saved() } };
        if (to.at === "reach" && choice.ch.limit === 0n) return { at: "page", id: to.id };
        const caller = { ask, reach: () => { void w.enter("go").then((ok) => { if (ok) go({ at: "reach", id: to.id }); }); }, own: () => go({ at: "price" }), asked: () => { void w.openCall(to.id).then((id) => { if (id !== null) go({ at: "call", id }, true); }); } };
        return to.at === "page" ? new PageScreen(w, choice.ch, shell, caller) : new ReachScreen(w, choice.ch, shell, caller);
      }); break;
      case "torn": void w.visit(null); set(torn(shell, home)); break;
    }
  }

  /** Reads first, then puts the screen up, or goes where it turns out to belong. */
  function load(to: Place, target: { page: number } | { call: number }, make: () => Live | Place | Promise<Live | Place>): void {
    const wait = setTimeout(() => { if (where === to) set(quiet(shell, "Reading the clock…")); }, 400);
    const put = async () => {
      const x = await make();
      if (where !== to) return;
      if ("at" in x) go(x, true); else set(x);
    };
    void w.visit(target).then(() => {
      clearTimeout(wait);
      if (where !== to) return;
      const { page, trouble } = w.state.get();
      if (page) { void put(); return; }
      if (trouble?.code === "reverted") { show({ at: "torn" }); return; }
      const off = w.state.subscribe(() => { if (where !== to) off(); else if (w.state.get().page) { off(); void put(); } });
      set(quiet(shell, "No answer yet. Still trying.", () => void w.read()));
    });
  }

  function save(): void {
    const t = terms();
    if (editing !== null) {
      const id = editing;
      ask({ title: "Save your page?", rows: [["New price", price(t)], ["Calls already asked", "Keep the old price"], ["Costs you", "Nothing"]], button: "Save it", call: () => setPageCall(id, t), done: () => go({ at: "desk", id }) });
      return;
    }
    ask({
      title: "Put your page up?",
      rows: [["Everyone can see", t.walkIn ? "This page, and what each visit paid" : "This page, and what each call paid"], ["Their money", t.walkIn ? "Held on Polkadot before they walk in" : "Held on Polkadot before you call"], ["You’re paid", "Seconds after the clock stops"], ["Later", "Edit it or close it any time"], ["Costs you", "Nothing"]],
      button: "Put it up",
      call: async () => openPageCall(t, (await w.appName()) || t.name.slice(0, 24), (await w.keys()).public),
      done: () => { void w.ownPage().then((p) => { if (p) go({ at: "desk", id: p.id }, true); }); },
    });
  }

  // ---------------------------------------------------------------- the sample's other side

  function drawStrip(): void {
    const c = w.demo?.contract, me = c?.me();
    if (!c || !me || !where) { strip.hidden = true; return; }
    const parts: Node[] = [];
    if (where.at === "page") {
      for (const [id, name, who] of [[LINA, "Lina Duarte", PEOPLE.theo], [HARBOR, "Harbor Books", PEOPLE.june], [ROOM, "Room Two", PEOPLE.kit]] as const) {
        if (c.peek().pages[id - 1]) parts.push(h("button", { type: "button", "data-key": `s${id}`, data: true, "aria-pressed": String(where.at === "page" && where.id === id), onclick: () => { c.as(who); go({ at: "page", id }); } }, name));
      }
    } else if (where.at === "desk" || where.at === "call") {
      const move = nextMove(c, me), a = w.state.get().asks[0], { page } = w.state.get();
      if (move) parts.push(h("button", { type: "button", "data-key": "next", onclick: () => { move.run(); void w.moved(); } }, move.say));
      if (a && a.state !== "over" && page) {
        const seller = me !== a.caller, to = seller ? a.caller : page.owner;
        parts.push(h("button", { type: "button", "data-key": "swap", onclick: () => { c.as(to); if (where && samePlace(where, { at: "call", id: a.id })) void w.read(); else go({ at: "call", id: a.id }); } }, seller ? "Caller’s side" : "Seller’s side"));
      }
    }
    strip.hidden = parts.length === 0;
    fill(strip, parts.length > 0 && h("p", null, "In the sample"), parts);
  }

  w.state.subscribe(() => { live?.update?.(); drawStrip(); });
  w.onTick(() => { live?.update?.(); drawStrip(); });

  go(await firstPlace(w, stage), true);
}

/** Where a person with something going on belongs: their open call, their page, or the first question. */
async function homePlace(w: World): Promise<Place> {
  try {
    const call = await w.openCall();
    if (call !== null) return { at: "call", id: call };
    const own = await w.ownPage();
    if (own) return { at: "desk", id: own.id };
  } catch { /* the first question works without the chain */ }
  return { at: "price" };
}
async function firstPlace(w: World, stage: Stage | null): Promise<Place> {
  if (stage) return sample.stages[stage].place;
  const { hash } = location, page = idFromHash(hash, "page"), join = idFromHash(hash, "join"), add = joinerFromHash(hash);
  if (page === "bad" || join === "bad" || add === "bad") return { at: "torn" };
  if (page !== null) return { at: "page", id: page };
  if (join !== null) return { at: "join", id: join };
  if (add !== null) return { at: "add", ...add };
  return homePlace(w);
}

function quiet(shell: Shell, text: string, again?: () => void): Live {
  const screen = new Screen(shell);
  screen.draw({ title: text, act: again && button(null, "again", "Try again", again) });
  return { screen };
}
function torn(shell: Shell, home: () => void): Live {
  const screen = new Screen(shell), lines = new Instrument(), { rate, free } = draftOf();
  // The two lines, broken off.
  lines.set({ rate, free, limit: opening({ rate, free }).limit, minute: 7, until: 7, from: "", to: "", dark: "", white: "", waiting: true, still: true });
  screen.draw({ title: "This link is broken", known: h("p", null, "Ask for it again."), lines, act: button(null, "home", "Sell your own time", home) });
  return { screen };
}

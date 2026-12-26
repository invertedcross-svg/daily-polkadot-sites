// The way between the screens. Each is a step in the browser's history, so back goes back one.

import { goneIn, nameOf, openIn, sample, SampleFiles, stageFor, type Stage } from "./demo/sample.ts";
import { openStage } from "./demo/scenario.ts";
import { idFromHash } from "./site.ts";
import type { App } from "./state/app.ts";
import { Shop } from "./state/shop.ts";
import type { Tx } from "./state/tx.ts";
import { Board, type Ways } from "./ui/board.ts";
import { calm } from "./ui/el.ts";
import { PostPage } from "./ui/post.ts";
import { Sheet } from "./ui/sheet.ts";
import "./fonts.gen.css";
import "./ui/style.css";

type Place = { at: "board"; id: number | null } | { at: "post" };

export function start(app: App): void {
  const go = () => {
    const { place, theme } = app.state.get();
    if (theme) document.documentElement.dataset.theme = String(theme);
    if (place === "looking") return false;
    document.documentElement.dataset.place = place;
    history.scrollRestoration = "manual";
    void open(app, stageFor(location.hash, place));
    return true;
  };
  app.state.subscribe(({ theme }) => { if (theme) document.documentElement.dataset.theme = String(theme); });
  if (go()) return;
  const off = app.state.subscribe(() => { if (go()) off(); });
}

/** The shop on the person's own data, or on the sample. */
function shopOn(app: App, stage: Stage | null): { shop: Shop; tx: Tx; own(): Promise<number | null> } {
  if (stage) {
    const { contract, live, tx } = openStage(sample, stage, 210), files = new SampleFiles(contract);
    files.gone = goneIn(stage);
    let cut = stage === "offline";
    const reader = async () => { if (cut) throw new Error("no answer"); return contract; };
    setInterval(() => contract.advance(1), 1000);
    return { shop: new Shop({ sample: true, reader, again: () => { cut = false; }, signer: async () => contract, files, front: (d) => files.front(d), live, name: async () => nameOf(contract.me()), keepName: async () => undefined }), tx, own: async () => openIn(stage) };
  }
  const reader = async () => {
    const c = await app.reader();
    if (c.me() === null) {
      const kept = await (await app.kv).get<{ h160?: unknown }>("account").catch(() => null);
      if (typeof kept?.h160 === "string" && /^0x[0-9a-f]{40}$/.test(kept.h160)) c.watching = kept.h160;
    }
    return c;
  };
  const name = async () => { const kept = await (await app.kv).get<unknown>("name").catch(() => null); return typeof kept === "string" && kept ? kept : ((await app.username().catch(() => null)) ?? "").split(/[.\s]/)[0]!.slice(0, 24); };
  const shop = new Shop({ sample: false, reader, signer: () => app.signer(), files: app.files, live: app.live, name, keepName: async (n) => { await (await app.kv).set("name", n).catch(() => undefined); } });
  const look = () => { if (!document.hidden) void shop.look(); };
  setInterval(look, 12_000);
  document.addEventListener("visibilitychange", look);
  return { shop, tx: app.tx, own: async () => null };
}

async function open(app: App, stage: Stage | null): Promise<void> {
  const root = document.getElementById("app")!, { shop, tx, own } = shopOn(app, stage), sheet = new Sheet(tx);
  document.body.append(sheet.el);
  const name = { value: "" };
  void shop.name().then((n) => { name.value ||= n; }, () => undefined);
  let where: Place = { at: "board", id: null };

  // history.back() lands a moment later, so whatever comes next waits for it.
  let landing: Promise<void> | null = null, landed = (): void => undefined;
  const back = () => { landing = new Promise((r) => { landed = () => { landing = null; r(); }; }); setTimeout(() => landed(), 900); history.back(); };
  const go = (to: Place, replace = false): void => {
    if (landing) { void landing.then(() => go(to, replace)); return; }
    if (replace) history.replaceState(to, ""); else history.pushState(to, "");
    show(to);
  };
  const ways: Ways = {
    ask: (a) => { if (landing) { void landing.then(() => ways.ask(a)); return; } history.pushState({ ...where, sheet: true }, ""); sheet.open(a); },
    // Closing a set is a step back to where the board was; opening another replaces the one that is open.
    open: (id) => { if (where.at === "board" && where.id !== null) go({ at: "board", id }, true); else go({ at: "board", id }); },
    post: () => go({ at: "post" }),
  };
  sheet.onClose = () => { sheet.shut(); if ((history.state as { sheet?: boolean } | null)?.sheet) back(); };
  addEventListener("popstate", (e) => {
    const { sheet: was, ...to } = (e.state ?? { at: "board", id: null }) as Place & { sheet?: boolean };
    if (sheet.ask) sheet.shut();
    if (was) { history.back(); return; } // forward into a closed sheet
    if (JSON.stringify(to) !== JSON.stringify(where)) show(to as Place);
    landed();
  });

  const board = new Board(shop, ways, name);
  function show(to: Place): void {
    const from = where;
    where = to;
    if (to.at === "post") {
      root.replaceChildren(new PostPage(shop, name.value, back, (id) => go({ at: "board", id }, true)).el);
      scrollTo(0, 0);
      return;
    }
    if (!root.contains(board.el)) { root.replaceChildren(board.el); scrollTo(0, 0); }
    void shop.open(to.id);
    board.show(to.id, from.at === "post");
    if (to.id !== null && from.at === "board") requestAnimationFrame(() => board.el.querySelector(".is-open")?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" }));
  }

  const hash = idFromHash(location.hash, "set"), first = stage ? await own() : typeof hash === "number" ? hash : null;
  shop.state.subscribe(() => { if (where.at === "board") board.update(); });
  root.replaceChildren(board.el);
  history.replaceState({ at: "board", id: first }, "");
  where = { at: "board", id: first };
  board.show(first, true);
  await Promise.all([shop.open(first), shop.look()]);
  board.show(first, true);
  await Promise.all([Promise.race([board.ready(), new Promise((r) => setTimeout(r, 4000))]), document.fonts?.ready]);
  const seen = stage !== "start" || calm();
  if (!seen) board.play(() => undefined);
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.removeAttribute("data-wait")));
}

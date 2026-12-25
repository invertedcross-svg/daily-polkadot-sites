// The way between windows: which one is open, the back button, and the strip at the top.

import "./ui/app.css";
import { NAMES, OPENS, sample, stageFor } from "./demo/sample.ts";
import { openStage } from "./demo/scenario.ts";
import type { App } from "./state/app.ts";
import { createShop, type Shop } from "./state/shop.ts";
import { idFromHash } from "./site.ts";
import { deskScreen } from "./ui/desk.ts";
import { h, put } from "./ui/dom.ts";
import { messageScreen } from "./ui/message.ts";
import { checker } from "./ui/pixels.ts";
import { putUpScreen } from "./ui/put-up.ts";
import { shelfScreen } from "./ui/shelf.ts";
import { makeSky } from "./ui/sky.ts";
import { solveScreen, type Screen } from "./ui/solve.ts";

/** "p=2", "shelf", "desk" or "put-up". */
export type Place = string;

export function start(app: App): void {
  const root = document.getElementById("app")!;
  const canvas = h("canvas", { id: "sky", "aria-hidden": "true" }), sky = makeSky(canvas);
  document.body.prepend(canvas);
  const css = document.documentElement.style;
  css.setProperty("--dither", checker("#c6ccc8", "#8e9b97"));
  css.setProperty("--dither-sun", checker("#ffd75e", "#c9b06a"));

  const looking = app.state.subscribe((s) => { if (s.place !== "looking") { looking(); void open(app, root, sky, s.place); } });
  if (app.state.get().place !== "looking") { looking(); void open(app, root, sky, app.state.get().place as "app" | "browser"); }
}

async function open(app: App, root: HTMLElement, sky: ReturnType<typeof makeSky>, where: "app" | "browser"): Promise<void> {
  document.documentElement.classList.add(where);
  const stage = stageFor(location.hash, where);
  const shop = stage ? await sampleShop(stage) : await app.shop();
  const main = h("main");
  const puzzles = h("button", { "data-go": "shelf", onclick: () => go("shelf") }, "Puzzles");
  put(root, h("div.top", {}, h("p.brand", {}, "Fifty Across", shop.sample && h("small", {}, "Sample: no real money")), puzzles), main);

  let screen: Screen | null = null, shown: Place = "";
  const show = (to: Place) => {
    screen?.stop();
    shown = to;
    const id = to.startsWith("p=") ? Number(to.slice(2)) : 0;
    // Kept in its place, so the strip never changes height. A message has its own way back.
    puzzles.style.visibility = to === "shelf" ? "hidden" : "";
    screen = to === "shelf" ? shelfScreen(shop, sky, go)
      : to === "desk" ? deskScreen(shop, sky, go)
      : to === "put-up" ? putUpScreen(shop, sky, go)
      : id > 0 && shop.state.get().books[id]?.file === "here" ? solveScreen(shop, shop.listing(id)!, sky, () => go("shelf"), stage ? async () => false : app.openChat)
      : messageScreen(shop, id, sky, go, () => show(to));
    root.classList.toggle("lost", screen.el.classList.contains("alone"));
    main.className = `at-${to.replace(/=.*/, "")}`;
    put(main, screen.el);
    if (id > 0) void shop.bring(id);
  };
  function go(to: Place) {
    if (to === shown) return;
    history.pushState({ to }, "");
    show(to);
    scrollTo(0, 0);
    main.querySelector<HTMLElement>("h1")?.focus();
  }
  addEventListener("popstate", (e) => { const to = (e.state as { to?: unknown } | null)?.to; if (typeof to === "string") { document.querySelector("dialog")?.close(); show(to); } });
  addEventListener("hashchange", () => location.reload()); // a link to another puzzle was opened in this page

  const asked = idFromHash(location.hash, "p");
  let to: Place | null = stage ? OPENS[stage] ?? null : asked === "bad" ? "p=0" : asked ? `p=${asked}` : null;
  const looked = shop.look();
  if (to === null) { await looked; to = home(shop); }
  if (to.startsWith("p=")) await Promise.race([shop.bring(Number(to.slice(2))), new Promise((r) => setTimeout(r, 1200))]);
  history.replaceState({ to }, "");
  show(to);
  await document.fonts.ready.catch(() => undefined);
  requestAnimationFrame(() => document.documentElement.removeAttribute("data-wait"));

  if (stage) return;
  // The person's own account may arrive later, and the shelf changes while the page is open.
  let who = "";
  app.state.subscribe((s) => { if (s.account.status === "ready" && s.account.h160 !== who) { who = s.account.h160; void shop.look(); } });
  setInterval(() => { if (!document.hidden) void shop.look(); }, 30_000);
}

/** The newest puzzle this person can play, or the shelf when there is none. */
function home(shop: Shop): Place {
  const s = shop.state.get();
  const l = s.list.find((x) => !x.shelved || s.opened.includes(x.id));
  return l ? `p=${l.id}` : "shelf";
}

async function sampleShop(stage: NonNullable<ReturnType<typeof stageFor>>): Promise<Shop> {
  const { contract, files, kv } = await openStage(sample, stage);
  return createShop({ sample: true, reader: async () => contract, signer: async () => contract, files, kv, username: async () => NAMES[contract.me() ?? ""] ?? null, allowNews: async () => true });
}

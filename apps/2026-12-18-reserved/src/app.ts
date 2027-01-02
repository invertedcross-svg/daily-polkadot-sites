// The app shell: works out where it’s running (inside the Polkadot app, a plain browser, or the
// demo), opens what that place allows, and routes by the URL hash.
//   #, #how            home (and its "how it works" part)
//   #r=<id>            one restaurant on Paseo: book a table, your bookings there, and for its
//                      owner, tonight’s plan and phone bookings
//   #join              add your restaurant (inside the Polkadot app)
//   #mine              your bookings everywhere
//   #demo[=<stage>]    Cevichería Marisol in Miami, at one moment of the story in PRODUCT.md
// Shape follows Sign Off and other sites in this repo.

import { h, replace, toast } from "./ui/dom.ts";
import { photo } from "./ui/photo.ts";
import { APP_URL, insideHost, openStore, connect, askToSend, topUpFees, followHostTheme, type Store, type Session } from "./chain/host.ts";
import type { PaseoChain } from "./chain/paseo.ts";
import type { Demo, Stage } from "./demo.ts";

export interface Ctx {
  inHost: boolean;
  store: Store;
  session: Session | null;
  appUrl: string;
  /** Paseo for reading only: never asks for anything. */
  reader(): Promise<PaseoChain>;
  /** Paseo with the Polkadot app’s signer: call only on a restaurant’s page, the join form or your bookings, never on the home page. */
  paseo(): Promise<PaseoChain>;
  go(hash: string): void;
  setMode(text: string, kind?: "live" | "demo" | "view"): void;
}

let readerP: Promise<PaseoChain> | null = null;
let sessionP: Promise<Session | null> | null = null;
let current: { destroy(): void } | null = null;
let demo: Demo | null = null;
let demoHash: string | null = null;

/** "#r=12" -> 12; "bad" for a restaurant link that’s been cut or mangled; null for other hashes. */
export function parseRestaurantHash(hash: string): number | "bad" | null {
  const m = /^#r=(.*)$/.exec(hash);
  if (!m) return null;
  return /^\d{1,9}$/.test(m[1]) ? Number(m[1]) : "bad";
}

export async function boot(root: HTMLElement) {
  const main = root.querySelector<HTMLElement>("#main")!;
  const mode = root.querySelector<HTMLElement>("#mode")!;

  // Theme: the Polkadot app’s when inside it, otherwise the device’s.
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = (dark: boolean) => { document.documentElement.dataset.theme = dark ? "dark" : "light"; };
  apply(media.matches);
  media.addEventListener("change", (e) => apply(e.matches));

  const inHost = await insideHost();
  if (inHost) void followHostTheme(apply);
  const store = await openStore(inHost);

  const ctx: Ctx = {
    inHost,
    store,
    session: null,
    appUrl: APP_URL,
    reader: () => {
      if (!readerP) {
        readerP = import("./chain/paseo.ts").then((m) => m.PaseoChain.open());
        readerP.catch(() => { readerP = null; });
      }
      return readerP;
    },
    paseo: async () => {
      const chain = await ctx.reader();
      if (!inHost) return chain;
      sessionP ??= connect().then((s) => {
        ctx.session = s;
        s?.onChange((a) => {
          rememberAccount(ctx, s);
          toast(a ? "Signed in" : "Signed out of the Polkadot app", "info");
          window.dispatchEvent(new Event("reserved:account"));
        });
        return s;
      });
      const s = await sessionP;
      if (!s) sessionP = null; // the next try connects again
      if (s) {
        chain.setSigning(s.signing());
        chain.askToSend = askToSend;
        chain.topUpFees = topUpFees;
        chain.askAccount = async () => { await s.retry(); chain.setSigning(s.signing()); };
        s.onChange(() => chain.setSigning(s.signing()));
        rememberAccount(ctx, s);
      }
      return chain;
    },
    go: (hash) => { if (location.hash === hash) void route(); else location.hash = hash; },
    setMode: (text, kind = "view") => { mode.textContent = text; mode.dataset.kind = kind; mode.hidden = !text; },
  };

  async function route() {
    const hash = decodeURIComponent(location.hash);
    if (hash.startsWith("#demo") && demo && demoHash === hash && current) return;
    current?.destroy();
    current = null;
    if (!hash.startsWith("#demo")) { demo = null; demoHash = null; }
    const rid = parseRestaurantHash(hash);
    // The owner’s side is night from the first frame, so it never flashes the light top bar.
    document.body.classList.toggle("night", /^#demo=(plan|phone)\b/.test(hash) || hash === "#join");
    document.body.dataset.route = hash.startsWith("#demo") ? "demo" : rid !== null ? "restaurant" : hash === "#join" ? "join" : hash === "#mine" ? "mine" : "home";
    if (hash !== "#how") window.scrollTo({ top: 0 });
    main.setAttribute("aria-busy", "true");
    const live = () => ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
    try {
      if (hash.startsWith("#demo")) {
        const stage = (hash.split("=")[1] ?? "guest") as Stage;
        replace(main, h("section.page.loading-page", h("p", "Setting up Cevichería Marisol…")));
        const m = await import("./demo.ts");
        demo = await m.Demo.start(m.STAGES.includes(stage) ? stage : "guest");
        demoHash = hash;
        ctx.setMode("Sample: nothing is saved", "demo");
        const { RestaurantScreen } = await import("./screens/restaurant.ts");
        const s = new RestaurantScreen(main, ctx, { demo, id: 0 });
        current = s;
        await s.start();
      } else if (rid !== null) {
        if (rid === "bad") { brokenLink(main); return; }
        live();
        const { RestaurantScreen } = await import("./screens/restaurant.ts");
        const s = new RestaurantScreen(main, ctx, { id: rid });
        current = s;
        await s.start();
      } else if (hash === "#join") {
        live();
        const { JoinScreen } = await import("./screens/join.ts");
        const s = new JoinScreen(main, ctx);
        current = s;
        await s.start();
      } else if (hash === "#mine") {
        live();
        const { MineScreen } = await import("./screens/mine.ts");
        const s = new MineScreen(main, ctx);
        current = s;
        await s.start();
      } else {
        ctx.setMode(inHost ? "Paseo" : "", "live");
        const { HomeScreen } = await import("./screens/home.ts");
        const s = new HomeScreen(main, ctx);
        current = s;
        await s.start();
        if (hash === "#how") document.getElementById("how")?.scrollIntoView({ block: "start" });
      }
    } catch (e) {
      console.warn(e);
      replace(main, h("section.page.error-page", h("h1", "Something went wrong"), h("p", "This page didn’t load. Reload to try again."), h("a.btn.primary", { href: "#" }, "Go to the start")));
    } finally {
      // The new page eases in (style.css, "page"); not on refreshes inside a page.
      main.classList.remove("page-in");
      void main.offsetWidth;
      main.classList.add("page-in");
      window.setTimeout(() => main.classList.remove("page-in"), 700);
      main.removeAttribute("aria-busy");
      main.focus({ preventScroll: true });
    }
  }

  // Over the home page’s photograph the top bar is clear; once the page scrolls it gets a ground.
  const onScroll = () => document.body.classList.toggle("scrolled", window.scrollY > 24);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  window.addEventListener("hashchange", () => void route());
  await route();
  document.documentElement.classList.add("ready");
}

/** Leaves the account’s contract address in the app’s storage, so the chat bot can follow this
 *  person’s bookings and restaurant even when the app gives the bot no account of its own. */
function rememberAccount(ctx: Ctx, s: { signing(): { h160: string } | null; username?: string | null }) {
  const h160 = s.signing()?.h160;
  if (h160) void ctx.store.set("account", { h160, at: Date.now() }).catch(() => undefined);
}

/** Adds a restaurant to the ones the chat bot opens a room for (newest last, at most 12). */
export async function rememberChat(ctx: Ctx, id: number) {
  try {
    const l = await ctx.store.get<unknown[]>("chat-with");
    const list = (Array.isArray(l) ? l : []).filter((x): x is number => typeof x === "number" && x !== id);
    await ctx.store.set("chat-with", [...list, id].slice(-12));
  } catch { /* the chat just won’t open a room for it */ }
}

function brokenLink(main: HTMLElement) {
  replace(main,
    h("section.page.error-page.with-photo",
      photo("table-candle", { decorative: true, sizes: "100vw", className: "error-photo" }),
      h("h1", "This link is missing part of its number."),
      h("p", "The restaurant’s number is missing or has extra characters, so the page can’t open. This often happens when a link is copied across two lines."),
      h("p", "Ask the restaurant to send the link again, or try the test restaurant."),
      h("div.row", h("a.btn.primary", { href: "#r=0" }, "Open the test restaurant"), h("a.text-link.on-night", { href: "#demo" }, "See the sample restaurant")),
    ),
  );
}

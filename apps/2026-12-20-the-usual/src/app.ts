// The app shell: works out where it's running (inside the Polkadot app, a plain browser, or the
// demo), opens what that place allows, and routes by the URL hash.
//   #                 home
//   #b=<id>           a bakery, as a regular: your usual, this week, spares, receipts
//   #bake=<id>        a bakery, as its baker: the bake list, the run, the dough, the pickup list
//   #new              write a bakery
//   #mine             your usuals and your bakeries
//   #demo[=<stage>]   Small Hours Bakery, the week of 26 December (PRODUCT.md, "Scenario")
// Shape follows Reserved and Pens Down in this repo.

import { h, replace, toast } from "./ui/dom.ts";
import { photo } from "./ui/photo.ts";
import { APP_URL, insideHost, openStore, connect, askToSend, topUpFees, followHostTheme, type Store, type Session } from "./chain/host.ts";
import type { PaseoChain } from "./chain/paseo.ts";
import type { Backend } from "./chain/types.ts";
import type { Clock } from "./domain/club.ts";
import type { DemoRun } from "./screens/demo-run.ts";

export interface Ctx {
  inHost: boolean;
  store: Store;
  session: Session | null;
  appUrl: string;
  /** Paseo for reading only: never asks for anything. */
  reader(): Promise<PaseoChain>;
  /** Paseo with the Polkadot app's signer: only on a bakery's page, the form or your usuals, never on the home page. */
  paseo(): Promise<PaseoChain>;
  go(hash: string): void;
  setMode(text: string, kind?: "live" | "demo" | "view"): void;
}

/** What a bakery screen is given: where to read and write, whose eyes, which clock. */
export interface Where {
  backend: Backend;
  clock: Clock;
  /** Display names by address (the demo's); live screens show "you" and short addresses. */
  names?: Map<string, string>;
  demo?: DemoRun;
  /** Live, but outside the Polkadot app: reading only. */
  viewOnly?: boolean;
}

export interface Screen { start(): Promise<void>; refresh?(): Promise<void>; destroy(): void }

let readerP: Promise<PaseoChain> | null = null;
let sessionP: Promise<Session | null> | null = null;
let current: (Screen & { kind?: string }) | null = null;
let demo: DemoRun | null = null;

/** "#b=12" -> 12; "bad" for a link that's been cut or mangled; null for other hashes. */
export function parseIdHash(hash: string, key: "b" | "bake"): number | "bad" | null {
  const m = new RegExp(`^#${key}=(.*)$`).exec(hash);
  if (!m) return null;
  return /^\d{1,9}$/.test(m[1]) && Number(m[1]) > 0 ? Number(m[1]) : "bad";
}

export const localClock = (): Clock => ({ offsetMin: -new Date().getTimezoneOffset() });

export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export async function boot(root: HTMLElement) {
  const main = root.querySelector<HTMLElement>("#main")!;
  const mode = root.querySelector<HTMLElement>("#mode")!;

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = (dark: boolean) => { document.documentElement.dataset.theme = dark ? "dark" : "light"; };
  apply(media.matches);
  media.addEventListener("change", (e) => apply(e.matches));

  const inHost = await insideHost();
  if (inHost) void followHostTheme(apply);
  const store = await openStore(inHost);

  const ctx: Ctx = {
    inHost, store, session: null, appUrl: APP_URL,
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
          window.dispatchEvent(new Event("usual:account"));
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

  async function live(): Promise<Where> {
    const backend = inHost ? await ctx.paseo() : await ctx.reader();
    ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
    return { backend, clock: localClock(), viewOnly: !inHost };
  }

  async function route() {
    const hash = decodeURIComponent(location.hash);
    // Inside the demo, moving between moments keeps the same week and redraws in place, so the
    // punch and the count can move in front of the person.
    if (hash.startsWith("#demo") && demo && current?.kind?.startsWith("demo")) {
      const { stageOf } = await import("./screens/demo-run.ts");
      const target = stageOf(hash);
      const same = await demo.goTo(target);
      if (same && current.kind === `demo:${demo.view}` && current.refresh) { await current.refresh(); return; }
    }
    current?.destroy();
    current = null;
    if (!hash.startsWith("#demo")) demo = null;
    const bid = parseIdHash(hash, "b");
    const bake = parseIdHash(hash, "bake");
    document.body.dataset.route = hash.startsWith("#demo") ? "demo" : bid !== null ? "bakery" : bake !== null ? "bake" : hash.slice(1) || "home";
    window.scrollTo({ top: 0 });
    main.setAttribute("aria-busy", "true");
    try {
      if (hash.startsWith("#demo")) {
        const m = await import("./screens/demo-run.ts");
        demo ??= new m.DemoRun();
        await demo.goTo(m.stageOf(hash));
        ctx.setMode("Sample", "demo");
        const s = await demo.screen(main, ctx);
        current = s;
        await s.start();
      } else if (bid !== null || bake !== null) {
        const id = bid ?? bake;
        if (id === "bad") { brokenLink(main); return; }
        const where = await live();
        if (bake !== null) {
          const { BakeScreen } = await import("./screens/bake.ts");
          current = new BakeScreen(main, ctx, where, id!);
        } else {
          const { BakeryScreen } = await import("./screens/bakery.ts");
          current = new BakeryScreen(main, ctx, where, id!);
        }
        await current.start();
      } else if (hash === "#new") {
        ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
        const { NewScreen } = await import("./screens/new.ts");
        current = new NewScreen(main, ctx, live);
        await current.start();
      } else if (hash === "#mine") {
        const where = await live();
        const { MineScreen } = await import("./screens/mine.ts");
        current = new MineScreen(main, ctx, where);
        await current.start();
      } else {
        ctx.setMode(inHost ? "Paseo" : "", "live");
        const { HomeScreen } = await import("./screens/home.ts");
        current = new HomeScreen(main, ctx);
        await current.start();
      }
    } catch (e) {
      console.warn(e);
      replace(main, h("section.page.error-page",
        h("h1", "This page didn't load."),
        h("p", "Paseo or the Polkadot app didn't answer in time. Reload to try again."),
        h("div.row", h("a.btn.primary", { href: location.hash || "#", onclick: () => { void route(); } }, "Try again"), h("a.text-link", { href: "#demo" }, "Watch the sample week")),
      ));
    } finally {
      main.classList.remove("page-in");
      void main.offsetWidth;
      main.classList.add("page-in");
      window.setTimeout(() => main.classList.remove("page-in"), 700);
      main.removeAttribute("aria-busy");
      main.focus({ preventScroll: true });
    }
  }

  window.addEventListener("hashchange", () => void route());
  await route();
  document.documentElement.classList.add("ready");
}

/** Leaves the account's contract address in the app's storage, so the chat bot can follow this
 *  person's usuals and bakeries even when the app gives the bot no account of its own. */
function rememberAccount(ctx: Ctx, s: { signing(): { h160: string } | null }) {
  const h160 = s.signing()?.h160;
  if (h160) void ctx.store.set("account", { h160, at: Date.now() }).catch(() => undefined);
}

function brokenLink(main: HTMLElement) {
  replace(main,
    h("section.page.error-page.with-photo",
      photo("loaf-angle", { decorative: true, sizes: "(min-width: 960px) 40vw, 100vw", className: "error-photo" }),
      h("div.error-words",
        h("h1", "This bakery link is missing part of its number."),
        h("p", "The number after #b= is cut short or has extra characters, so the page can't tell which bakery you mean. It often happens when a link is copied across two lines."),
        h("p", "Ask your baker to send the link again."),
        h("div.row", h("a.btn.primary", { href: "#demo" }, "Watch the sample week"), h("a.text-link", { href: "#" }, "Go to the start")),
      ),
    ),
  );
}

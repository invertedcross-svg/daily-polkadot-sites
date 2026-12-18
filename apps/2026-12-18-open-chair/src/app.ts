// The app shell: works out where it's running (inside the Polkadot app, a plain browser, or the
// demo), opens what that place allows, and routes by the URL hash.
//   #, #how            home (and its "how it works" part)
//   #c=<id>            one chair on Paseo: its free times, your bookings, and the barber's day
//   #open              open your own chair (inside the Polkadot app)
//   #demo[=<stage>]    Andre's chair in Oakland, at one moment of the story in PRODUCT.md
// Shape follows Open Books and Sign Off in this repo.

import { h, replace, toast } from "./ui/dom.ts";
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
  /** Paseo with the Polkadot app's signer: call only on a chair's page or the open form, never on the home page. */
  paseo(): Promise<PaseoChain>;
  go(hash: string): void;
  setMode(text: string, kind?: "live" | "demo" | "view"): void;
}

let readerP: Promise<PaseoChain> | null = null;
let sessionP: Promise<Session | null> | null = null;
let current: { destroy(): void } | null = null;
let demo: Demo | null = null;
let demoHash: string | null = null;

/** "#c=12" -> 12; "bad" for a chair link that's been cut or mangled; null for other hashes. */
export function parseChairHash(hash: string): number | "bad" | null {
  const m = /^#c=(.*)$/.exec(hash);
  if (!m) return null;
  return /^\d{1,9}$/.test(m[1]) ? Number(m[1]) : "bad";
}

export async function boot(root: HTMLElement) {
  const main = root.querySelector<HTMLElement>("#main")!;
  const mode = root.querySelector<HTMLElement>("#mode")!;

  // Theme: the Polkadot app's when inside it, otherwise the device's.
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
          window.dispatchEvent(new Event("open-chair:account"));
        });
        return s;
      });
      const s = await sessionP;
      if (s) {
        chain.setSigning(s.signing());
        chain.askToSend = askToSend;
        chain.topUpFees = topUpFees;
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
    const chairId = parseChairHash(hash);
    // The header's "Book the test chair" is a way in; on a chair it would point away from the page you're on.
    document.body.dataset.route = hash.startsWith("#demo") ? "demo" : chairId !== null ? "chair" : hash === "#open" ? "open" : "home";
    if (hash !== "#how") window.scrollTo({ top: 0 });
    main.setAttribute("aria-busy", "true");
    try {
      if (hash.startsWith("#demo")) {
        const stage = (hash.split("=")[1] ?? "start") as Stage;
        replace(main, h("section.page.loading-page", h("p", "Setting up Andre's chair…")));
        const m = await import("./demo.ts");
        demo = await m.Demo.start(m.STAGES.includes(stage) ? stage : "start");
        demoHash = hash;
        ctx.setMode("Sample: nothing goes on chain", "demo");
        const { ChairScreen } = await import("./screens/chair.ts");
        const s = new ChairScreen(main, ctx, { demo, id: 0 });
        current = s;
        await s.start();
      } else if (chairId !== null) {
        if (chairId === "bad") { brokenLink(main); return; }
        ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
        const { ChairScreen } = await import("./screens/chair.ts");
        const s = new ChairScreen(main, ctx, { id: chairId });
        current = s;
        await s.start();
      } else if (hash === "#open") {
        ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
        const { OpenScreen } = await import("./screens/open.ts");
        const s = new OpenScreen(main, ctx);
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
      replace(main, h("section.page.error-page", h("h1", "Something went wrong"), h("p", "This page didn't load. Reload to try again."), h("a.btn.primary", { href: "#" }, "Go to the start")));
    } finally {
      main.removeAttribute("aria-busy");
      main.focus({ preventScroll: true });
    }
  }

  window.addEventListener("hashchange", () => void route());
  await route();
  document.documentElement.classList.add("ready");
}

/** Leaves the account's contract address in the app's storage, so the chat bot can follow this
 *  person's bookings and chair even when the app gives the bot no account of its own. Read-only. */
function rememberAccount(ctx: Ctx, s: { signing(): { h160: string } | null }) {
  const h160 = s.signing()?.h160;
  if (h160) void ctx.store.set("account", { h160, at: Date.now() }).catch(() => undefined);
}

/** Adds a chair to the list the chat bot follows (newest last, at most 12). */
export async function rememberChair(ctx: Ctx, id: number) {
  try {
    const l = await ctx.store.get<unknown[]>("chairs");
    const list = (Array.isArray(l) ? l : []).filter((x): x is number => typeof x === "number" && x !== id);
    await ctx.store.set("chairs", [...list, id].slice(-12));
  } catch { /* the chat just won't follow this chair */ }
}

function brokenLink(main: HTMLElement) {
  replace(main,
    h("section.page.error-page",
      h("p.eyebrow", "Chair link"),
      h("h1", "This chair link is incomplete"),
      h("p", "The chair's number is missing or has extra characters, so it can't be opened. This often happens when a link is copied across two lines."),
      h("p", "Ask your barber to send the link again, or try the test chair."),
      h("div.row", h("a.btn.primary", { href: "#c=0" }, "Open the test chair"), h("a.btn.quiet", { href: "#demo" }, "See Andre's chair")),
    ),
  );
}

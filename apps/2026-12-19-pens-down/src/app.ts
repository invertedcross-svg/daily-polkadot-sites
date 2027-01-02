// The app shell: works out where it's running (inside the Polkadot app, a plain browser, or the
// sample night), opens what that place allows, and routes by the URL hash.
//   #                  home
//   #host              make a quiz night (inside the Polkadot app)
//   #quiz=<id>         one quiz night on Paseo: the host's console, a team's sheet, or the join form
//   #mine              the quizzes you host or play in
//   #demo[=<stage>]    the sample night at The Wheatsheaf, at one moment of PRODUCT.md's scenario
// The host passes the hash on first load only, so every state is reachable from inside the page.

import { h, replace, toast } from "./ui/dom.ts";
import { photo } from "./ui/photo.ts";
import { APP_URL, insideHost, openStore, connect, askToSend, topUpFees, followHostTheme, type Store, type Session } from "./chain/host.ts";
import type { PaseoChain } from "./chain/paseo.ts";

export interface Ctx {
  inHost: boolean;
  store: Store;
  session: Session | null;
  appUrl: string;
  /** Paseo for reading only: never asks for anything. */
  reader(): Promise<PaseoChain>;
  /** Paseo with the Polkadot app's signer: only on screens that write, never on the home page. */
  paseo(): Promise<PaseoChain>;
  go(hash: string): void;
  setMode(text: string, kind?: "live" | "demo" | "view"): void;
}

let readerP: Promise<PaseoChain> | null = null;
let sessionP: Promise<Session | null> | null = null;
let current: { destroy(): void } | null = null;

/** "#quiz=12" -> 12; "bad" for a link that's been cut or mangled; null for other hashes. */
export function parseQuizHash(hash: string): number | "bad" | null {
  const m = /^#quiz=(.*)$/.exec(hash);
  if (!m) return null;
  return /^\d{1,9}$/.test(m[1]) && Number(m[1]) > 0 ? Number(m[1]) : "bad";
}

export async function boot(root: HTMLElement) {
  const main = root.querySelector<HTMLElement>("#main")!;
  const mode = root.querySelector<HTMLElement>("#mode")!;

  // Theme: the Polkadot app's when inside it, otherwise the device's. Night is the default.
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const apply = (dark: boolean) => { document.documentElement.dataset.theme = dark ? "dark" : "light"; };
  apply(!media.matches);
  media.addEventListener("change", (e) => apply(!e.matches));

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
          window.dispatchEvent(new Event("pensdown:account"));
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
    current?.destroy();
    current = null;
    const qid = parseQuizHash(hash);
    document.body.dataset.route = hash.startsWith("#demo") ? "demo" : qid !== null ? "quiz" : hash === "#host" ? "host" : hash === "#mine" ? "mine" : "home";
    window.scrollTo({ top: 0 });
    main.setAttribute("aria-busy", "true");
    const live = () => ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
    try {
      if (hash.startsWith("#demo")) {
        const m = await import("./demo.ts");
        const raw = hash.split("=")[1] ?? "sheet";
        const stage = (m.STAGES as readonly string[]).includes(raw) ? (raw as (typeof m.STAGES)[number]) : "sheet";
        const demo = m.Demo.start(stage);
        ctx.setMode("", "demo"); // the stage bar under the title says it is the sample
        const { NightScreen } = await import("./screens/night.ts");
        const s = new NightScreen(main, ctx, { id: demo.quizId, demo });
        current = s;
        await s.start();
      } else if (qid !== null) {
        if (qid === "bad") { brokenLink(main); return; }
        live();
        const { NightScreen } = await import("./screens/night.ts");
        const s = new NightScreen(main, ctx, { id: qid });
        current = s;
        await s.start();
      } else if (hash === "#host") {
        live();
        const { CreateScreen } = await import("./screens/create.ts");
        const s = new CreateScreen(main, ctx);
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
      }
    } catch (e) {
      console.warn(e);
      replace(main, h("section.page.error-page", h("h1", "This page didn't load"), h("p", "Something went wrong while opening it. Reload to try again."), h("a.btn.primary", { href: "#" }, "Go to the start")));
    } finally {
      main.classList.remove("page-in");
      void main.offsetWidth;
      main.classList.add("page-in");
      window.setTimeout(() => main.classList.remove("page-in"), 700);
      main.removeAttribute("aria-busy");
      main.focus({ preventScroll: true });
      // A new page starts at its top, even when the old one was scrolled and the new one loaded late.
      window.scrollTo({ top: 0 });
    }
  }

  const onScroll = () => document.body.classList.toggle("scrolled", window.scrollY > 24);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  window.addEventListener("hashchange", () => void route());
  await route();
  document.documentElement.classList.add("ready");
}

/** Leaves the account's contract address in the app's storage, so the chat bot can follow this
 *  person's quizzes even when the app gives the bot no account of its own. */
function rememberAccount(ctx: Ctx, s: { signing(): { h160: string } | null }) {
  const h160 = s.signing()?.h160;
  if (h160) void ctx.store.set("account", { h160, at: Date.now() }).catch(() => undefined);
}

function brokenLink(main: HTMLElement) {
  replace(main,
    h("section.page.error-page.with-photo.night-scope",
      photo("table-round", { decorative: true, sizes: "100vw", className: "error-photo" }),
      h("div.error-copy",
        h("h1", "This quiz link is missing part of its number."),
        h("p", "The number after quiz= is missing or has extra characters, so the night can't open. Links often break when they're copied across two lines."),
        h("p", "Ask your host for the link again, or look at the sample night."),
        h("div.row-gap", h("a.btn.primary", { href: "#demo" }, "See the sample night"), h("a.text-link", { href: "#" }, "Go to the start")),
      ),
    ),
  );
}

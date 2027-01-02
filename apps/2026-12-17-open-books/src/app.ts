// The app shell: works out where it's running (inside the Polkadot app, a plain browser, or the
// demo), opens what that place allows, and routes by the URL hash.
//   #, #how                 home (and its "how it works" part)
//   #fund                   the fund this site keeps on Paseo
//   #f=<address>[&r=<id>]   any Open Books fund on Paseo, optionally at one request
//   #demo[=<stage>]         the sample education fund, at one of its moments
// Shape follows Sign Off and Fair Shake in this repo.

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
  reader(address: string): Promise<PaseoChain>;
  /** Paseo with the Polkadot app's signer: call only on a fund's page, never on the home page. */
  paseo(address: string): Promise<PaseoChain>;
  go(hash: string): void;
  setMode(text: string, kind?: "live" | "demo" | "view"): void;
}

const readers = new Map<string, Promise<PaseoChain>>();
let sessionP: Promise<Session | null> | null = null;
let current: { destroy(): void } | null = null;
let demo: Demo | null = null;
let demoHash: string | null = null;

export function parseFundHash(hash: string): { address: string; focus: number | null } | "bad" | null {
  const m = /^#f=([^&]*)(?:&r=(\d{1,9}))?$/.exec(hash);
  if (!m) return null;
  if (!/^0x[0-9a-fA-F]{40}$/.test(m[1])) return "bad";
  return { address: m[1].toLowerCase(), focus: m[2] !== undefined ? Number(m[2]) : null };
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
    reader: (address) => {
      let p = readers.get(address);
      if (!p) {
        p = import("./chain/paseo.ts").then((m) => m.PaseoChain.open(address));
        p.catch(() => readers.delete(address));
        readers.set(address, p);
      }
      return p;
    },
    paseo: async (address) => {
      const chain = await ctx.reader(address);
      if (!inHost) return chain;
      sessionP ??= connect().then((s) => {
        ctx.session = s;
        s?.onChange((a) => {
          rememberAccount(ctx, s);
          toast(a ? "Signed in" : "Signed out of the Polkadot app", "info");
          window.dispatchEvent(new Event("open-books:account"));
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
    const hash = location.hash;
    if (hash.startsWith("#demo") && demo && demoHash === hash && current) return;
    current?.destroy();
    current = null;
    if (!hash.startsWith("#demo")) { demo = null; demoHash = null; }
    // The header's "Open the fund" is a way in; on the fund itself it would point at the page you're on.
    document.body.dataset.route = hash.startsWith("#demo") ? "demo" : (hash === "#fund" || hash.startsWith("#f=") || hash.startsWith("#f%3D")) ? "fund" : "home";
    if (hash !== "#how") window.scrollTo({ top: 0 });
    main.setAttribute("aria-busy", "true");
    try {
      if (hash.startsWith("#demo")) {
        const stage = (hash.split("=")[1] ?? "start") as Stage;
        replace(main, h("section.page.loading-page", h("p", "Setting up the sample fund…")));
        const m = await import("./demo.ts");
        demo = await m.Demo.start(m.STAGES.includes(stage) ? stage : "start");
        demoHash = hash;
        ctx.setMode("Sample: nothing goes on chain", "demo");
        const { FundScreen } = await import("./screens/fund.ts");
        const s = new FundScreen(main, ctx, { demo });
        current = s;
        await s.start();
      } else if (hash === "#fund" || hash.startsWith("#f=") || hash.startsWith("#f%3D")) {
        const parsed = hash === "#fund" ? { address: (await import("./chain/paseo.ts")).DEMO_FUND, focus: null } : parseFundHash(decodeURIComponent(hash));
        if (!parsed || parsed === "bad") { brokenLink(main); return; }
        ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
        const { FundScreen } = await import("./screens/fund.ts");
        const s = new FundScreen(main, ctx, { address: parsed.address, focus: parsed.focus });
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

/** Leaves the account's contract address in the app's storage, so the chat bot can find this
 *  person's funds even when the app gives the bot no account of its own. Read-only: it can't sign. */
function rememberAccount(ctx: Ctx, s: { signing(): { h160: string } | null }) {
  const h160 = s.signing()?.h160;
  if (h160) void ctx.store.set("account", { h160, at: Date.now() }).catch(() => undefined);
}

function brokenLink(main: HTMLElement) {
  replace(main,
    h("section.page.error-page",
      h("p.eyebrow", "Fund link"),
      h("h1", "This fund link is incomplete"),
      h("p", "Part of the fund's address is missing, so it can't be opened. This often happens when a link is copied across two lines."),
      h("p", "Ask whoever sent it to copy the whole link again."),
      h("div.row", h("a.btn.primary", { href: "#fund" }, "Open the Paseo fund"), h("a.btn.quiet", { href: "#demo" }, "See the sample fund")),
    ),
  );
}

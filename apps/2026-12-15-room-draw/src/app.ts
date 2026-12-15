// The app shell: works out where it's running (inside the Polkadot app, a plain browser, or the
// demo), opens what that place allows, and routes between the three screens by the URL hash.
//   #            home
//   #new         start a draw
//   #d=<id>&k=<key>   a draw (the invite link)
//   #demo, #demo=bid, #demo=result   the demo draw at different moments

import { h, replace, toast } from "./ui/dom.ts";
import { insideHost, openStore, connect, askToSend, followHostTheme, type Store, type Session } from "./chain/host.ts";
import type { Backend } from "./chain/types.ts";
import type { PaseoChain } from "./chain/paseo.ts";
import { parseInvite } from "./domain/codec.ts";
import type { Demo, DemoStart } from "./demo.ts";

export interface SavedDraw { id: number; k: string; title: string; at: number }

export interface Ctx {
  inHost: boolean;
  store: Store;
  session: Session | null;
  /** The real backend, opened on first use. Rejects with plain words if Paseo can't be reached. */
  /** Paseo with the Polkadot app signer connected: asks the host for permission, so call it only when the person acts. */
  paseo(): Promise<PaseoChain>;
  /** Paseo for reading only: never asks for anything. */
  reader(): Promise<PaseoChain>;
  go(hash: string): void;
  saved(): Promise<SavedDraw[]>;
  save(d: SavedDraw): Promise<void>;
  setMode(text: string, kind?: "live" | "demo" | "view"): void;
}

let paseoP: Promise<PaseoChain> | null = null;
let readerP: Promise<PaseoChain> | null = null;
let current: { destroy(): void } | null = null;
let demo: Demo | null = null;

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
    reader: () => (readerP ??= import("./chain/paseo.ts").then((m) => m.PaseoChain.open()).catch((e) => { readerP = null; throw e; })),
    paseo: () => (paseoP ??= openPaseo(ctx).catch((e) => { paseoP = null; throw e; })),
    go: (hash) => { if (location.hash === hash) void route(); else location.hash = hash; },
    saved: async () => (await store.get<SavedDraw[]>("draws")) ?? [],
    save: async (d) => {
      const list = (await ctx.saved()).filter((x) => x.id !== d.id);
      list.unshift(d);
      await store.set("draws", list.slice(0, 40));
    },
    setMode: (text, kind = "view") => { mode.textContent = text; mode.dataset.kind = kind; mode.hidden = !text; },
  };
  ctx.setMode(inHost ? "Paseo" : "", "live");

  // No sign-in on load: the host's permission prompt waits until a screen needs the signer.

  async function route() {
    current?.destroy();
    current = null;
    const hash = location.hash;
    if (!hash.startsWith("#demo") && demo) { demo.stop(); demo = null; }
    window.scrollTo({ top: 0 });
    main.setAttribute("aria-busy", "true");
    try {
      if (hash.startsWith("#demo")) {
        const start: DemoStart = hash === "#demo=bid" ? "bid" : hash === "#demo=result" ? "result" : "invite";
        demo?.stop();
        replace(main, h("div.loading-page", h("p", "Setting up the demo flat…")));
        const { startDemo, DEMO_ME } = await import("./demo.ts");
        demo = await startDemo(start);
        ctx.setMode("Demo: nothing goes on chain", "demo");
        const { DrawScreen } = await import("./screens/draw.ts");
        const s = new DrawScreen(main, ctx, { backend: demo.chain, id: demo.id, key: demo.key, store: demo.store, me: DEMO_ME, demo: true, canSign: true });
        current = s;
        await s.start();
      } else if (hash === "#new") {
        ctx.setMode(inHost ? "Paseo" : "", "live");
        const { CreateScreen } = await import("./screens/create.ts");
        const s = new CreateScreen(main, ctx);
        current = s;
        await s.start();
      } else if (hash.startsWith("#d=")) {
        ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
        const inv = parseInvite(hash);
        if (!inv) { brokenLink(main, ctx); return; }
        const { DrawScreen } = await import("./screens/draw.ts");
        const s = new DrawScreen(main, ctx, { backend: null, id: inv.id, key: inv.key, store, me: null, demo: false, canSign: inHost });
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

async function openPaseo(ctx: Ctx): Promise<PaseoChain> {
  const chain = await ctx.reader();
  if (ctx.inHost) {
    const s = await connect();
    ctx.session = s;
    if (s) {
      chain.setAccount(s.account);
      chain.askToSend = askToSend;
      s.onChange((a) => {
        chain.setAccount(a);
        toast(a ? "Signed in" : "Signed out of the Polkadot app", "info");
        window.dispatchEvent(new Event("room-draw:account"));
      });
    }
  }
  return chain;
}

function brokenLink(main: HTMLElement, _ctx: Ctx) {
  replace(main,
    h("section.page.error-page",
      h("p.eyebrow", "Invite link"),
      h("h1", "This invite link is incomplete"),
      h("p", "Part of it is missing, so the draw can't be opened or read. This often happens when a link is copied across two lines."),
      h("p", "Ask the person who sent it to copy the whole link again."),
      h("div.row", h("a.btn.primary", { href: "#" }, "Go to the start"), h("a.btn.quiet", { href: "#demo" }, "See how a draw works")),
    ),
  );
}

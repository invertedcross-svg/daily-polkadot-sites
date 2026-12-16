// The app shell: works out where it's running (inside the Polkadot app, a plain browser, or the
// demo), opens what that place allows, and routes by the URL hash.
//   #, #how                 home (and its "how it's fair" part)
//   #new                    start a game
//   #g=<game>[&w=<week>]    a game, at its live week or the week named (the invite link)
//   #demo[=closing|drawn|gameday]   the demo game at different moments
// Shape and some helpers follow Room Draw in this repo.

import { h, replace, toast } from "./ui/dom.ts";
import { insideHost, openStore, connect, askToSend, topUpFees, followHostTheme, type Store, type Session } from "./chain/host.ts";
import type { PaseoChain } from "./chain/paseo.ts";
import type { Demo, DemoStart } from "./demo.ts";

export interface Ctx {
  inHost: boolean;
  store: Store;
  session: Session | null;
  /** Paseo with the Polkadot app signer connected: asks the host for permission, so call it only when the person acts. */
  paseo(): Promise<PaseoChain>;
  /** Paseo for reading only: never asks for anything. */
  reader(): Promise<PaseoChain>;
  go(hash: string): void;
  /** Games this device follows; the chat worker posts in a room for each. */
  follows(): Promise<number[]>;
  follow(id: number): Promise<void>;
  setMode(text: string, kind?: "live" | "demo" | "view"): void;
}

let paseoP: Promise<PaseoChain> | null = null;
let readerP: Promise<PaseoChain> | null = null;
let current: { destroy(): void } | null = null;
let demo: Demo | null = null;

/** "#g=4&w=9" -> { game: 4, week: 9 }; null when the link is broken. */
export function parseGameLink(hash: string): { game: number; week: number | null } | null {
  const m = /^#g=(\d{1,9})(?:&w=(\d{1,9}))?$/.exec(hash);
  if (!m) return null;
  const game = Number(m[1]);
  const week = m[2] ? Number(m[2]) : null;
  if (game < 1 || (week !== null && week < 1)) return null;
  return { game, week };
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
    reader: () => (readerP ??= import("./chain/paseo.ts").then((m) => m.PaseoChain.open()).catch((e) => { readerP = null; throw e; })),
    paseo: () => (paseoP ??= openPaseo(ctx).catch((e) => { paseoP = null; throw e; })),
    go: (hash) => { if (location.hash === hash) void route(); else location.hash = hash; },
    follows: async () => (await store.get<number[]>("follow")) ?? [],
    follow: async (id) => {
      const list = (await ctx.follows()).filter((x) => x !== id);
      list.unshift(id);
      await store.set("follow", list.slice(0, 12));
    },
    setMode: (text, kind = "view") => {
      // "Demo: nothing goes on chain" -> "Demo" plus a tail that narrow screens hide.
      const [head, tail] = text.split(/(?=: )/);
      mode.replaceChildren(head ?? "", ...(tail ? [Object.assign(document.createElement("span"), { className: "mode-more", textContent: tail })] : []));
      mode.dataset.kind = kind; mode.hidden = !text;
    },
  };

  // No sign-in on load: the host's permission prompt waits until a screen needs the signer.

  async function route() {
    current?.destroy();
    current = null;
    const hash = location.hash;
    if (!hash.startsWith("#demo") && demo) { demo.stop(); demo = null; }
    if (hash !== "#how") window.scrollTo({ top: 0 });
    main.setAttribute("aria-busy", "true");
    try {
      if (hash.startsWith("#demo")) {
        const start = (hash.split("=")[1] ?? "open") as DemoStart;
        demo?.stop();
        replace(main, h("div.loading-page", h("p", "Setting up the demo hall…")));
        const { startDemo } = await import("./demo.ts");
        demo = await startDemo(start);
        ctx.setMode("Demo: nothing goes on chain", "demo");
        const { WeekScreen } = await import("./screens/week.ts");
        const s = new WeekScreen(main, ctx, { backend: demo.chain, gameId: demo.gameId, weekId: null, demo });
        current = s;
        await s.start();
      } else if (hash === "#new") {
        ctx.setMode(inHost ? "Paseo" : "", "live");
        const { CreateScreen } = await import("./screens/create.ts");
        const s = new CreateScreen(main, ctx);
        current = s;
        await s.start();
      } else if (hash.startsWith("#g=")) {
        ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
        const link = parseGameLink(hash);
        if (!link) { brokenLink(main); return; }
        const { WeekScreen } = await import("./screens/week.ts");
        const s = new WeekScreen(main, ctx, { backend: null, gameId: link.game, weekId: link.week, demo: null });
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

async function openPaseo(ctx: Ctx): Promise<PaseoChain> {
  const chain = await ctx.reader();
  if (ctx.inHost) {
    const s = await connect();
    ctx.session = s;
    if (s) {
      chain.setSigning(s.signing());
      chain.askToSend = askToSend;
      chain.topUpFees = topUpFees;
      s.onChange((a) => {
        chain.setSigning(s.signing());
        toast(a ? "Signed in" : "Signed out of the Polkadot app", "info");
        window.dispatchEvent(new Event("fair-shake:account"));
      });
    }
  }
  return chain;
}

function brokenLink(main: HTMLElement) {
  replace(main,
    h("section.page.error-page",
      h("p.eyebrow", "Game link"),
      h("h1", "This game link is incomplete"),
      h("p", "Part of it is missing, so the game can't be found. This often happens when a link is copied across two lines."),
      h("p", "Ask whoever sent it to copy the whole link again."),
      h("div.row", h("a.btn.primary", { href: "#" }, "Go to the start"), h("a.btn.quiet", { href: "#demo" }, "See how a week works")),
    ),
  );
}

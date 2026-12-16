// The app shell: works out where it's running (inside the Polkadot app, a plain browser, or the
// demo), opens what that place allows, and routes by the URL hash.
//   #, #how                    home (and its "how it works" part)
//   #new                       write a job
//   #j=<id>&k=<link key>       a job (the link the freelancer sends); #j=<id> without the key
//   #demo[=<stage>]            Ana's week, at one of its moments
// Shape follows Fair Shake and Room Draw in this repo.

import { h, replace, toast } from "./ui/dom.ts";
import { insideHost, openStore, connect, askToSend, topUpFees, followHostTheme, type Store, type Session } from "./chain/host.ts";
import type { PaseoChain } from "./chain/paseo.ts";
import type { Files } from "./chain/types.ts";
import { KeyRing } from "./state/keys.ts";
import { parseHash } from "./domain/link.ts";
import type { Demo, Stage } from "./demo.ts";

export interface Ctx {
  inHost: boolean;
  store: Store;
  keys: KeyRing;
  session: Session | null;
  /** Paseo with the Polkadot app's signer: asks the app for permission, so call it only when the person acts. */
  paseo(): Promise<PaseoChain>;
  /** Paseo for reading only: never asks for anything. */
  reader(): Promise<PaseoChain>;
  /** Bulletin, through the app's Cloud Storage. */
  bulletin(): Promise<Files>;
  go(hash: string): void;
  setMode(text: string, kind?: "live" | "demo" | "view"): void;
}

let paseoP: Promise<PaseoChain> | null = null;
let readerP: Promise<PaseoChain> | null = null;
let filesP: Promise<Files> | null = null;
let current: { destroy(): void } | null = null;
let demo: Demo | null = null;
let demoStage: string | null = null;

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
    keys: new KeyRing(store),
    session: null,
    reader: () => (readerP ??= import("./chain/paseo.ts").then((m) => m.PaseoChain.open()).catch((e) => { readerP = null; throw e; })),
    paseo: () => (paseoP ??= openPaseo(ctx).catch((e) => { paseoP = null; throw e; })),
    bulletin: () => (filesP ??= import("./chain/bulletin.ts").then((m) => new m.BulletinFiles(() => ctx.session?.account?.getSigner() ?? null))),
    go: (hash) => { if (location.hash === hash) void route(); else location.hash = hash; },
    setMode: (text, kind = "view") => {
      const [head, tail] = text.split(/(?=: )/);
      mode.replaceChildren(head ?? "", ...(tail ? [Object.assign(document.createElement("span"), { className: "mode-more", textContent: tail })] : []));
      mode.dataset.kind = kind; mode.hidden = !text;
    },
  };

  async function route() {
    const hash = location.hash;
    // The demo keeps its state while you move around inside it; a new stage starts it over.
    if (hash.startsWith("#demo")) {
      if (demo && demoStage === hash && current) return;
    }
    current?.destroy();
    current = null;
    if (!hash.startsWith("#demo") && demo) { demo = null; demoStage = null; }
    if (hash !== "#how") window.scrollTo({ top: 0 });
    main.setAttribute("aria-busy", "true");
    try {
      if (hash.startsWith("#demo")) {
        const stage = (hash.split("=")[1] ?? "start") as Stage;
        replace(main, h("div.loading-page", h("p", "Setting up Ana's week…")));
        const { Demo, STAGES } = await import("./demo.ts");
        demo = await Demo.start(STAGES.includes(stage) ? stage : "start");
        demoStage = hash;
        ctx.setMode("Demo: nothing goes on chain", "demo");
        const { JobScreen } = await import("./screens/job.ts");
        const s = new JobScreen(main, ctx, { demo });
        current = s;
        await s.start();
      } else if (hash === "#new") {
        ctx.setMode(inHost ? "Paseo" : "", "live");
        const { CreateScreen } = await import("./screens/create.ts");
        const s = new CreateScreen(main, ctx);
        current = s;
        await s.start();
      } else if (hash.startsWith("#j=") || hash.startsWith("#j%3D")) {
        const link = parseHash(decodeURIComponent(hash));
        if (!link || link === "bad") { brokenLink(main); return; }
        ctx.setMode(inHost ? "Paseo" : "Viewing only", inHost ? "live" : "view");
        if (link.key) await ctx.keys.saveLink(link.id, link.key);
        const { JobScreen } = await import("./screens/job.ts");
        const s = new JobScreen(main, ctx, { id: link.id, link: link.key });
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
      rememberAccount(ctx, s);
      chain.askToSend = askToSend;
      chain.topUpFees = topUpFees;
      s.onChange((a) => {
        chain.setSigning(s.signing());
        rememberAccount(ctx, s);
        toast(a ? "Signed in" : "Signed out of the Polkadot app", "info");
        window.dispatchEvent(new Event("sign-off:account"));
      });
    }
  }
  return chain;
}

/** Leaves the account's contract address in the app's storage, so the chat bot can find this
 *  person's jobs even when the app gives the bot no account of its own. Read-only: it can't sign. */
function rememberAccount(ctx: Ctx, s: { signing(): { h160: string } | null }) {
  const h160 = s.signing()?.h160;
  if (h160) void ctx.store.set("account", { h160, at: Date.now() }).catch(() => undefined);
}

function brokenLink(main: HTMLElement) {
  replace(main,
    h("section.page.error-page",
      h("p.eyebrow", "Job link"),
      h("h1", "This job link is incomplete"),
      h("p", "Part of it is missing, so the job can't be opened. This often happens when a link is copied across two lines."),
      h("p", "Ask whoever sent it to copy the whole link again."),
      h("div.row", h("a.btn.primary", { href: "#" }, "Go to the start"), h("a.btn.quiet", { href: "#demo" }, "See a sample job")),
    ),
  );
}

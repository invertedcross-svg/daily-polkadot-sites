// The interface. Decides whose log to open and which screen shows it.

import "@fontsource/londrina-solid/latin-400.css";
import "@fontsource/londrina-solid/latin-900.css";
import "@fontsource-variable/overpass/wght.css";
import "./ui/tokens.css";
import "./ui/first.css";
import "./ui/screens.css";
import { readAskHash, readYesHash } from "./chain/backup.ts";
import { cancelNotification, notify, openRoom, secretFor } from "./chain/host.ts";
import type { PaseoContract } from "./chain/paseo.ts";
import { openSample } from "./demo/open.ts";
import { STAGES, stageFor, type Stage } from "./demo/sample.ts";
import { APP_URL, linkIn } from "./site.ts";
import type { App } from "./state/app.ts";
import { Backup, type Incoming } from "./state/backup.ts";
import { Book, type Opened } from "./state/book.ts";
import { showAsk } from "./ui/ask.ts";
import { showFirst } from "./ui/first.ts";
import type { Go, Place } from "./ui/go.ts";
import { showLate } from "./ui/late.ts";
import { showMore } from "./ui/more.ts";
import { showPayday } from "./ui/payday.ts";
import { showRecord } from "./ui/record.ts";
import { BELL } from "./words.ts";

/** After the first paint, with the page's own faces in it. */
async function painted(): Promise<void> {
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

/** Her own log, on Paseo. */
async function ownBook(app: App): Promise<Book> {
  const kv = await app.kv;
  let contract: PaseoContract | null = null;
  const now = () => contract?.now() ?? Math.floor(Date.now() / 1000);
  return new Book({
    sample: false, zone: undefined, kv, tx: app.tx, files: app.files, now,
    backup: new Backup(kv, app.live, now),
    bell: { ring: (text, at) => notify(text, APP_URL, at), cancel: cancelNotification },
    bellText: BELL,
    reader: async () => (contract = await app.reader()),
    signIn: () => app.signer(),
    secret: () => secretFor(kv, "log"), seed: () => secretFor(kv, "yes"), account: app.account,
    username: app.username,
    openRoom: async () => { const id = await kv.get<string>("home-room"); return id !== null && openRoom(id); },
  });
}

export function start(app: App): void {
  const root = document.getElementById("app")!;
  let leave: () => void = () => undefined;
  let here = "home"; // the screen that shows
  let base = "home"; // the screen under the browser's back button once every step is undone
  let routed = ""; // the hash the page was opened by
  let redraw: (at: string) => void = () => undefined; // draws a place with the book that is open
  let close: () => void = () => undefined; // stops what the last book listens to
  let turn = 0; // a slower screen never lands on top of a newer one

  const show = async (screen: string, draw: () => (() => void) | Promise<() => void>) => {
    const mine = ++turn;
    leave();
    leave = () => undefined;
    root.dataset.screen = screen;
    root.onchange = null;
    window.scrollTo(0, 0);
    const stop = await draw();
    if (mine === turn) leave = stop; else stop();
  };

  // The browser's back button undoes one step, as Back does. Each step keeps the address.
  const depth = () => (history.state as { depth?: number } | null)?.depth ?? 0;
  const step = (to: string) => { if (to !== here) history.pushState({ at: to, depth: depth() + 1 }, ""); here = to; };
  window.addEventListener("popstate", (e) => {
    if (location.hash !== routed) return; // a new address: hashchange opens it
    const to = (e.state as { at?: string } | null)?.at ?? base;
    if (to === here) return;
    here = to;
    redraw(to);
  });

  function screens(book: Book) {
    let opened: () => Promise<Opened> = () => book.open("");
    let from: Place = "home"; // where she opened the record from
    let asking: Incoming | null = null; // a question that came while she was busy
    const record = (find: () => Promise<Opened>, back: Place | null) => {
      opened = find;
      if (back) from = back;
      return show("record", () => showRecord(root, book, go, find, back && (() => { here = from; draw(from); if (depth()) history.back(); })));
    };
    const recordFrom = (back: Place, find: () => Promise<Opened>) => { step("record"); void record(find, back); };
    const ask = (i: Incoming, then: Go = go) => { here = base = "ask"; return show("ask", () => showAsk(root, book, then, i)); };
    /** A question from a coworker waits until she is on the first screen with nothing open. */
    const arrive = (i: Incoming) => { if (here === "home" && !root.querySelector("dialog[open]")) void ask(i); else asking = i; };
    const go: Go = (to, note) => {
      if (to === "restart") return void sample(STAGES[0]);
      if (to !== "home") { step(to); return draw(to); }
      const up = depth();
      here = base = "home";
      draw("home", note);
      if (up) history.go(-up);
    };
    const draw: Go = (to, note) => {
      if (to === "home" && asking) { const i = asking; asking = null; return void ask(i); }
      if (to === "home" || to === "late") book.settle();
      if (to === "late") return void show(to, () => showLate(root, book, go));
      if (to === "payday") return void show(to, () => showPayday(root, book, go, (hash) => recordFrom("payday", () => book.open(hash))));
      if (to === "more") return void show(to, () => showMore(root, book, go, (text) => recordFrom("more", () => book.openFile(text))));
      void show("home", () => showFirst(root, book, go, note ?? null));
    };
    redraw = (at) => { if (at === "record") void record(opened, from); else draw(at as Place); };
    return { go, record, ask, arrive };
  }

  async function sample(stage: Stage) {
    const { book, at, hash } = await openSample(stage);
    close();
    close = () => book.close();
    const { go, record, ask } = screens(book);
    here = base = at;
    if (at === "record") return record(() => book.open(hash), null);
    // This is Devon's phone. His own log is the empty one, not hers.
    if (at === "ask") return ask((await book.d.backup.incoming())!, (to, note) => (to === "home" ? void sample("empty") : go(to, note)));
    go(at);
  }

  async function own(hash: string) {
    const book = await ownBook(app);
    close();
    const seen = () => { if (document.visibilityState === "visible") void book.refresh(); };
    document.addEventListener("visibilitychange", seen);
    // A lunch tapped with no signal goes out as soon as there is one. Not every phone says when that is.
    window.addEventListener("online", seen);
    const poll = setInterval(() => { if (book.page.get().held) seen(); }, 30_000);
    let deaf: () => void = () => undefined;
    close = () => { document.removeEventListener("visibilitychange", seen); window.removeEventListener("online", seen); clearInterval(poll); deaf(); book.close(); };
    const { go, record, ask, arrive } = screens(book);
    here = base = "home";
    const kind = linkIn(hash);
    if (kind === "record") { here = base = "record"; return record(() => book.open(hash), null); }
    const asked = kind === "ask" ? readAskHash(hash) : null;
    if (asked) { void book.load(); return ask({ ...asked, answered: false }); }
    if (hash === "#payday" || hash === "#late") { await book.load(); here = base = hash.slice(1); return go(here as Place); }
    const cut = kind === "ask" || (kind === "yes" && !readYesHash(hash));
    go("home", cut ? "That link is cut off. Ask again." : undefined);
    const loaded = book.load();
    // Someone this phone backed up before may be asking right now.
    void book.d.backup.listen(arrive).then((stop) => { deaf = stop; });
    if (kind === "yes" && !cut) {
      await loaded;
      const fits = await book.takeYes(hash);
      const mine = (await book.d.kv.get("asked")) !== null;
      if (here === "home") go("home", fits ? undefined : mine ? "That yes is for another lunch." : "Open this link where you asked for it.");
    }
  }

  const route = async () => {
    const { place } = app.state.get();
    if (place === "looking") return;
    root.dataset.place = place;
    routed = location.hash;
    if (history.state) history.replaceState(null, ""); // a refresh starts at the first screen
    const stage = stageFor(location.hash, place);
    // A plain browser has no network to read, so an unknown hash opens the sample. A link still says why it can't.
    if (stage) await sample(stage);
    else if (place === "browser" && !linkIn(location.hash)) await sample(STAGES[0]);
    else await own(location.hash);
    await painted();
    document.documentElement.removeAttribute("data-wait");
  };
  let opened = false;
  const first = () => { if (!opened && app.state.get().place !== "looking") { opened = true; void route(); } };
  app.state.subscribe(first);
  first();
  window.addEventListener("hashchange", () => void route());
}

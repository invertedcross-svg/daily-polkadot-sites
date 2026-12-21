// The interface. Decides whose log to open and which screen shows it.

import "@fontsource/londrina-solid/latin-900.css";
import "@fontsource-variable/overpass/wght.css";
import "./ui/tokens.css";
import "./ui/first.css";
import "./ui/screens.css";
import { readAskHash } from "./chain/backup.ts";
import { cancelNotification, notify, openRoom, secretFor } from "./chain/host.ts";
import type { PaseoContract } from "./chain/paseo.ts";
import { openSample } from "./demo/open.ts";
import { STAGES, stageFor, stageFromHash, type Stage } from "./demo/sample.ts";
import { APP_URL, linkIn } from "./site.ts";
import type { App } from "./state/app.ts";
import { Backup, type Incoming } from "./state/backup.ts";
import { Book } from "./state/book.ts";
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
    secret: () => secretFor(kv, "log"), seed: () => secretFor(kv, "yes"),
    username: app.username,
    openRoom: async () => { const id = await kv.get<string>("home-room"); return id !== null && openRoom(id); },
  });
}

export function start(app: App): void {
  const root = document.getElementById("app")!;
  let leave: () => void = () => undefined;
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

  function screens(book: Book) {
    const record = (hash: string) => show("record", () => showRecord(root, book, go, () => book.open(hash)));
    const copy = (text: string) => void show("record", () => showRecord(root, book, go, () => book.openFile(text)));
    const ask = (i: Incoming) => show("ask", () => showAsk(root, book, go, i));
    const go: Go = (to, note) => {
      if (to === "restart") return void sample(STAGES[0]);
      if (to === "late") return void show(to, () => showLate(root, book, go));
      if (to === "payday") return void show(to, () => showPayday(root, book, go, (hash) => void record(hash)));
      if (to === "more") return void show(to, () => showMore(root, book, go, copy));
      void show("home", () => showFirst(root, book, go, note ?? null));
    };
    return { go, record, ask };
  }

  async function sample(stage: Stage) {
    const { book, at, hash } = await openSample(stage);
    const { go, record, ask } = screens(book);
    if (at === "record") return record(hash);
    if (at === "ask") return ask((await book.d.backup.incoming())!);
    go(at);
  }

  async function own(hash: string) {
    const book = await ownBook(app);
    const { go, record, ask } = screens(book);
    const kind = linkIn(hash);
    if (kind === "record") return record(hash);
    const asked = kind === "ask" ? readAskHash(hash) : null;
    if (asked) return ask({ ...asked, answered: false });
    if (hash === "#payday" || hash === "#late") { await book.load(); return go(hash.slice(1) as Place); }
    go("home", kind === "ask" ? "Part of that link is missing. Ask for it again." : undefined);
    const loaded = book.load();
    // Someone this phone backed up before may be asking right now.
    void book.d.backup.listen((i) => void ask(i));
    if (kind === "yes") {
      await loaded;
      go("home", (await book.takeYes(hash)) ? undefined : "That yes doesn’t fit the lunch you asked about.");
    }
  }

  const route = async () => {
    const { place } = app.state.get();
    if (place === "looking") return;
    root.dataset.place = place;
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
  window.addEventListener("hashchange", () => { if (stageFromHash(location.hash) || linkIn(location.hash)) void route(); });
}

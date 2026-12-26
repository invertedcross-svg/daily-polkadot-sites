// The way between the screens. Each one is a step in the browser's history, so back goes back one.

import { readTimesIn } from "./domain/words.ts";
import { stageFor, PEOPLE, song, type Stage } from "./demo/sample.ts";
import { idFromHash, playerFromHash } from "./site.ts";
import type { App } from "./state/app.ts";
import { h, paint } from "./ui/h.ts";
import { Home } from "./ui/home.ts";
import { Night, type Choice, type Ways } from "./ui/night.ts";
import { howPage, signPage } from "./ui/pages.ts";
import { setupScreen } from "./ui/setup.ts";
import { Sheet } from "./ui/sheet.ts";
import { songsScreen } from "./ui/songs.ts";
import { World } from "./ui/world.ts";
import "./ui/style.css";

type Place = { at: "home" | "how" | "setup" | "torn" } | { at: "night" | "songs" | "sign"; id: number };
interface Screen { el: HTMLElement; update?(): void; tick?(): void }

export function start(app: App): void {
  const root = document.getElementById("app")!;
  if (app.state.get().place !== "looking") { void run(app, root); return; }
  const off = app.state.subscribe(() => { if (app.state.get().place !== "looking") { off(); void run(app, root); } });
}

async function run(app: App, root: HTMLElement): Promise<void> {
  const place = app.state.get().place === "app" ? "app" : "browser";
  document.documentElement.dataset.place = place;
  history.scrollRestoration = "manual"; // a new screen starts at its top, also after a step back
  await open(app, root, stageFor(location.hash, place));
}

const samePlace = (a: Place, b: Place) => a.at === b.at && ("id" in a ? a.id : 0) === ("id" in b ? b.id : 0);

/** One run of the page: on the sample when `stage` names one, on the person's own data when it is null. */
async function open(app: App, root: HTMLElement, stage: Stage | null): Promise<void> {
  readTimesIn(stage ? "America/New_York" : undefined);
  const w = new World(app, stage);
  const sheet = new Sheet(w.tx, () => w.signIn());
  document.body.append(sheet.el);
  const choice: Choice = { song: stage && w.me() === PEOPLE.grace ? song("At Last") : null, dollars: stage ? 3 : 1, name: { value: "" } };
  let where: Place | null = null;
  let screen: Screen = { el: h("main", null) };

  const painted = () => {
    if (!document.documentElement.hasAttribute("data-wait")) return;
    void (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => document.documentElement.removeAttribute("data-wait"), 60))));
  };

  // history.back() lands a moment later. Whatever comes next waits for it, or its popstate would undo the move.
  let landing: Promise<void> | null = null, landed = (): void => undefined;
  const stepBack = () => {
    landing = new Promise((done) => { landed = () => { landing = null; done(); }; });
    setTimeout(landed, 1000);
    history.back();
  };
  const go = (to: Place, replace = false): void => {
    if (landing) { void landing.then(() => go(to, replace)); return; }
    if (where && samePlace(to, where)) { void w.read(); return; }
    if (replace) history.replaceState(to, ""); else history.pushState(to, "");
    show(to);
  };
  const nightId = () => w.state.get().night?.id ?? 1;
  const ways: Ways = {
    ask: (a) => {
      if (landing) { void landing.then(() => ways.ask(a)); return; }
      history.pushState({ ...where, sheet: true }, "");
      sheet.open(a);
    },
    songs: () => go({ at: "songs", id: nightId() }),
    sign: () => go({ at: "sign", id: nightId() }),
    how: () => go({ at: "how" }),
    home: () => go({ at: "home" }),
    setup: () => go({ at: "setup" }),
  };
  sheet.onClose = () => {
    sheet.shut();
    if (choice.name.value) void w.keepName(choice.name.value);
    void w.read();
    if ((history.state as { sheet?: boolean } | null)?.sheet) stepBack();
  };
  addEventListener("popstate", (e) => {
    const { sheet: was, ...to } = (e.state ?? { at: "home" }) as Place & { sheet?: boolean };
    if (sheet.ask) { sheet.shut(); void w.read(); }
    if (was) { history.back(); return; } // a sheet is not opened again from the history
    if (!where || !samePlace(to as Place, where)) show(to as Place);
    landed();
  });

  /** Puts a screen up. It fades in, and the line on it starts where the last one's was. */
  const set = (next: Screen) => { screen = next; root.replaceChildren(next.el); scrollTo(0, 0); next.update?.(); painted(); };

  function show(to: Place): void {
    where = to;
    const back = () => history.back();
    switch (to.at) {
      case "home": {
        const s = new Home(w, { night: (id) => go({ at: "night", id }), setup: ways.setup, how: ways.how, sample: () => { location.hash = "#demo"; location.reload(); } });
        void w.visit(null).then(() => { if (where === to) set(s); });
        break;
      }
      case "night": {
        const s = new Night(w, ways, choice);
        const has = () => w.state.get().night?.id === to.id;
        if (has()) { set(s); void w.read(); break; }
        const wait = setTimeout(() => { if (where === to) set(quiet("Finding the line…")); }, 400);
        void w.visit(to.id).then(() => {
          clearTimeout(wait);
          if (where !== to) return;
          const { trouble } = w.state.get();
          if (has()) set(s);
          else if (trouble?.code === "reverted") show({ at: "torn" });
          else { const off = w.state.subscribe(() => { if (where !== to) off(); else if (has()) { off(); set(s); } }); set(quiet("No answer yet. Still trying.")); }
        });
        break;
      }
      case "songs": case "sign": {
        const put = () => {
          const { night } = w.state.get();
          if (!night) { show({ at: "torn" }); return; }
          set(to.at === "sign" ? { el: signPage(night, back) } : songsScreen(w, (n) => { choice.song = n; choice.dollars = Math.max(1, choice.dollars); back(); }, back, choice.name));
        };
        if (w.state.get().night?.id === to.id) put(); else void w.visit(to.id).then(() => { if (where === to) put(); });
        break;
      }
      case "how": set({ el: howPage(back) }); break;
      case "setup": {
        const s = setupScreen(w, ways.ask, () => { void w.ownNight().then((id) => { if (id !== null) go({ at: "night", id }, true); }); }, back);
        void s.ready.then(() => { if (where === to) set(s); });
        break;
      }
      case "torn": set({ el: torn(ways.home) }); break;
    }
  }

  w.state.subscribe(() => screen.update?.());
  w.onTick(() => screen.tick?.());
  void w.name().then((n) => { choice.name.value ||= n; }, () => undefined);

  go(await firstPlace(w, stage), true);
}

const HOME: readonly (Stage | null)[] = ["home", "empty"];
async function firstPlace(w: World, stage: Stage | null): Promise<Place> {
  if (stage) return HOME.includes(stage) ? { at: "home" } : stage === "again" ? { at: "setup" } : { at: "night", id: 1 };
  const id = idFromHash(location.hash, "night"), player = playerFromHash(location.hash);
  if (id === "bad" || player === "bad") return { at: "torn" };
  if (id !== null) return { at: "night", id };
  try {
    const own = player === null ? await w.ownNight() : await w.newestOf(player);
    if (own !== null) return { at: "night", id: own };
    return { at: player === null ? "home" : "torn" };
  } catch { return { at: "home" }; }
}

const quiet = (text: string): Screen => ({ el: h("main", { class: "page quiet" }, paint("h1", "Any requests?"), h("p", { role: "status" }, text)) });
const torn = (home: () => void): HTMLElement => h("main", { class: "page torn" }, paint("h1", "Broken link"), h("p", null, "Scan the sign on the piano again, or see who’s playing."),
  h("button", { class: "go", type: "button", "data-key": "act", onclick: home }, "Who’s on now"), paint("p", "?", { class: "big", "aria-hidden": "true" }));

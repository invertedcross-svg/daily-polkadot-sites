// The way between the screens. Each is a step in the browser's history, so back goes back one.

import { stageFor, teacherIn, type Stage } from "./demo/sample.ts";
import { idFromHash } from "./site.ts";
import type { App } from "./state/app.ts";
import { Desk } from "./ui/desk.ts";
import { PackPage } from "./ui/pack.ts";
import { birdsPage, homePage, waitPage } from "./ui/pages.ts";
import { Slip } from "./ui/slip.ts";
import { Student, type Ways } from "./ui/student.ts";
import { DatesPage, SetupPage, TeacherSide } from "./ui/teacher.ts";
import "./ui/style.css";

type Place = { at: "home" } | { at: "lost" } | { at: "birds" } | { at: "setup" } | { at: "class" | "pack" | "dates" | "prices"; id: number };
interface Screen { el: HTMLElement; update?(): void; ready?(): Promise<unknown> }

export function start(app: App): void {
  const go = () => {
    const { place } = app.state.get();
    if (place === "looking") return false;
    document.documentElement.dataset.place = place;
    history.scrollRestoration = "manual";
    void open(app, stageFor(location.hash, place));
    return true;
  };
  if (go()) return;
  const off = app.state.subscribe(() => { if (go()) off(); });
}

async function open(app: App, stage: Stage | null): Promise<void> {
  const root = document.getElementById("app")!, desk = new Desk(app, stage), slip = new Slip(desk.tx, () => desk.signIn());
  document.body.append(slip.el);
  const name = { value: "" };
  void desk.name().then((n) => { name.value ||= n; }, () => undefined);
  let where: Place | null = null, screen: Screen | null = null;

  const set = (next: Screen) => {
    screen = next;
    root.replaceChildren(next.el);
    scrollTo(0, 0);
    next.update?.();
    if (!document.documentElement.hasAttribute("data-wait")) return;
    void Promise.all([next.ready?.(), document.fonts?.ready]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.removeAttribute("data-wait"))));
  };

  // history.back() lands a moment later, so whatever comes next waits for it.
  let landing: Promise<void> | null = null, landed = (): void => undefined;
  const back = () => { landing = new Promise((r) => { landed = () => { landing = null; r(); }; }); setTimeout(() => landed(), 900); history.back(); };
  const same = (a: Place, b: Place) => a.at === b.at && ("id" in a ? a.id : 0) === ("id" in b ? b.id : 0);
  const go = (to: Place, replace = false): void => {
    if (landing) { void landing.then(() => go(to, replace)); return; }
    if (replace) history.replaceState(to, ""); else history.pushState(to, "");
    show(to);
  };
  const here = () => desk.state.get().teacher?.id ?? 0;
  const ways: Ways = {
    ask: (a) => { if (landing) { void landing.then(() => ways.ask(a)); return; } history.pushState({ ...where, slip: true }, ""); slip.open(a); },
    visit: (id) => go({ at: "class", id }),
    to: (place) => go(place === "home" ? { at: "setup" } : { at: place, id: here() }),
  };
  slip.onClose = () => { slip.shut(); if ((history.state as { slip?: boolean } | null)?.slip) back(); };
  addEventListener("popstate", (e) => {
    const { slip: was, ...to } = (e.state ?? { at: "home" }) as Place & { slip?: boolean };
    if (slip.ask) slip.shut();
    if (was) { history.back(); return; } // forward into a closed slip
    if (!where || !same(to as Place, where)) show(to as Place);
    landed();
  });

  function show(to: Place): void {
    where = to;
    const still = () => where === to;
    if (to.at === "home" || to.at === "lost") {
      set({ el: homePage({ teacher: (id) => go({ at: "class", id }), setup: () => go({ at: "setup" }), birds: () => go({ at: "birds" }), sample: () => { location.hash = "#demo"; location.reload(); } }, to.at === "lost") });
    } else if (to.at === "birds") set({ el: birdsPage(back) });
    else if (to.at === "setup") {
      void desk.signIn().catch(() => null).then(() => { if (still()) set(new SetupPage(desk, ways, null, name.value, back, async () => { const id = await desk.taught(); await desk.visit(id); go({ at: "class", id }, true); go({ at: "dates", id }); })); });
    } else {
      const { id } = to;
      const put = () => {
        const { teacher: t, pack } = desk.state.get();
        if (!t) return;
        const mine = t.who === desk.me();
        set(to.at === "pack" && pack ? new PackPage(desk, ways, back)
          : to.at === "dates" && mine ? new DatesPage(desk, ways, back)
          : to.at === "prices" && mine ? new SetupPage(desk, ways, t, "", back, () => undefined)
          : both(new Student(desk, ways, name), new TeacherSide(desk, ways)));
      };
      const known = () => desk.state.get().teacher?.id === id;
      if (known()) { put(); void desk.read(); return; }
      const slow = setTimeout(() => { if (still()) set({ el: waitPage("Finding your teacher.", null) }); }, 500);
      void desk.visit(id).then(() => {
        clearTimeout(slow);
        if (!still()) return;
        const { trouble } = desk.state.get();
        if (known()) put();
        else if (trouble?.code === "reverted") show({ at: "lost" });
        else {
          const off = desk.state.subscribe(() => { if (!still()) off(); else if (known()) { off(); put(); } });
          set({ el: waitPage(trouble?.code === "no-host" ? "Open this in the Polkadot app." : "Check your connection. Your classes are safe.", () => desk.again()) });
        }
      });
    }
  }
  /** One address for both: the teacher sees the room, everyone else the door. */
  const both = (student: Student, teacher: TeacherSide): Screen => {
    const box = document.createElement("div");
    let on: Screen | null = null;
    return {
      el: box, ready: () => student.ready(),
      update: () => {
        const next: Screen = desk.state.get().teacher?.who === desk.me() ? teacher : student;
        next.update?.();
        if (on !== next) { on = next; box.replaceChildren(next.el); scrollTo(0, 0); }
      },
    };
  };

  desk.state.subscribe(() => screen?.update?.());
  desk.onBeat(() => screen?.update?.());
  go(await first(desk, stage), true);
}

async function first(desk: Desk, stage: Stage | null): Promise<Place> {
  if (stage) { const id = teacherIn(stage); return id === null ? { at: "home" } : { at: "class", id }; }
  const id = idFromHash(location.hash, "with");
  if (id === "bad") return { at: "lost" };
  if (id !== null) return { at: "class", id };
  const own = await desk.own().catch(() => null);
  return own === null ? { at: "home" } : { at: "class", id: own };
}

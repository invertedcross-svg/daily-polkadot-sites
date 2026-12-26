// Opening a night: a name, a place, a closing time and the songs. What was typed last time is there.

import { cleanSongs, listFault } from "../domain/night.ts";
import { clockPm } from "../domain/words.ts";
import { openAsk } from "./asks.ts";
import { fill, h, paint } from "./h.ts";
import { link } from "./board.ts";
import type { Ask } from "./sheet.ts";
import type { World } from "./world.ts";

/** The next four whole hours that leave time to play. */
export function closings(now: number): number[] {
  const d = new Date(now * 1000);
  d.setMinutes(0, 0, 0);
  const hour = Math.floor(d.getTime() / 1000);
  return [2, 3, 4, 5].map((x) => hour + x * 3600);
}

export function setupScreen(w: World, ask: (a: Ask) => void, done: () => void, back: () => void): { el: HTMLElement; ready: Promise<void> } {
  let until = 0, kept: string[] = [];
  const field = (id: string, label: string, max: number, example: string) => { const input = h("input", { id, maxlength: max, placeholder: example, autocomplete: "off", oninput: () => draw() }); return { input, el: h("div", { class: "field" }, h("label", { for: id }, label), input) }; };
  const name = field("name", "Your name", 24, "Nina"), place = field("place", "Where", 40, "The Alder Room");
  const times = h("div", { class: "times", role: "group", "aria-label": "Open until" });
  const songs = h("textarea", { id: "songs", rows: 7, spellcheck: "false", placeholder: "Moon River\nAt Last\nPiano Man", oninput: () => draw() });
  const count = h("p", { class: "count", "aria-live": "polite" });
  const act = h("div", { class: "keys n1" });

  function draw(): void {
    const list = cleanSongs(songs.value), fault = listFault(list);
    fill(times, closings(w.now()).map((t) => h("button", { type: "button", class: "time", "aria-pressed": String(t === until), "data-key": `t${t}`, onclick: () => { until = t; draw(); } }, clockPm(t))));
    fill(count, fault === null ? `${list.length} ${list.length === 1 ? "song" : "songs"}` : fault.why === "long" ? `Too long: ${fault.title.slice(0, 24)}…` : fault.why === "many" ? "200 songs at most" : "One song to a line");
    const ok = fault === null && name.input.value.trim() !== "" && place.input.value.trim() !== "";
    fill(act, h("button", { class: "go", type: "button", "data-key": "act", disabled: !ok, onclick: () => {
      const o = { name: name.input.value.trim(), place: place.input.value.trim(), closesAt: until, songs: cleanSongs(songs.value), same: false };
      o.same = kept.length > 0 && o.songs.join("\n") === kept.join("\n");
      ask(openAsk(o, done));
    } }, ok ? `Open until ${clockPm(until)}` : "Open the night"));
  }
  const el = h("main", { class: "page setup" }, h("header", null, paint("h1", "Open a night"), link("back", "Back", back)),
    h("div", { class: "form" }, name.el, place.el, h("div", { class: "field" }, h("p", { class: "label" }, "Open until"), times)),
    h("div", { class: "list" }, h("div", { class: "field" }, h("label", { for: "songs" }, "Songs you play"), songs), count), act);
  const ready = (async () => {
    until = closings(w.now())[1]!;
    const last = await w.before().catch(() => ({ name: "", place: "", songs: [] as string[] }));
    kept = last.songs;
    name.input.value = last.name;
    place.input.value = last.place;
    songs.value = last.songs.join("\n");
    draw();
  })();
  return { el, ready };
}

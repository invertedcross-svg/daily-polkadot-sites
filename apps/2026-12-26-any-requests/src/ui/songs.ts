// Every song the player knows, the ones with money on them first. Typing narrows the list, and a
// song that isn't on it can still be asked for, free.

import { inLine } from "../domain/night.ts";
import { money } from "../domain/words.ts";
import { fill, h, paint } from "./h.ts";
import { link } from "./board.ts";
import type { World } from "./world.ts";

const plain = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N} ]/gu, "");

export function songsScreen(w: World, choose: (song: number) => void, back: () => void, name: { value: string }): { el: HTMLElement; update(): void } {
  const asked = h("ul", { class: "songs asked" }), list = h("ul", { class: "songs" });
  const foot = h("p", { class: "ask", "aria-live": "polite" });
  const field = h("input", { type: "search", id: "find", placeholder: "Find a song", "aria-label": "Find a song", autocomplete: "off", enterkeyhint: "search", oninput: () => update() });
  let sent = "";
  const free = async (title: string) => { sent = (await w.say({ kind: "ask", title, name: name.value })) ? title : `!${title}`; update(); };

  function update(): void {
    const { night } = w.state.get();
    if (!night) return;
    const line = inLine(night.stops), sums = new Map(line.map((x) => [x.song, x.total]));
    const all = [...line.map((x) => x.song), ...night.songs.map((_, i) => i).filter((i) => !sums.has(i)).sort((a, b) => night.songs[a]!.localeCompare(night.songs[b]!))];
    const said = plain(field.value).trim();
    const found = all.filter((i) => plain(night.songs[i]!).includes(said));
    const row = (i: number) => h("li", { class: sums.has(i) ? "paid" : null }, h("button", { type: "button", "data-key": `s${i}`, onclick: () => choose(i) }, h("span", { data: true }, night.songs[i]!), sums.has(i) ? h("span", { class: "sum", data: true }, money(sums.get(i)!)) : null));
    fill(asked, found.filter((i) => sums.has(i)).map(row));
    fill(list, found.filter((i) => !sums.has(i)).map(row));
    const title = field.value.trim().slice(0, 40);
    fill(foot, found.length > 0 || title === "" ? null
      : sent === title ? `${night.name} can see it.`
        : [h("span", null, sent === `!${title}` ? `No answer from ${night.name}’s phone. ` : `${night.name} may not know it.`), h("button", { class: "go", type: "button", "data-key": "act", onclick: () => void free(title) }, "Ask for free")]);
  }
  const el = h("main", { class: "page pick" }, h("header", null, paint("h1", "Pick a song"), link("back", "Back", back)), h("div", { class: "find" }, field), asked, list, foot);
  return { el, update };
}

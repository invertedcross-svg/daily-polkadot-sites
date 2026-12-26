// The screens before there is a teacher: the way in, a link that leads nowhere, and the birds' names.

import birds from "../photos.gen.json" with { type: "json" };
import { idFromHash } from "../site.ts";
import { el } from "./el.ts";
import { Flock, Room } from "./flock.ts";

/** The teacher in a pasted link, or in a bare number. */
export function teacherFrom(text: string): number | null {
  const s = text.trim(), id = idFromHash(s.includes("#") ? s.slice(s.indexOf("#")) : `#with=${s}`, "with");
  return typeof id === "number" ? id : null;
}

const flock = (n: number, ghosts: number): HTMLElement => { const f = new Flock(); f.show(n, ghosts); return el("div", { class: "scene" }, f.el); };

export function homePage(to: { teacher(id: number): void; setup(): void; sample(): void; birds(): void }, broken: boolean): HTMLElement {
  const wrong = el("p", { class: "hint", role: "status" });
  const input = el("input", { id: "link", placeholder: "Paste their link", autocomplete: "off", oninput: () => { act.disabled = teacherFrom(input.value) === null; }, onkeydown: (e) => { if ((e as KeyboardEvent).key === "Enter") go(); } });
  const go = () => { const id = teacherFrom(input.value); if (id !== null) to.teacher(id); else { wrong.textContent = "Paste the link your teacher sent you."; input.focus(); } };
  const act = el("button", { type: "button", class: "bar", "data-key": "act", disabled: true, onclick: go }, el("b", {}, "Open"), el("span", {}, "their page"));
  const room = new Room();
  room.show(7, 1, 12);
  return el("main", { class: "side student way" },
    el("div", { class: "mine" },
      el("header", { class: "top" }, el("p", {}, "Nine Left")),
      el("h1", { class: "count" }, broken ? "Lost link" : "Pay ahead"),
      el("div", { class: "under" }, el("p", {}, broken ? "Nobody teaches at that link. Ask for it again." : "for ten classes. Your teacher gets each one when you come.")),
      flock(0, 10),
      el("div", { class: "field paste" }, el("label", { for: "link" }, "Your teacher"), input, wrong),
      act),
    el("section", { class: "theirs" },
      el("h2", {}, "Do you teach?"),
      el("p", {}, "Sell classes ahead. Each one is paid out when your student walks in."),
      room.el,
      el("nav", { class: "foot" }, el("button", { type: "button", class: "key", "data-key": "setup", onclick: to.setup }, "Start teaching"),
        el("button", { type: "button", "data-key": "sample", onclick: to.sample }, "See a sample"), el("button", { type: "button", "data-key": "birds", onclick: to.birds }, "Picture credits"))));
}

/** No answer yet, or none at all. */
export function waitPage(text: string, again: (() => void) | null): HTMLElement {
  return el("main", { class: "side student way wait" },
    el("div", { class: "mine" }, el("header", { class: "top" }, el("p", {}, "Nine Left")), el("h1", { class: "count" }, again ? "No signal" : "One sec"), el("div", { class: "under" }, el("p", { role: "status" }, text)), flock(0, 10),
      el("button", { type: "button", class: "bar", "data-key": "act", disabled: again === null, onclick: again ?? undefined }, el("b", {}, again ? "Try again" : "Looking"))),
    el("section", { class: "theirs" }));
}

export function birdsPage(back: () => void): HTMLElement {
  return el("main", { class: "side birds" }, el("div", { class: "mine" }, el("header", { class: "top" }, el("button", { type: "button", "data-key": "back", onclick: back }, "Back")), el("h1", {}, "The birds"), flock(4, 0)),
    el("section", { class: "theirs" }, el("ul", { class: "credits" }, Object.values(birds).map(({ credit }) => el("li", { "data-content": true }, el("a", { href: credit.page, target: "_blank", rel: "noreferrer" }, credit.title)))), el("p", {}, "Three old etchings from the Wellcome Collection in London. They’re in the public domain, so anyone may use them.")));
}

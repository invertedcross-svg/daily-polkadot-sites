// The way between the screens.

import { readTimesIn } from "./domain/words.ts";
import { stageFor } from "./demo/sample.ts";
import type { App } from "./state/app.ts";
import { draftOf, priceScreen } from "./ui/price.ts";
import "./ui/style.css";

export function start(app: App): void {
  const root = document.getElementById("app")!;
  const run = () => {
    const place = app.state.get().place === "app" ? "app" : "browser";
    document.documentElement.dataset.place = place;
    const stage = stageFor(location.hash, place);
    readTimesIn(stage ? "America/New_York" : undefined);
    root.replaceChildren(priceScreen(draftOf(), { sample: stage !== null, button: "Get my %/min link", pick: () => undefined, next: () => undefined }).el);
    void document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => document.documentElement.removeAttribute("data-wait"), 60))));
  };
  if (app.state.get().place !== "looking") { run(); return; }
  const off = app.state.subscribe(() => { if (app.state.get().place !== "looking") { off(); run(); } });
}

// The interface. Decides whose log to open, then hands it to the page.

import "@fontsource/londrina-solid/latin-900.css";
import "@fontsource-variable/overpass/wght.css";
import "./ui/tokens.css";
import "./ui/first.css";
import type { App } from "./state/app.ts";
import { STAGES, stageFor, type Stage } from "./demo/sample.ts";
import { ownBook, sampleBook } from "./ui/book.ts";
import { showFirst } from "./ui/first.ts";

/** After the first paint, with the page's own faces in it. */
async function painted(): Promise<void> {
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

export function start(app: App): void {
  const root = document.getElementById("app")!;
  const openSample = async (stage: Stage) => showFirst(root, await sampleBook(stage, () => void openSample(STAGES[0])));
  let opened = false;
  const open = async () => {
    const { place } = app.state.get();
    if (place === "looking" || opened) return;
    opened = true;
    root.dataset.place = place;
    const stage = stageFor(location.hash, place) ?? (place === "browser" ? STAGES[0] : null);
    if (stage) await openSample(stage);
    else showFirst(root, await ownBook(app));
    await painted();
    document.documentElement.removeAttribute("data-wait");
  };
  app.state.subscribe(() => void open());
  void open();
}

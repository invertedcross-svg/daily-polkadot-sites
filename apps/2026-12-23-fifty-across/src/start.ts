// YOU WRITE THIS FILE, and every file it imports: the whole interface.
//
// `app` is everything below it (src/state/app.ts lists it). The page has one empty element, id "app".
// The host passes the URL hash on first load only, so every screen must be reachable from the page.

import type { App } from "./state/app.ts";

// What to show first: wait for `app.state` to leave "looking" (it takes a moment), then ask
// `stageFor(location.hash, place)` in src/demo/sample.ts. A stage name means open that stage of the
// sample with src/demo/scenario.ts; null means the person's own data. Never open on a cover.
//
// `<html>` carries the attribute `data-wait` until you remove it. Remove it when the first screen has
// painted (after a shader compiles or the first images decode, if the medium needs that): screenshots
// and the motion filmstrip start from that moment.
//
// More than one screen: push a history entry for each step (`history.pushState`) and redraw on
// `popstate`, so the back button goes back one screen and does not leave the product.

export function start(app: App): void {
  void app;
  document.documentElement.removeAttribute("data-wait");
}

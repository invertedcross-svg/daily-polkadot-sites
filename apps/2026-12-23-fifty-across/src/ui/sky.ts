// The morning behind the windows, on one small canvas that CSS scales by whole pixels.

import { colors, paint } from "./scene.ts";

/** Where the sun should show, in CSS pixels from the top left. */
export interface Gap { x: number; /** Where land meets sky. */ y: number; /** The sun's middle, when it has to stay in view. */ sun?: number; house?: boolean }
export interface Sky { set(morning: number, gap: Gap): void }

export function makeSky(canvas: HTMLCanvasElement): Sky {
  let last = "", queued = false;
  let want: (Gap & { m: number }) | null = null;
  const draw = () => {
    queued = false;
    if (!want) return;
    const vw = document.documentElement.clientWidth, vh = Math.max(window.innerHeight, 320), px = vw >= 900 ? 3 : 2;
    const width = Math.ceil(vw / px), height = Math.ceil(vh / px), step = Math.round(want.m * 40) / 40;
    const horizon = Math.min(height - 24, Math.max(40, Math.round(want.y / px) + 10)), sunX = Math.round(want.x / px);
    const sunY = want.sun === undefined ? undefined : Math.round(want.sun / px), house = want.house ?? true;
    const key = [width, height, horizon, sunX, sunY, house, step].join();
    if (key === last) return;
    last = key;
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width * px}px`;
    canvas.style.height = `${height * px}px`;
    canvas.getContext("2d")?.putImageData(new ImageData(colors(paint({ width, height, horizon, sunX, sunY, house }, step)), width, height), 0, 0);
  };
  return {
    set(m, gap) {
      // A new layout changes in the same frame as its windows. A new letter only lifts the sun.
      const moved = want === null || Math.abs(want.y - gap.y) > 40 || want.house !== gap.house;
      want = { m, ...gap };
      if (moved) { draw(); return; }
      if (!queued) { queued = true; setTimeout(draw, 30); } // after the letter is on the screen
    },
  };
}

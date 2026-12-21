# Mediums

How the pixels get made. A script deals one medium with each direction and prints its entry. Sizes are gzipped kB, measured on 21 Dec 2026. Byte budgets are recommendations. "Initial" means before first paint, with 150 KiB in total. "Lazy" means after first paint or on the first tap.

## Baseline

Floor: the first Android WebView version, then the first iOS version (WebKit). Data: MDN browser-compat-data 8.1.14. Most webview numbers are copied from the full browsers and not verified inside the host app.

| Feature | Use it for | Floor |
|---|---|---|
| Same-document view transitions (`view-transition-class`, `match-element`) | Every screen change: carry the thing that stays from one state to the next | 137 / 18.4 |
| `@starting-style`, `allow-discrete` | Entry and exit of dialogs, popovers and new rows without JS | 117 / 18 |
| `linear()` easing | Springs in plain CSS | 113 / 17.2 |
| Web Animations API | Anything interrupted, reversed or timed from JS | 37 / 13.4 |
| `@property` | Animating a number, an angle or a gradient stop | 85 / 16.4 |
| Scroll-driven animations | Figures tied to scroll. Older iOS shows the end state | 115 / 26 |
| `offset-path` | Moving things along a route | 55 / 15.4 |
| `clip-path: shape()` and `path()` | Cut forms and wipes that resize | 135 / 18.4 |
| `mask-image`, `mix-blend-mode` | Cut-outs, overprinting | 120 / 15.4 |
| Container size and style queries | One component at several sizes | 111 / 18 |
| Subgrid | Aligning rows across separate parts | 117 / 16 |
| `:has()`, nesting | State styling without extra classes | 120 / 17.2 |
| Anchor positioning (`position-area`) | Labels and menus attached to a thing | 129 / 26 |
| `popover`, `<dialog>` | Sheets and menus with focus handled | 114 / 17 |
| `oklch`, `color-mix()`, `light-dark()` | Color ramps and paired schemes from few values | 123 / 17.5 |
| `color(display-p3 ...)` | Stronger reds, greens and oranges, with an sRGB value first | 111 / 15 |
| `text-wrap: balance` and `pretty` | Headlines and short paragraphs | 117 / 26 |
| `text-box` | Exact spacing above and below large type | 133 / 18.2 |
| `font-variant-numeric`, `font-size-adjust` | Digits that do not wobble, matched fallbacks | 127 / 17 |
| `svh`, `env(safe-area-inset-*)` | Full-screen layouts that clear the notch and home bar | 108 / 15.4 |
| Scroll snap with `IntersectionObserver` | Strips and pickers with no hijacked scrolling | safe on both, versions not recorded |
| WebGL2, `OffscreenCanvas` | Shaders, 3D, drawing off the main thread | 69 / 17 |
| AVIF | All photos and posters | 85 / 16.1 |
| Web Locks, `CompressionStream` | One tab writes at a time, small share links | 80 / 16.4 |
| `Intl.DurationFormat`, `Intl.Segmenter` | Times in words, splitting text safely | 129 / 16.4 |

- Chromium only, no effect on iOS: `scroll-state()`, `::scroll-button`, `interpolate-size`, `scrollsnapchange`, element-scoped view transitions, `interestfor`, canvas `filter`, CSS `d`, COLRv1 fonts. Use the JS or SVG attribute version.
- Too new on iOS (27.3): `if()`, `@function`, typed `attr()`, Temporal, `corner-shape`, `closedby`. Missing on Android: `grid-lanes`. Use WebGPU only on top of a working WebGL2 version.
- Rive and dotLottie fetch WASM from unpkg.com and cdn.jsdelivr.net by default, and an unattended builder cannot author their files. Draw with SVG and WAAPI instead. GSAP is off the menu because its license is not open source: use WAAPI, Motion mini 15.0.3 (MIT, 3.3 kB) or anime.js 5.1.0 (MIT, WAAPI build 8.0 kB).
- Do not depend on fullscreen, service workers, notifications, `navigator.share` on Android, or `navigator.vibrate` on iOS: the webviews lack them. Clipboard, camera and wake lock need an `allow` token from the host frame.
- Declare `color-scheme` on every page (`only light` for a single light scheme), because iOS 27.3 can darken bright pages. Its effect inside the webview is not verified.

## dom HTML and CSS
- fits: Type-led pages, tables, grids, forms, and state changes that need no drawing.
- make: Elements, type, color fields and grid. The builder writes all of it by hand.
- stack: platform only. Motion mini 15.0.3 (MIT, 3.3 kB) for short sequences. The full Motion `animate` (31.1 kB, lazy) only if a spring must keep its speed when interrupted.
- budget: 0 to 8 kB initial for motion. Fonts: 40 to 60 kB for the text face, 15 to 30 kB for a display face, 100 kB in total, two files at most before first paint.
- fallback: Fades of 150 ms or less under reduced motion. No GPU needed. Real text shows before any script runs.
- test: Run `document.getAnimations().forEach(a => { a.pause(); a.currentTime = 400; })`, then take the screenshot. Repeat at several times.
- trap: A stock page in new colors. Animate transform and opacity only: blur, large shadows, masks and gradients cost battery.

## svg Drawn vector
- fits: Diagrams, pictograms, charts, illustration, lettering, and anything sharp at every size.
- make: The builder writes paths and `<symbol>` parts in code, or a template turns data into paths. Fixed charts are computed at build time.
- stack: platform only. For the math: d3-shape 3.2.1 (5.6 kB), d3-scale 4.0.3 (16.4 kB), d3-hierarchy 3.1.3 (3.7 kB), all ISC. For a hand-drawn line: Rough.js 4.6.6 (MIT, 9.2 kB).
- budget: 5 to 25 kB initial.
- fallback: Draw the final state at once under reduced motion. No GPU needed. Give charts a text summary or table.
- test: Ordinary screenshots. Unit test path data with zero, negative and huge values.
- trap: Over about 1,000 nodes it slows down (field knowledge, not verified), so move to canvas. Do not animate CSS `d`, which iOS ignores: set the attribute from JS. SVG filters are slow on phones.

## canvas Canvas 2D
- fits: Drawing, stamping, many marks, traces over time, generative pictures, play.
- make: Code draws every mark from data or a seed. Seed the random numbers so the same input gives the same picture.
- stack: platform only. perfect-freehand 1.2.3 (MIT, 2.0 kB) for ink, simplex-noise 4.0.3 (MIT, 0.6 kB for 2D) for drift.
- budget: 3 to 15 kB initial.
- fallback: Reduced motion draws the finished composition. No GPU needed. Add DOM buttons for every action, and `role="img"` with a label.
- test: `?seed=7&t=2.5` draws one fixed frame, then removes `data-wait` from `<html>`. Compare pixels with a small tolerance.
- trap: A loop that never stops. Redraw only on change, stop when `document.hidden` or off screen, cap the pixel ratio at 2. `ctx.filter` does nothing on iOS.

## shader Fullscreen fragment shader
- fits: Mood, material, weather, light, sound: one surface that responds to one value.
- make: One GLSL fragment shader computes every pixel. The builder writes it and renders its own poster frame.
- stack: platform only, with a hand-written WebGL2 helper (about 0.75 kB). twgl 7.0.6 (MIT, 11.0 kB, measured on 7.0.5) for several passes.
- budget: 2 to 12 kB initial, with a poster behind it.
- fallback: An AVIF poster or CSS gradient when there is no WebGL2 context or the context is lost. Reduced motion draws one good frame.
- test: `?t=2.5` freezes the frame, then removes `data-wait` from `<html>`. Headless Chromium 151 rendered WebGL2 with no flags. Test the no-GPU path with `--disable-gpu --disable-software-rasterizer`.
- trap: Heat, because every pixel runs every frame. Render at 0.5 to 0.75 scale, cap the pixel ratio at 1.5, hold ambient scenes to 30 fps. Speed on a phone is not verified by software rendering. A blurred purple gradient is the AI default.

## 3d Scene with a camera
- fits: An object to turn, a room to look into, a small world with real controls in it.
- make: Geometry built in code from primitives, or openly licensed glTF models. Bake the lighting. Textures at 1024 px at most.
- stack: OGL 1.0.11 (Unlicense, 12.9 kB) for simple forms. three.js 0.188.0 (MIT, 133 kB for a small scene, measured on 0.187.0) for lit models, always lazy. Pin exact versions.
- budget: 15 kB initial with OGL. With three.js, under 40 kB initial and up to 150 kB lazy, plus models under 500 kB in total (1 MB is the ceiling).
- fallback: A rendered AVIF still, or 8 to 12 pre-rendered angles to swipe, before the engine loads and whenever WebGL2 is missing.
- test: Fixed camera, seed and time through `?seed=7&t=2.5`, then remove `data-wait` from `<html>`.
- trap: Drawing while nothing moves. Render on demand and stay under about 100 draw calls (field knowledge, not verified). PixiJS (159 kB) and WebGPURenderer (223 kB) cost more than they return here.

## sprite Sprite sheets
- fits: Pixel art, stop motion, small characters, pre-rendered 3D frames.
- make: Pixel art is written as grids of palette indexes in code and rendered to PNG at build time. Clay or 3D frames are rendered ahead of time and packed into one sheet.
- stack: platform only: `steps()` on `background-position`, or `drawImage` on a canvas, with `image-rendering: pixelated` for pixel art.
- budget: Pixel sheets of 2 to 20 kB, initial. Pre-rendered sheets under 300 kB, lazy, with the first frame under 40 kB initial.
- fallback: One chosen still frame under reduced motion or before the sheet arrives. No GPU needed.
- test: `?frame=3` holds one frame, then removes `data-wait` from `<html>`. Check that the scale is a whole number at pixel ratios 2 and 3.
- trap: Pixels of mixed sizes, and frame counts used as time. Compute the frame from elapsed time, because iPhone Low Power Mode slows the loop to about 30 fps (field knowledge, not verified).

## photo Licensed photographs
- fits: Food, objects, places and people that really exist and matter to the task.
- make: Choose Pexels or Unsplash photos by id, list them in the app's `photos.json`, and let `tools/photos/fetch.mjs` write AVIF and WebP at 640, 1024 and 1600 px with a blurred placeholder. For cut-outs, draw the outline as an SVG path and export with alpha.
- stack: platform only: `<picture>`, `srcset`, `sizes`, `object-position`.
- budget: 180 KiB for the largest photo on a phone screen, 350 KiB for all images on the first screen. The rest is lazy.
- fallback: The blurred placeholder at the photo's true ratio, so nothing shifts. Alt text says what the photo shows. No GPU needed.
- test: Wait for `img.decode()` on every visible image. Assert that no request leaves the origin.
- trap: Mixed light and color across the set, and a dark gradient under white text (a retired look). Credit every photographer. A stock photo never stands for a named real place or person.

## archive Public-domain images
- fits: Engravings, botanical plates, old photographs and objects used as cut-outs.
- make: Search museum and library collections and take only items whose record says public domain or CC0. The Met's collection API needs no key: use records with `isPublicDomain: true` and their `primaryImage`. Download once, cut out, and commit the files. Whether the builder's machine can reach the collection is not verified.
- stack: platform only: 1-bit PNG, traced SVG or AVIF with alpha, CSS `mask`, `mix-blend-mode: multiply`.
- budget: 20 to 80 kB for each cut-out, 250 kB for the first screen, the rest lazy.
- fallback: The flat color ground and the text work alone. No GPU needed. Alt text names the item and its date.
- test: Wait for `img.decode()`. Check that each file has a credit row: title, maker, date, collection, item link, rights statement.
- trap: An old picture on a museum page is not always free to use: read the rights field of that item. On cream with a serif it becomes the retired paper look.

## video Short silent loops
- fits: A real place, a process, a technique, a performance.
- make: Licensed clips with a source page, or loops the builder renders from its own canvas or 3D scene. Cut to one action and encode ahead of time. No clip source has been verified for the builder.
- stack: platform only: `<video muted playsinline loop>`, AV1 first and H.264 always. `requestVideoFrameCallback` keeps captions in step.
- budget: 0 kB of JS. Poster under 60 kB initial. Each loop under 1.5 MB, 720p at most, lazy, one playing at a time.
- fallback: The AVIF poster with a play button, for reduced motion, refused autoplay or a slow network. Catch the rejected `play()` promise.
- test: Seek to a fixed time, wait for `seeked`, then remove `data-wait` from `<html>`. Chromium 151 played both codecs headless. Other builds may lack H.264.
- trap: Data cost on metered phones, so loops wait for a tap when data saving is on. Do not blend or blur over video. Autoplay inside the host is not verified.

## map Map
- fits: Where things are, routes, territories, land as a picture of data.
- make: For one place or route, project simplified GeoJSON to SVG at build time. For free panning, bundle a city PMTiles extract with its own glyphs and sprites.
- stack: d3-geo 3.1.2 (ISC, 9.9 kB) for a drawn map. MapLibre GL 6.23.0 (BSD-3-Clause) with PMTiles 4.5.0 (BSD-3-Clause): 282 kB, plus a 144 kB worker and 10 kB of CSS, always lazy.
- budget: Drawn map 10 to 40 kB initial. MapLibre about 435 kB lazy, plus tiles, loaded on tap over a static image.
- fallback: A static image with a list of the places, which also serves screen readers and phones with no GPU.
- test: Serve tiles locally, wait for the map's `idle` event, block all other hosts, then remove `data-wait` from `<html>`.
- trap: PMTiles needs HTTP range requests, and support on the host is not verified. Start with the drawn map. OpenStreetMap data needs visible credit.

## plates Flat panels in motion
- fits: Scores, votes, reveals, broadcast-style results, wipes between states.
- make: Flat HTML panels cut with `clip-path` and moved with CSS or the Web Animations API. Color and numerals carry the look, so there are no image files.
- stack: platform only. anime.js 5.1.0 (MIT, WAAPI build 8.0 kB, timeline and stagger 19.6 kB) if a sequence has more than about 6 parts.
- budget: 0 to 20 kB initial.
- fallback: Reduced motion swaps the plates in place with a fade of 150 ms or less. No GPU needed.
- test: Pause all animations at a set `currentTime`, as for `dom`. Shoot at the start, the middle and the end of each wipe.
- trap: Moves longer than 500 ms, or plates that hide the control. Animate `transform` and `clip-path` only, and let a tap skip to the end.

## Optional layers

Add either one to any medium. The product must work with both off.

- Sound: raw Web Audio, under 1 kB for a few short tones (an estimate). Tone.js 15.1.22 (MIT, 61.4 kB for a small synth) only for real sequencing, loaded on the first tap. Samples are lazy.
- Sound starts only after a user gesture: create or resume the `AudioContext` inside the tap handler. Provide a visible mute control, suspend the context when the page is hidden, and show in text or picture whatever is heard. Visuals driven by sound flash at most three times a second.
- Test sound by rendering through `OfflineAudioContext` and checking the peaks. Drive screenshots from a stored envelope.
- Haptics: Android has `navigator.vibrate`, called inside a tap handler, with pulses of 10 to 30 ms. A cross-origin frame blocks it and no `allow` token exists, so expect silence inside the host.
- iOS has no vibration API. A real tap on a native switch (`<input type="checkbox" switch>`) gives a tick from iOS 17.4. Triggering it from script reportedly stopped working in iOS 26.5, and iOS 27 is not verified. Never let haptics carry information alone.

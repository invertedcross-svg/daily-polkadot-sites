# Motion

The draw deals one motion personality with each direction. This file says what each one means in numbers. Read your row in stage 2, when you write the contract's `motion` sentence, and again in stages 3 and 4. The contract's `motion` sentence applies the personality to this product.

## For every product

1. **A tap is answered within 100 ms.** Something visible changes on the control itself: a pressed state, a fill, a shift of 1 to 2 px.
2. **Movement has a cause.** It shows a change the person made or a change in live state. Nothing moves to decorate.
3. **Everything is visible without script and without scrolling.** Content never waits for an animation to appear. At most one entrance per screen, on the thing that matters.
4. **One signature moment.** The core action finishing (the seal, the payment, the result) is the one sequence designed in full: what moves, in what order, for how long. At most 900 ms, and a tap skips it. Mark its state `"motion": true` in `quality.json` so CI films it.
5. **Reduced motion.** Under `prefers-reduced-motion: reduce` every movement becomes an instant swap or a fade of 150 ms or less, and anything continuous stops on a composed frame. CI takes its screenshots in this mode.
6. **Cheap properties.** Animate `transform`, `opacity` and `clip-path`. Move layout with view transitions, not by animating width, height or margins.
7. **Name what you animate.** `transition: transform 180ms`, never `transition: all`. Durations and curves live in the tokens file, at most four of each. A script that reads one back with `getComputedStyle` parses both `ms` and `s`: the build rewrites `100ms` as `.1s`, and an animation that ran for a tenth of a millisecond once passed every check. Tells M11 and M12 now fail it.
8. **Use the platform first.** View transitions for a change of screen or state, `@starting-style` for things that enter, `linear()` for springs, the Web Animations API for anything interrupted or reversed. Motion mini (3.3 kB) when a spring must keep its speed through an interruption. `design/mediums.md` lists the floor for each.

## The seven personalities

| Personality | What it is | Durations | Easing | Screen changes |
|---|---|---|---|---|
| `instant` | Nothing travels. State swaps in one frame, and the change is shown by color, weight or position | 0 ms; press feedback up to 100 ms | none | A hard swap, no view transition |
| `mechanical` | Parts slide in straight lines along the grid, like a drawer, a flap or a shutter. One part at a time | 120 to 240 ms | `cubic-bezier(.2, 0, 0, 1)`; or `linear` for constant speed | A slide or wipe along one axis |
| `spring` | Things have weight. What the person moved overshoots by at most 8% and settles. Things they did not move do not bounce | 300 to 500 ms to settle | A sampled spring in `linear()`, written once in the tokens file | The element that persists carries over with a `view-transition-name` |
| `continuous` | One thing is always in slow motion and shows live state: a level, a dial, a material. Exactly one per screen | Loops of 4 to 20 s | `linear`, driven by a real value | A cross-fade of 200 to 300 ms, and the continuous element does not restart |
| `cut` | Whole regions are replaced at once, like a film edit. A cut can hold one frame of flat color first | 0 ms; an optional hold of 60 to 80 ms | `steps(1)` | A hard cut |
| `stepped` | Frame by frame, like a flip book or a sprite: 8 to 12 frames a second | 80 to 125 ms a frame | `steps(n)` | Two to four frames |
| `regroup` | The same items rearrange into a new arrangement, and each one can be followed with the eye | 350 to 600 ms, stagger at most 20 ms an item, 700 ms in all | `cubic-bezier(.45, 0, .2, 1)` | View transitions with one name per item |

A personality rules the whole product. A `mechanical` product has no springs. A `cut` product has no fades.

## Common failures

| What | Do instead |
|---|---|
| The same fade-and-rise on every section | No entrance, or one |
| Every card lifts on hover | A pressed state on real controls only, inside `@media (hover: hover)` for hover |
| A number that counts up on load | Show the number. Animate only between two values the person caused |
| A looping float on decoration | Stillness |
| A headline that types itself | Print the line |
| A spinner for work under a second | Nothing for 400 ms, then a skeleton in the real layout |
| No movement anywhere, because motion felt risky | Rule 1 and rule 4 still hold: every tap answers, and the core moment is designed |

## Testing

Filmstrips: CI photographs each `motion` state at 0, 150, 300, 600, 1200 and 2000 ms with motion on. Look at them as a sequence: something should differ between frames, and the last frame should match the still screenshot. For a continuous element, expose a way to freeze it on a known frame (the medium's `test` line in `design/mediums.md` says how).

# Visual languages

A script deals from this file and prints only the dealt entries. A language changes how everything is drawn. Test: put it on last week's build. If it fits with no structural change, it is only paint. Cream and near-black grounds are retired.

## B01 International Typographic Style
- kind: T
- ai: rising
- mediums: dom, svg, plates
- grounds: white, saturated
- type: grotesque
- motion: instant, mechanical
- look: White or one flat strong color as ground, black text, and a single signal color covering 20% or more of the screen. One neo-grotesque in two sizes and two weights, flush left. Strict grid alignment, no boxes, objective photos or none.
- build: CSS grid with named lines, `subgrid`, `text-box` trimming, tabular figures, `font-size-adjust`. Changes are instant, or straight slides along grid lines. Images are flat SVG geometry drawn on the same grid.
- suits: Schedules, public services, results.
- wrong for: Food, children, intimate subjects.
- study: [International Typographic Style](https://en.wikipedia.org/wiki/International_Typographic_Style): grid, asymmetric layout, flush-left sans-serif text, and large photographs used as objective symbols
- trap: It ends as gray minimalism. Test: measure the signal color. Under 20% of the first screen, raise it.

## B02 Dutch modernism, conceptual
- kind: T
- ai: no
- mediums: dom, svg, plates
- grounds: split, saturated
- type: grotesque
- motion: mechanical
- look: Two or three flat colors in full fields, often a primary with an unexpected partner. One grotesque in lower case, set plainly at 48 px or more. One conceptual device carries the piece: a split, a slash, a repetition. Images are cropped bluntly.
- build: Full-viewport color fields, `clip-path`, `mix-blend-mode`, transforms on one axis. One mechanical move explains the device. Needs no pictures: the device is drawn in CSS or SVG.
- suits: Two-party tools, civic and cultural subjects, anything with one strong idea.
- wrong for: Products that need warmth or illustration.
- study: [Experimental Jetset](https://www.experimentaljetset.nl/): an Amsterdam studio since 1997 that calls its method "turning language into objects"
- trap: Big lower-case type with no idea behind it. Test: name the device in one word, and find it on every screen.

## B03 Kinetic typography
- kind: T
- ai: rising
- mediums: dom, canvas, shader
- grounds: split, saturated, white
- type: variable, wide
- motion: continuous
- look: Two colors and no other imagery. Letters stretch, wave, tile or rotate, and the movement is the picture. Variable or wide faces, with the moving word at 25% of the screen height or more.
- build: Variable font axes, `offset-path`, letters sampled to canvas, the Web Animations API or anime.js 5.1.0 (MIT, 8.0 kB for its WAAPI build). Move at most 30 glyphs. Motion is slow or driven by input. Draw a composed still for reduced motion.
- suits: Events, music, countdowns, live status.
- wrong for: Money, health, long reading.
- study: [Vestaboard](https://www.vestaboard.com/): a physical board where words change by thousands of spinning flaps, so the change itself is what people watch
- trap: Motion with no cause, on a near-black ground. Test: name the value or gesture that drives each movement.

## B04 Monochrome, type only
- kind: T
- ai: rising
- mediums: dom
- grounds: coolpale, midtone, saturated
- type: grotesque, serif, slab, humanist
- motion: instant
- look: One ink on one ground, neither cream nor near-black. Size, weight and position alone make the hierarchy. One face with real character. No icons, rules or images, and no motion beyond state changes.
- build: One self-hosted subset font of 40 to 60 kB, OpenType features, `text-wrap: balance`. `hanging-punctuation` works on iOS only, so treat it as an extra. No images to make.
- suits: Writing, notices, one-line tools.
- wrong for: Products whose content is visual.
- study: [Klim Type Foundry](https://klim.co.nz/): typefaces with design notes on each and examples in use
- trap: With nothing particular in the type it is a blank page, and with a serif on a warm ground it is the retired cream look. Test: swap the font for Arial. If little is lost, choose a stronger face.

## B05 Luxury minimal
- kind: T
- ai: rising
- mediums: photo, archive
- grounds: white, coolpale, midtone
- type: light, serif
- motion: continuous
- look: A cool or neutral ground. Very little text at 13 to 16 px against very large images or emptiness. A light sans or a restrained roman. Products are shot straight on.
- build: `aspect-ratio` image frames, AVIF, view transitions, slow cross-fades of 400 to 700 ms. Use 3 to 6 licensed photos of single objects on plain grounds, graded to one white point.
- suits: A very small range of expensive things.
- wrong for: Public tools, anything claiming to be affordable, dense tasks.
- study: [Vitsœ](https://www.vitsoe.com/eu): a furniture maker whose whole range is three products, a shelving system, a chair and a table
- trap: Pale text that people cannot read, and a warm ground that slides to cream. Test: body text reaches 4.5:1 contrast and controls are 16 px or larger.

## B06 Generative and data art
- kind: D
- ai: rising
- mediums: canvas, svg, shader
- grounds: white, deep, coolpale
- type: humanist, grotesque
- motion: continuous
- look: Colors sampled from a designed ramp of 4 to 6 stops, not evenly spaced hues. Forms grown from the user's own data or a seed. Small plain labels at 14 to 16 px. No stock imagery.
- build: Canvas 2D with seeded random numbers, flow fields, `OffscreenCanvas`, SVG export. The drawing builds once, then settles. The code makes every image, so the same input always draws the same picture.
- suits: Personal histories, contributions, a result unique to each user.
- wrong for: Exact reading.
- study: none confirmed
- trap: Decoration that ignores the data. Test: draw two different users side by side. A stranger can say what differs.

## B07 Scientific instrument
- kind: D
- ai: rising
- mediums: canvas, svg
- grounds: midtone, white, coolpale
- type: narrow
- motion: continuous, mechanical
- look: Mid-gray, white or pale green grounds, as on real lab equipment, with one color per signal. A narrow sans with tabular figures. Scales, ticks and traces that all carry real values.
- build: Canvas line plots, SVG scales, `requestAnimationFrame` tied to real time. Traces advance at constant speed and needles settle with slight overshoot. The code draws everything.
- suits: Monitoring, timing, tuning, tides.
- wrong for: Social and hospitality products.
- study: [Tide Guide](https://tideguide.com/): a tide curve you scrub, with heights, times and sun and moon data on the same day
- trap: Fake telemetry, and green on black. Test: point at any tick or number and name its source.

## B08 Cartography
- kind: D
- ai: no
- mediums: map, svg, canvas
- grounds: coolpale, scene
- type: humanist, serif
- motion: continuous
- look: Many quiet tints, each with a meaning, and strong colors only for routes. Italic for water, spaced capitals for regions, as on real maps. Hill shading, hatching and contour lines.
- build: D3 projections (d3-geo 9.9 kB) and SVG patterns, or MapLibre with a bundled PMTiles extract loaded after first paint. Content appears by scale as you zoom. Draw land for non-geographic subjects with d3-contour (3.7 kB) from the product's own values.
- suits: Places, walks, territories, and other subjects drawn as land.
- wrong for: Subjects with no spatial relation.
- study: [Stamen](https://stamen.com/work/): a cartography studio with 66 map projects listed; [Nolli's map of Rome](https://en.wikipedia.org/wiki/Giovanni_Battista_Nolli): one engraved plan where dark means built and open means public
- trap: A stock map tile style with a pin on it. Test: every tint has an entry in a key, even if the key is not shown.

## B09 Technical drawing
- kind: D
- ai: rising
- mediums: svg, 3d
- grounds: white, midtone, saturated
- type: narrow, humanist
- motion: mechanical
- look: Line weight carries the hierarchy, with three weights only. White, gray or solid color ground, not blueprint blue. Exploded views, sections and hatching. Labels in a plain sans at 14 px or more.
- build: SVG with `vector-effect: non-scaling-stroke` and `stroke-dashoffset`, or a 3D model with edge rendering in three.js (loaded after first paint). Parts separate and reassemble along their axis. Build the object from measured primitives in code.
- suits: Repairs, assembly, equipment, rooms.
- wrong for: Services and relationships.
- study: [Exploded-view drawing](https://en.wikipedia.org/wiki/Exploded-view_drawing): parts slightly separated in assembly order, seen from above and at an angle
- trap: Title blocks, background grids and registration marks. Test: delete each line. If no information goes with it, leave it out.

## B10 Isotype pictogram statistics
- kind: D
- ai: no
- mediums: svg, canvas
- grounds: white, coolpale
- type: geometric
- motion: regroup
- look: Four to six flat colors, each fixed to one category. Quantity is shown by repeating identical figures, never by scaling one. Geometric sans, short labels, a white or pale cool ground.
- build: SVG `<symbol>` and `<use>`, CSS grid, FLIP animation, canvas above about 2,000 units. Units travel from one group to another and are recounted. Draw 3 to 6 pictograms on one 24 unit grid with flat fills.
- suits: Public budgets, surveys, shares of people.
- wrong for: Continuous measurement.
- study: [Gerd Arntz Web Archive](https://gerdarntz.org/): the signs Arntz (1900-1988) drew for Isotype; [Isotype Revisited](https://isotyperevisited.org/): booklets and posters by the Isotype Institute, with voter registration in Nigeria in the 1950s
- trap: One big icon scaled to show an amount. Test: count the figures. The count times the unit equals the number.

## B11 Japanese information design
- kind: D
- ai: no
- mediums: svg
- grounds: coolpale, white
- type: light, humanist
- motion: instant, regroup
- look: Pale cool tinted planes with one or two clear colors. Small, exact text (14 to 16 px) beside very large space. Diagrams explain a process with quiet humor.
- build: SVG diagrams, fine grids, container queries. For text that is really Japanese, `font-feature-settings: "palt"` and mixed vertical and horizontal setting. Motion is brief, soft and exact. Draw each step of the process as one small diagram from the same few parts.
- suits: Instructions, process explanation, everyday goods.
- wrong for: Loud social products.
- study: [Nippon Design Center](https://www.ndc.co.jp/): its Whiteboard series looks closely at ordinary things such as cardboard boxes and stray arrows (in Japanese)
- trap: Japanese text added as ornament, or warm paper tints that turn to cream. Test: every character on screen is there to be read by the product's own users.

## B12 Vector illustration system
- kind: I
- ai: rising
- mediums: svg
- grounds: saturated, white
- type: rounded, geometric
- motion: spring
- look: A small kit of base forms and rules, applied to people, objects and icons alike. Six to eight saturated colors. Rounded or firmly geometric type to match the forms.
- build: SVG sprites built from parts, CSS custom properties for recoloring, WAAPI springs. Characters react to what the user does. Write the kit first (3 base forms, 1 corner radius, 1 line rule), then draw everything from it in code.
- suits: Learning, habits, household coordination.
- wrong for: Grief, legal trouble, serious money disputes.
- study: [Duolingo's art style](https://blog.duolingo.com/shape-language-duolingos-art-style/): the team writes down its own rules on simple forms, level of detail, exaggeration and rhythm
- trap: Generic faceless figures in purple. Test: cover the logo. The drawings still belong to this product.

## B13 Hand-drawn sketch
- kind: I
- ai: rising
- mediums: svg, canvas
- grounds: coolpale, midtone, white
- type: humanist
- motion: stepped
- look: The uneven line of one pen, 2 to 3 px wide, with color fills that miss their outlines. A cool white or colored ground. Text in a normal readable face. Drawings explain, with arrows and short notes.
- build: Rough.js 4.6.6 (MIT, 9.2 kB) with a fixed `seed`, or perfect-freehand 1.2.3 (MIT, 2.0 kB) strokes in SVG. Lines draw themselves, or two or three frames alternate at 6 to 8 fps. Draw each figure from a short list of points in code.
- suits: Explaining a rule, informal groups, planning.
- wrong for: Proof of payment, official data.
- study: [Wizard Zines](https://wizardzines.com/): programming explained in short comics, one tool per comic
- trap: Handwriting fonts, tape and notebook paper bring back the retired paper look. Test: remove the drawings. An explanation goes missing, not a mood.

## B14 Comic panels
- kind: I
- ai: no
- mediums: svg, plates
- grounds: saturated, white
- type: comic, grotesque
- motion: cut, stepped
- look: Flat color with solid black shadow areas and one ink line weight of 3 to 4 px on frames and balloons, thinner in proportion inside drawings under 100 px. Panels, gutters of 8 to 12 px, speech balloons, motion lines. A real comic face for speech only, at 17 px or larger.
- build: CSS grid with `clip-path` panels, SVG balloons sized by their text, `steps()` timing. Hard cuts between panels, with one element snapping per beat. Draw one or two characters from SVG parts with 4 poses and 4 faces each.
- suits: Quizzes, disputes explained, etiquette, a first run told as a story.
- wrong for: Long tables.
- study: [Ligne claire](https://en.wikipedia.org/wiki/Ligne_claire): clear strong lines and strong colors, with cartoon characters on realistic backgrounds (it plays down shadow, so take only the line)
- trap: Halftone dots as filler, and comic lettering on buttons. Test: read the panels with the text hidden. The story still shows who did what.

## B15 Cut-form collage
- kind: I
- ai: no
- mediums: svg, plates
- grounds: saturated, midtone
- type: geometric, slab, grotesque
- motion: spring, regroup
- look: Large irregular silhouettes in 4 to 6 saturated colors, overlapping, with no outline, shadow or texture. A plain heavy sans or slab. Images are only silhouettes and the space between them.
- build: SVG paths, `clip-path: path()`, blend modes, spring-driven transforms. Pieces slide, rotate and tuck behind each other. Draw 8 to 15 silhouettes as paths of 10 to 30 points, with corners left slightly uneven.
- suits: Gardens, food, music, children.
- wrong for: Precise data.
- study: [Henri Matisse: The Cut-Outs](https://www.tate.org.uk/whats-on/tate-modern/henri-matisse-cut-outs): Tate's 2014 show of work he cut straight from painted color, from snowflowers to dancers and a snail
- trap: Paper texture and drop shadows turn it into the retired paper object. Color only. Test: search the CSS for shadow, filter and texture images. There are none.

## B16 Engraving and archive collage
- kind: I
- ai: rising
- mediums: archive
- grounds: saturated, midtone
- type: grotesque, slab, condensed
- motion: mechanical
- look: Line engravings or old photographs, cut out at 40% of the screen or larger, on a strong flat color. One contemporary sans or slab, no old-style type. Scale jokes and odd pairings.
- build: 3 to 6 public-domain or CC0 images, cut out ahead of time, saved as 1-bit PNG or traced SVG, with CSS `mask` and `multiply`. Cut-outs shift sideways like stage flats. Record the collection, item link and rights statement for each.
- suits: History, oddities, food and plants.
- wrong for: Modern technical subjects.
- study: [The Public Domain Review](https://publicdomainreview.org/): essays and collections built on out-of-copyright images, with its sources listed
- trap: On cream with a serif it is the retired paper look. Test: every image has a rights field that says public domain or CC0, and the ground is a flat color.

## B17 Isometric and low-poly 3D
- kind: M
- ai: no
- mediums: 3d, svg
- grounds: scene, midtone
- type: humanist, geometric
- motion: mechanical, spring
- look: A fixed camera, three tones per face, soft light from one side. Small complete worlds of 10 to 30 objects. A plain sans kept outside the scene.
- build: three.js with an orthographic camera and baked light, glTF under 1 MB, loaded after first paint. Or isometric SVG with CSS transforms and no engine. Rotation goes in 90 degree steps and objects drop into place. Build from boxes, prisms and cylinders in code.
- suits: Rooms, logistics, neighborhoods, inventories.
- wrong for: Text-heavy tasks.
- study: [Isometric video game graphics](https://en.wikipedia.org/wiki/Isometric_video_game_graphics): the projections compared, with the common 2:1 pixel ratio and its angles
- trap: A pretty diorama beside a normal form. Test: at least one real control is an object in the scene.

## B18 Clay-style 3D
- kind: M
- ai: rising
- mediums: 3d, sprite
- grounds: midtone, coolpale
- type: rounded
- motion: spring, stepped
- look: Soft matte forms with visible thumb marks, thick proportions and daylight. Four to six colors like modeling clay. Heavy rounded type.
- build: Pre-rendered image sequences or sprite sheets, or three.js with matcap and normal maps loaded after first paint. Squash, stretch, and stop motion at 12 fps with `steps(12)`. Render the frames ahead of time from simple rounded forms with a noise bump.
- suits: Shared living, children, food, small conflicts made light.
- wrong for: Legal and medical subjects.
- study: [Aardman](https://www.aardman.com/): the studio behind Wallace & Gromit, Shaun the Sheep and Morph, with model-makers on staff
- trap: Glossy inflated icons on pastel gradients. Test: zoom in. The surface has no highlight and no two edges match exactly.

## B19 Shader art
- kind: M
- ai: yes
- mediums: shader
- grounds: scene
- type: grotesque, light
- motion: continuous
- look: The ground is a live material (liquid, light, heat, cloth) that responds to state. Color comes from the material. At most 20 words on the first screen, in one plain face.
- build: One WebGL2 fragment shader with a hand-written helper (about 0.75 kB), resolution capped at 1.5x, energy tied to a real value. A static frame for reduced motion. The shader makes every pixel, so there are no image files beyond the poster.
- suits: Sound, weather, waiting, temperature.
- wrong for: Dense reading, old phones.
- study: [Paper Shaders](https://shaders.paper.design/): a labeled set of effects in GLSL (water, fluted glass, smoke, metaballs, Voronoi) to compare techniques
- trap: The blurred purple mesh gradient, the most common AI look of all. Test: name the material in one word, and name the value that changes it.

## B20 Editorial photojournalism
- kind: L
- ai: rising
- mediums: photo, archive
- grounds: white, midtone
- type: serif, narrow, condensed
- motion: instant, cut
- look: Real people and places, uncropped or cropped with intent, on a white or mid-gray ground. Captions name who, where and when. A sturdy news sans or serif at 17 to 20 px.
- build: `srcset` with AVIF, a `<picture>` cropped per screen, focal point through `object-position`. No motion, or a cut. Use 3 to 8 licensed photos whose source page states who, where or when.
- suits: Civic subjects, producers, local news.
- wrong for: Builds with no real photos of the subject.
- study: none confirmed
- trap: A dark gradient over a stock header with heavy type is a retired look. Keep type off the photo. Never present a generated or staged picture as reporting. Test: every caption is backed by the photo's source page.

## B21 Video-led
- kind: L
- ai: no
- mediums: video
- grounds: scene
- type: humanist, grotesque
- motion: cut
- look: Short silent loops are the main content, edge to edge, each chosen for one action. The interface is nearly invisible. Type is set like subtitles, 18 to 22 px, one or two lines.
- build: Muted `playsinline` video, AV1 with an H.264 fallback, a poster frame, `IntersectionObserver`, loops under 1.5 MB. The footage moves and the interface holds still. Use licensed clips, or render loops ahead of time from the builder's own 3D or canvas scenes.
- suits: Technique, places, performance.
- wrong for: Metered connections without a stills option, builds with no footage.
- study: none confirmed
- trap: A moody background clip behind a normal page, with a dark overlay. Test: pause it. If the task is just as clear, the video is decoration.

## B22 Cut-out object photography on color
- kind: L
- ai: no
- mediums: photo, archive
- grounds: saturated, midtone, deep
- type: humanist, slab
- motion: spring, continuous
- look: Objects shot from directly above or straight on in hard light, cut out and placed on one saturated ground. Real shadows kept. A friendly sans or slab. The objects are the buttons, each 88 px or larger.
- build: AVIF or WebP with alpha, separate shadow layers, drag with inertia, a sprite atlas. Objects slide and turn like things on a table, or their shadows swing with the hour. Choose licensed photos on plain grounds and cut them out with a hand-drawn SVG path.
- suits: Food, tables, tools, wardrobes, markets.
- wrong for: Abstract money.
- study: [Things Organized Neatly](https://thingsorganizedneatly.tumblr.com/): since 2010, photographs of objects laid out in order, from makeup cases to loaded canoes
- trap: It needs 10 to 30 consistent images with clear rights. Without them, veto this direction as an impossible asset. Test: line up all the cut-outs. The light comes from one side.

## B23 Pixel art
- kind: S
- ai: no
- mediums: sprite, canvas
- grounds: scene, saturated, deep
- type: bitmap
- motion: stepped
- look: 16 to 32 colors from one fixed palette, whole-number scaling, no blur or gradient. A bitmap face for display at 32 px or larger, a plain sans for body text. Small scenes with working details.
- build: `image-rendering: pixelated`, canvas sprites, `steps()`, sprite sheets of a few KB, 6 to 12 fps. Write each sprite as a grid of palette indexes in code (16 by 16 or 32 by 32) and render the sheet at build time.
- suits: Background processes, waiting, collecting, night work.
- wrong for: Formal documents.
- study: [Playdate](https://play.date/): a handheld whose games all fit one small black and white screen with no backlight
- trap: Scan lines, neon and a near-black ground. Test: every pixel on screen is the same size, and body text is not bitmap.

## B24 Desktop nostalgia and Y2K
- kind: S
- ai: rising
- mediums: dom, sprite
- grounds: midtone, scene
- type: bitmap, humanist
- motion: instant
- look: Gray bevels or glossy blue plastic, dense toolbars, stacked windows. Small bitmap or system type, with body text at 14 px or more. Photos in small frames.
- build: CSS bevels, layered inset shadows, `border-image`. Read 98.css for how bevels are built, then write your own. Changes are instant, with short synthesized sound effects after a tap. Icons are 32 by 32 pixel sprites drawn in code.
- suits: Fan communities, music, jokes.
- wrong for: Trust, tools where accessibility is critical.
- study: none confirmed
- trap: Fake windows with nothing to resize or move. Test: every window control does what it did in 1998, or it is gone.

## B25 OS-native restraint
- kind: S
- ai: no
- mediums: dom
- grounds: white, coolpale
- type: system
- motion: spring
- look: System colors, the system face, real list and sheet behavior, designed light and dark. The character comes from one excellent interaction. Text at 17 px, rows at 44 px or more.
- build: `system-ui`, `color-scheme`, `<dialog>`, `popover`, view transitions, safe-area insets. Springs match the platform and can be interrupted. No pictures: use a few SVG icons drawn at one weight.
- suits: Daily tools, money, health, travel.
- wrong for: Products that must be remembered after one visit.
- study: [Moonlitt](https://apps.apple.com/us/app/moonlitt-moon-phase-tracker/id6444718902): release notes describe system popovers and zoom transitions around one custom 3D moon
- trap: It looks unfinished in a browser if spacing and state changes are not exact. Test: name the one interaction a person would show a friend.

## B26 Brutalist web
- kind: S
- ai: rising
- mediums: dom
- grounds: white, saturated
- type: system, serif, slab, condensed
- motion: instant
- look: Raw document order, default link colors, abrupt size jumps, low-resolution images. One or two loud colors. Any face, used bluntly.
- build: Unstyled elements used with care, `<details>`, dithered images of 2 to 4 colors, a whole page under 100 kB. No motion. Dither licensed photos at build time.
- suits: Archives, experiments, low-bandwidth services.
- wrong for: Payments, anxious users.
- study: [Low-tech Magazine](https://solar.lowtechmagazine.com/): a solar-powered site that sometimes goes offline, with images compressed to suit
- trap: Thick borders with hard offset shadows are the neo-brutalist kit, a different thing that models overuse. Test: no `box-shadow` and no rounded card anywhere.

## B27 Sports broadcast graphics
- kind: S
- ai: no
- mediums: plates
- grounds: saturated, split
- type: condensed, wide, variable
- motion: cut
- look: Two saturated team colors plus white, on angled or stacked flat plates. Wide or condensed heavy numerals. Everything arrives and leaves in under half a second.
- build: Web Animations API timelines, `clip-path` wipes, tabular figures, `transform` only. Wipes, number rolls, plates pushing each other out. The plates are HTML and CSS, with simple SVG emblems all at one size.
- suits: Quizzes, votes, races, live totals.
- wrong for: Private or sad subjects, slow tasks.
- study: [NBA on NBC graphics](https://www.sportsvideo.org/2026/04/09/newstalgia-an-in-depth-look-at-how-the-return-of-the-inba-on-nbc-i-was-driven-by-a-bold-and-ownable-graphics-package/): one medallion size for all 30 teams, a flat look that takes its color from the jersey, and motion that snaps to the key fact
- trap: It turns into the retired dark poster with a heavy grotesque. Keep the ground in a saturated color, never black. Test: take a screenshot in grayscale. The two sides still separate.

## B28 Signage and wayfinding
- kind: P
- ai: no
- mediums: svg, dom, map
- grounds: saturated, deep
- type: humanist
- motion: instant, mechanical
- look: A full field of one safety color with black, or white on a deep color. A humanist sans at 32 px or larger. Pictograms and arrows that point at real things.
- build: SVG pictograms on one grid, very large type, contrast of 7:1 or more, CSS grid. No motion, or one step at a time. Draw 4 to 8 pictograms from the same stroke width and corner.
- suits: Arrivals, check-in, queues, instructions under stress.
- wrong for: Browsing and pleasure.
- study: [Schiphol by Mijksenaar](https://www.mijksenaar.com/project/amsterdam-schiphol-airport/): 35 years of one wayfinding system, for 60 million passengers a year, with custom pictograms and color schemes
- trap: Arrows as decoration. Test: follow each arrow. Something real is in that direction.

## B29 Memphis and pattern
- kind: P
- ai: no
- mediums: svg, plates
- grounds: saturated, split
- type: slab, geometric
- motion: spring
- look: Three or four clashing brights with black and white pattern. Squiggles, stripes, steps and simple solids. A chunky slab or geometric face. Patterns have jobs: each category owns one.
- build: SVG patterns, CSS `mask`, repeating gradients. Bouncy motion, and pattern that scrolls inside fixed forms. Draw 4 to 6 pattern tiles in code.
- suits: Parties, clubs, youth projects, games.
- wrong for: Dense reading, formal subjects.
- study: [Memphis Group](https://en.wikipedia.org/wiki/Memphis_Group): colorful, abstract, asymmetrical furniture and objects in laminate and terrazzo, with Sottsass's Carlton room divider of 1981
- trap: Random confetti marks in corners, and "Corporate Memphis" flat figures. Test: swap two patterns. The meaning breaks.

## B30 Painted lettering
- kind: P
- ai: no
- mediums: svg
- grounds: deep
- type: lettering
- motion: continuous, mechanical
- look: Custom words with outline, inline and drop shade in enamel colors on a glossy deep ground (green, blue, oxblood). Lettering for two or three words only, the rest in a quiet sans.
- build: SVG paths drawn by hand or from layered openly licensed fonts, `paint-order`, stroke animation through masks. A stroke being painted, a highlight crossing the gloss. Convert the words to paths at build time.
- suits: Shops, pubs, markets, trades.
- wrong for: Changing text, translation.
- study: [Fileteado](https://en.wikipedia.org/wiki/Fileteado): the painted lettering and scrollwork of Buenos Aires trucks and buses, with lively color and highlights that fake depth
- trap: Distressed texture and "est." dates. Badly drawn lettering looks worse than plain type. Test: view the word at 1x beside a sign painter's photo. If the curves wobble, use a layered font.

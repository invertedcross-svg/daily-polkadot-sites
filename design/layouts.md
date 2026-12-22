# Layout systems

A script deals from this file and prints only the dealt entries. Sizes assume a 390 by 844 phone screen. Ids are stable: retire an entry, never renumber.

## A01 Single live object on a stage
- group: object
- ai: rising
- principle: One thing stands for the whole state of the product, and you run the product by handling it.
- phone: The object sits centered on an empty ground, 60 to 70% of the height, with no card around it. One line of state above it at 24 to 28 px. Drag, tap or twist changes the object and the line updates at once. One full-width action at the bottom, shown only when there is something to commit.
- desktop: The object keeps its physical size or grows to at most 1.5x. Its parts list or history opens beside it.
- suits: One shared quantity, a countdown, a pot of money, a single device or item.
- wrong for: Comparing many items, frequent data entry.
- needs: One quantity or state that sums up the product, and an object that can show every value of it, including empty and full.
- study: [Moonlitt](https://apps.apple.com/us/app/moonlitt-moon-phase-tracker/id6444718902): a moon tracker built around 3D scenes of the moon; [!Boring Software](https://notbor.ing/): six utilities (timer, weather, habits and others) built like games with 3D, physics, haptics and sound
- trap: The object is decoration and the real controls end up in a panel underneath. Test: remove the object. If the product still works, the system failed.

## A02 Walk-in scene
- group: object
- ai: rare
- principle: Features are places in one continuous scene.
- phone: A scene fills the viewport edge to edge, camera at three-quarter height. Two to four tappable places, each with a visible text label of 16 px or more. One line at the top says where you are. Tapping moves the camera and opens that place's control in the lower third.
- desktop: A wider framing of the same scene, so every place is visible at once.
- suits: A venue, a household, a market, a first run with 3 to 5 distinct jobs.
- wrong for: Daily fast tasks, anything with more than six destinations.
- needs: 2 to 6 jobs that map to real places, and a scene the builder can draw or model in at most 1.5 MB.
- study: [Bruno Simon](https://bruno-simon.com/): a portfolio you drive a car around, with a map key, a respawn button and separate touch controls
- trap: Load weight and slow tasks. Stay under 1.5 MB for the scene and offer text links that go straight to each place. Test: reach every job in two taps.

## A03 Annotated object
- group: object
- ai: rare
- principle: A picture of the thing, with every control or fact attached to the part it concerns.
- phone: The object fills the width. Three to five leader lines run to labels in the margins, and each label is a live value or control. Tapping a label moves that part forward and enlarges its control. Nothing on the screen is unattached to the object.
- desktop: The object in the middle, labels on both sides in reading order.
- suits: Repairs, equipment hire, inventory, a contract with parts, a meal with components.
- wrong for: Abstract services with no parts.
- needs: A subject with 3 or more real parts, and a drawing or photo in which those parts are visible.
- study: [Exploded-view drawing](https://en.wikipedia.org/wiki/Exploded-view_drawing): parts set slightly apart in assembly order, as in parts catalogs and manuals; [Framework](https://frame.work/): a laptop sold and repaired by the module, with a parts shop
- trap: Labels collide on narrow screens, so fix the label slots first and route the lines after. Label only true values: invented dimensions and title blocks are costume. Test: every label changes something or states a live fact.

## A04 Map first with a sheet
- group: timeplace
- ai: default
- principle: Position is the primary key, and everything else hangs off a place.
- phone: The map runs edge to edge under the status bar. A sheet rests at 30% of the height with the nearest or most urgent item as one sentence plus one action, and drags to 60% and 92%. Markers carry a value (price, wait, count), not a generic pin.
- desktop: A list in a 380 px left column, the map in the rest. Hover on either one highlights the other.
- suits: Deliveries, hazards, local services, routes.
- wrong for: One venue, or data where location is trivia.
- needs: True coordinates for every item, and a map the build carries itself: a drawn simplification or a small regional tile extract with OpenStreetMap credit.
- study: [Watch Duty](https://www.watchduty.org/): live wildfire maps with perimeters, alerts and evacuation information tied to places
- trap: Models use this for every "near me" product. Keep it only when two items at different places need different decisions. Also give a plain list of the same items for screen readers.

## A05 Time spine
- group: timeplace
- ai: rare
- principle: One vertical axis is the day (or the job), and height equals duration.
- phone: A line 72 px from the left with hours beside it. Blocks to its right, tall in proportion to their length. "Now" is a full-width rule one third down that stays put while the content moves. Gaps show how long they last and are tappable to fill.
- desktop: Several spines side by side (days or people) sharing one now-line.
- suits: Day planning, shifts, bake schedules, running orders for events.
- wrong for: Tasks with no duration.
- needs: Start times and durations for every item.
- study: [Structured](https://structured.app/): tasks, calendar events and to-dos in one visual day timeline; [Tiimo](https://www.tiimoapp.com/): a visual timeline and timers made for people who find time hard to see
- trap: It turns into the generic vertical timeline with dots. Test: a 2 hour block is exactly twice the height of a 1 hour block.

## A06 Availability matrix
- group: timeplace
- ai: rare
- principle: The calendar is the page, and choosing is the only act.
- phone: Seven columns by time rows, edge to edge, no month picker. Free cells are filled, taken cells are empty. The chosen cell grows in place to about 3x and holds the confirm action. The week changes by horizontal swipe.
- desktop: Two to four weeks at once. Arrow keys move the selection.
- suits: Appointments, courts, rehearsal rooms, volunteers.
- wrong for: One-off events, or fewer than ten slots (use a list).
- needs: Slots with a known free or taken state, at least ten of them.
- study: [When2meet](https://www.when2meet.com/): a free tool for finding a group's best time, with the calendar grid on the home page before any sign-up
- trap: Seven columns on a 390 px screen give cells about 55 px wide, so height is what fails. Use fewer rows (parts of the day) before any cell drops under 44 px.

## A07 Route strip
- group: timeplace
- ai: rare
- principle: The process is a line with stops, and you are at one of them.
- phone: A line 10 to 14 px thick runs top to bottom and turns with 45 degree corners. Stops are large, with names beside them at 20 px. Your position is a filled marker. Branches (dispute, cancel) leave the line visibly. The next action sits at the current stop, not in a footer.
- desktop: The line runs horizontally and the current stop opens below it.
- suits: Deliveries, approvals, claims, handovers between several people.
- wrong for: Processes with no order.
- needs: A real order of steps, and at least one real branch or real distances between stops.
- study: [Tube map](https://en.wikipedia.org/wiki/Tube_map): Harry Beck's 1931 diagram uses only vertical, horizontal and 45 degree lines, with ticks for ordinary stops and a different mark for interchanges
- trap: It collapses into a stepper. Test: if the line has no branch and no uneven distance, this direction fails its trap.

## A08 Radial dial
- group: timeplace
- ai: rare
- principle: The subject repeats, so its axis closes into a loop.
- phone: A ring 340 px across. Segments are parts of the cycle, and a hand or marker shows now. The center holds one value and changes with the segment under your thumb. Dragging round the ring scrubs the cycle.
- desktop: The ring at 560 px, with the selected segment's detail to its right.
- suits: Weekly orders, medication, tides, sleep, rotas.
- wrong for: Open-ended time, more than about 14 segments.
- needs: A subject that repeats on a fixed cycle of 14 parts or fewer.
- study: [Owaves](https://owaves.com/): a calendar that draws the whole day as one circle of sleep, meals, movement and focus; [Activity rings](https://www.apple.com/watch/close-your-rings/): three daily goals read as how far each ring has closed
- trap: Text on curves is hard to read, so keep every label horizontal. Give a plain list of the same segments. Test: the end of the cycle and its start mean neighboring things.

## A09 Floor plan
- group: timeplace
- ai: rare
- principle: You choose a position in a room, so show the room.
- phone: A plan from above fills the width and about 65% of the height. Every table, seat or bay is drawn at its true position and is a button. Two controls above it only (when, how many). Free spots are solid, taken ones recede. Selecting one says in one sentence what you would see or be near, with the confirm action.
- desktop: The plan sits left at full height, the choice panel right. Zoom is optional.
- suits: Restaurants, desks, stalls, seating, storage units, allotments.
- wrong for: Interchangeable units.
- needs: True layout data for the room. If no one can supply it, let the user draw their own room or mark the plan as a sample.
- study: [Seats.io](https://www.seats.io/): bookable seating charts for real venues, with a floor plan designer and a 3D view; [Nolli's 1748 map of Rome](https://en.wikipedia.org/wiki/Giovanni_Battista_Nolli): built mass is dark, and enclosed public spaces stay open like the streets
- trap: A made-up plan of a real place is a false claim. Test: name the source of every position. Also give the spots as a plain list.

## A10 Information board
- group: board
- ai: rising
- principle: Fixed columns, live rows, readable from two meters.
- phone: Six to eight rows of 64 to 80 px fill the height, with no header image. Three columns at most: what, when, state. Rows re-sort themselves as time passes. The row that concerns you is inverted. Touching a row expands it in place.
- desktop: More rows and one more column. Letter spacing stays the same.
- suits: Queues, kitchen orders, departures, today's bookings.
- wrong for: Static content, first-time explanation.
- needs: Rows whose state changes while someone watches.
- study: [Vestaboard](https://www.vestaboard.com/): a physical board of thousands of spinning flaps, where the fixed grid limits what a message can be; [Realtime Trains](https://www.realtimetrains.co.uk/): live departure boards for British stations
- trap: Split-flap costume and monospaced type. The board earns its place through live change. Test: in a minute of normal use, does a row change, by the person's own action or someone else's? If none does, this direction fails its trap.

## A11 Typographic modular grid
- group: board
- ai: rising
- principle: Type sizes and positions on a grid you see only through alignment carry all structure. No boxes, no rules.
- phone: 4 columns, 8 rows, 16 px gutters. The key value sits at 96 px or larger starting on column 1, and labels start on column 3. Two type sizes in total, three at most. At least two modules stay empty on purpose. The action is a module like any other, filled with the one color.
- desktop: 12 columns. The modules rearrange so the big value and its detail share a baseline.
- suits: Timetables, tariffs, programs, results.
- wrong for: Emotional or playful products, unless paired with strong imagery.
- needs: One value worth 96 px, and content short enough to sit in modules.
- study: [International Typographic Style](https://en.wikipedia.org/wiki/International_Typographic_Style): grid, sans-serif type, asymmetric layout and flush-left text, with posters by Josef Müller-Brockmann
- trap: It ends as gray, timid minimalism. Test: the largest type is at least 5 times the smallest.

## A12 Tile matrix
- group: board
- ai: rare
- principle: A small finite set of equal cells, and the state of the whole is readable as a pattern.
- phone: A square grid (4 by 4, 5 by 6 or 7 by 5) spans the full width. Cells change color or glyph when acted on. One line of instruction above, submit and undo below. No other content.
- desktop: The same grid at a maximum of 560 px, with history beside it.
- suits: Quizzes, habit logs, stock counts, seat of the week, bingo-like tasks.
- wrong for: Items of unequal importance.
- needs: A finite set of 16 to 35 equal items, each nameable in one word or one mark.
- study: [Connections](https://www.nytimes.com/games/connections): one small daily set of words to group by a common thread, and nothing else to do
- trap: It drifts into icon cards. Cells hold one word or one mark. Test: from arm's length, the pattern alone says how far along you are.

## A13 Dense index
- group: board
- ai: rare
- principle: Everything is on the page, and finding is by scanning and filtering.
- phone: A filter field fixed at the bottom, above the keyboard. Above it, 14 to 16 lines of 16 px text, one item each and 44 px apart, grouped under letters or types, with tiny pictures only where they help recognition. A section rail on the right edge.
- desktop: Three to six columns, with all categories visible without scrolling if they fit.
- suits: Parts, menus, directories, price lists, repeat ordering.
- wrong for: Fewer than about 30 items.
- needs: 30 or more items with names people already know.
- study: [McMaster-Carr](https://www.mcmaster.com/): over 595,000 products reached from one page of plain category names and a search field
- trap: It reads as unfinished without exact alignment and fast filtering. Test: the list updates within 50 ms of a keystroke.

## A14 Numbered pages
- group: board
- ai: rare
- principle: Each screen is a fixed page with an address, and you move by number or by four colored keys.
- phone: One page of exactly fixed rows, no scrolling. Page number and title in the top row. Content in 16 to 20 rows. Four colored keys at the bottom map to four named pages. Swiping turns to the next number.
- desktop: Two or three pages side by side.
- suits: Results services, community noticeboards, club information, quick reference.
- wrong for: Long reading, forms.
- needs: Content that splits into pages of 20 rows or fewer, each worth its own number.
- study: [NOS Teletekst](https://nos.nl/teletekst): a Dutch teletext service still running on the web, with page numbers beside each headline, a number pad and subpages
- trap: Pure nostalgia unless the fixed page length does real work. Test: a page number is quoted somewhere useful, such as a shared message. Leave out black grounds and scan lines.

## A15 League table
- group: board
- ai: rare
- principle: Rank is the content, and movement between ranks is the drama.
- phone: A table from edge to edge starts at the top. Rows of 56 px. The first column is position, the last is points, with the gap to the row above printed between rows. Your row is pinned while the rest scrolls. When data changes, rows physically swap.
- desktop: Table left, the selected row's history right.
- suits: Quizzes, sales contests, fundraising, sports clubs.
- wrong for: Cooperative tasks, sensitive comparisons between people.
- needs: A score that changes, and at least 4 entrants who agreed to be ranked.
- study: [Premier League table](https://www.premierleague.com/en/tables/premier-league): a full standings table with a form guide and past seasons
- trap: An empty table on day one. Ship a playable sample round, labeled as a sample. Test: change one score and see whether the overtaking is visible.

## A16 Chart as the interface
- group: quantity
- ai: rare
- principle: The chart is where you act, not a report on what happened.
- phone: One chart runs off both sides at 60% of the height. A fixed center line reads out the value under it at 48 px. You drag the chart, not a cursor. Thresholds are drawn on the chart and can be dragged too.
- desktop: A full-width chart, with notes placed on the data.
- suits: Tides, prices, energy, usage, cash flow.
- wrong for: Under about 12 data points.
- needs: A series of 12 or more real points, or a sample series marked as one.
- study: [Tide Guide](https://tideguide.com/): you scrub through the tide curve to see how the water changes through the day, with a plain table beside it
- trap: False precision. Draw forecasts and gaps differently from measured values. Test: the user can make their decision without leaving the chart. Also give the values as a table.

## A17 Big-number instrument
- group: quantity
- ai: default
- principle: One reading, its safe range, and one way to change it.
- phone: The reading at 120 px or more, with the unit on the same baseline. A range band directly underneath shows whether it is fine. One control changes it. No companion stats.
- desktop: The reading keeps its size, and history appears to the right on the same scale.
- suits: Remaining balance, temperature, time left.
- wrong for: Anything that needs three or more numbers.
- needs: A true safe range for the number. Without one, mark this layout "no" in step 3.
- study: [Gentler Streak](https://gentlerstories.com/gentlerstreak): a workout tracker that reads today against your body's own current state, not a fixed goal
- trap: The big metric with a row of small stats, which models make unprompted. The range band is what makes the number useful. Test: cover the number. The band alone still says fine or not fine.

## A18 Nested area drill-down
- group: quantity
- ai: rare
- principle: The whole screen is the total, and each part owns its share of the area.
- phone: The viewport divides into 4 to 6 regions by share, with no gaps between them and no header above. Region names at 20 to 32 px, scaled by area. Tap a region and it expands to fill the screen, then divides again. A path along the top edge ("All, Housing, Repairs") takes you back up.
- desktop: Two levels visible at once, plus a table view.
- suits: Budgets, storage, land use, portfolios.
- wrong for: Negative values, parts within 5% of each other.
- needs: Parts that sum to one total, in at least two levels.
- study: [Treemapping](https://en.wikipedia.org/wiki/Treemapping): how nested areas show a hierarchy, with the tiling methods compared; [Open Budget Oakland](https://openbudgetoakland.org/): a city budget opened up as one year's overview, then two budgets compared
- trap: Small items vanish. Collect them into one labeled region with its count. Test: the drawn areas match the shares to within 1%.

## A19 Split diptych
- group: quantity
- ai: rare
- principle: Two parties, languages or states face each other across a seam, and the seam is the control.
- phone: Two halves stacked at 50% each, edge to edge, each on a different ground. The upper half can turn 180 degrees for a person sitting opposite. The seam carries the shared value and can be dragged or pressed. Each half has its own single action.
- desktop: Halves side by side, seam vertical.
- suits: Escrow, translation, trades, before and after, exchange.
- wrong for: Single-user tools.
- needs: Two sides that both do something, and one value or state they share.
- study: [Google Translate](https://translate.google.com/): two language sides with the swap control on the line between them
- trap: Text left with a picture right is the AI default and is not this system: both halves must work. The halves also look equal when the parties' powers are not, so show who can act now. Test: each half has a control.

## A20 One question per screen
- group: sequence
- ai: rising
- principle: Each screen asks one thing, and answering moves you on.
- phone: The first question at 32 to 40 px, starting at the top left. Answers are large targets in the lower half. No welcome screen, and no progress bar with fewer than five questions. Previous answers stay visible as one editable sentence at the top.
- desktop: The question stays in a 640 px column and keyboard keys select answers. The running sentence of answers moves to its own column beside it.
- suits: Eligibility, claims, setup with real branching.
- wrong for: Experts, repeat use.
- needs: Questions where the answer to one changes the next.
- study: [One thing per page](https://designnotes.blog.gov.uk/2015/07/03/one-thing-per-page/): the GOV.UK team's reasons for splitting forms, including phones and low-confidence users
- trap: Slow for returning users. Open on the summary at the second visit. Test: if no answer changes a later question, use one form.

## A21 Tap-through frames
- group: sequence
- ai: rare
- principle: A set of full-screen frames, one fact each, tapped forward.
- phone: One fact fills the screen in a composition of its own. Thin segments at the top show the count. Tap right to advance, left to go back. The last frame is the action.
- desktop: Two or three consecutive frames share the width, with the current one largest.
- suits: Weekly results, a reveal, a recap, a guided explanation.
- wrong for: Reference material.
- needs: 4 to 8 facts that gain from being seen in order.
- study: [Spotify Wrapped](https://www.spotify.com/mt/wrapped/): a year of listening posed as separate questions (top artist, top song, minutes), each with one answer
- trap: Timed advance fails people who read slowly, so advance only on tap. Test: shuffle the frames. If the order does not matter, this direction fails its trap.

## A22 Card deck with gestures
- group: sequence
- ai: default
- principle: One item at a time demands a decision, and direction is the verb.
- phone: One item at 80% of the height, the next one visible behind it. Left, right and up each have one meaning, with buttons for the same three actions below. A count of what is left. Undo is always available.
- desktop: Arrow keys decide, with the last ten decisions listed at the side.
- suits: Triage, matching, voting, clearing a backlog.
- wrong for: Comparison, irreversible choices.
- needs: A queue of 10 or more items that each need the same 2 or 3 way decision.
- study: [2025 Apple Design Awards](https://www.apple.com/newsroom/2025/06/apple-unveils-winners-and-finalists-of-the-2025-apple-design-awards/): Balatro, a winner that mixes poker, solitaire and deck building
- trap: It falls back to paper index cards on cream, a retired look. Make the item itself (photo, sound, sum) fill the frame. Test: no card has a paper texture, ruled lines or a drop shadow.

## A23 Scrollytelling walk-through
- group: sequence
- ai: rising
- principle: One persistent figure changes as you scroll. The text changes the figure.
- phone: The figure is pinned in the top 55%, already in its first state with real data. One sentence below it. Each scroll step changes one variable in the figure. At the end the figure becomes the working tool and keeps the reader's values.
- desktop: The figure fixed on one side at full height, steps on the other.
- suits: A rule people do not trust until they see it work (fair division, voting, tax).
- wrong for: Daily tools, simple products.
- needs: One rule with 3 or 4 variables that a single figure can show.
- study: [Parable of the Polygons](https://ncase.me/polygons/): one board of movable pieces and one rule, then a slider that changes the rule while you watch
- trap: Heading, paragraph, figure, repeated. One figure only, or it is not this system. Test: count the figures.

## A24 Horizontal filmstrip
- group: sequence
- ai: rare
- principle: Items have an order and a visual, and the strip is the page.
- phone: One strip at 70% of the height, the current frame at 78% of the width with both neighbors cut off. Frames snap. A caption below changes with the frame. A thumb scrubber along the bottom moves through the lot.
- desktop: Five to seven frames visible. Arrow keys move, and the wheel maps to horizontal only while the pointer is over the strip.
- suits: Programs, menus by course, portfolios, a season.
- wrong for: Text-only items, search.
- needs: 5 or more items with a real order and a picture each.
- study: [Bayeux Tapestry](https://en.wikipedia.org/wiki/Bayeux_Tapestry): nearly 70 m long and 50 cm tall, 58 captioned scenes read in one direction
- trap: Hijacked scrolling. Use native `scroll-snap`. Test: a vertical swipe on the strip still scrolls the page.

## A25 Panel strip
- group: sequence
- ai: rare
- principle: Panels of different sizes set the reading pace, and you act inside a panel.
- phone: Two or three panels in a vertical strip, one tall, one wide. A character or object continues between them. Speech or caption text at 17 px or larger. One panel is live (a choice, a slider) and its result alters the next panel.
- desktop: Panels re-tile into a page of two or three tiers.
- suits: Instructions, dispute explanations, games, teaching a social rule.
- wrong for: Dense data.
- needs: A short story with a choice in it, and drawings that stay consistent from panel to panel.
- study: [Ligne claire](https://en.wikipedia.org/wiki/Ligne_claire): Hergé's drawing style of clear strong lines, no hatching and strong color, simple enough to keep consistent
- trap: Weak drawing ruins it. Limit the cast to one character built from fixed SVG parts. Test: change the choice. If the next panel looks the same, the strip is decoration.

## A26 Conversation first
- group: language
- ai: default
- principle: The product speaks in turns, and controls arrive inside the turns.
- phone: The most recent turn sits at the bottom above the input. At least one turn contains a working control (time picker, amount). Replies are offered as two or three full sentences. No bot avatar, no greeting.
- desktop: The thread stays narrow and the thing being discussed fills the rest.
- suits: Negotiation, coordination between people, intake.
- wrong for: Anything a form does in two taps.
- needs: Two or more real people exchanging messages.
- study: [Poke](https://poke.com/): an assistant that lives inside existing message threads and has no app screen of its own
- trap: It looks like every AI product, and a scripted chat claims intelligence it lacks. Use it only for messages between people. Test: name the person who wrote each turn.

## A27 Sentence as the interface
- group: language
- ai: rare
- principle: The whole configuration is one sentence in plain language, and its nouns are controls.
- phone: One sentence at 34 to 44 px fills 50 to 70% of the height. Three to five words are live, marked by color or underline weight. Tapping one opens its choices in the lower third while the sentence stays in view. Reading it aloud is the confirmation.
- desktop: The sentence at about 64 px, with choices opening directly under the word.
- suits: Standing orders, rules, alerts, repeat payments.
- wrong for: More than about six variables.
- needs: 3 to 6 variables that fit one grammatical sentence.
- study: [IFTTT](https://ifttt.ai/): each automation is named by one sentence, such as "Notify me when a new Android screenshot is taken"
- trap: Grammar breaks with plurals, zero and other languages. Write out every variant. Test: read the sentence aloud for the smallest and largest value of each word.

## A28 Sheet over live camera or media
- group: language
- ai: rare
- principle: The world is the background, and the interface is a thin layer that names it.
- phone: Camera or live picture edge to edge. One frame or target. One capture control at the bottom center, 72 px. The result attaches to the thing in view, then a sheet rises with what you can do next. Before permission is granted, a bundled still works the same way.
- desktop: File drop or webcam at left, results at right.
- suits: Scanning, identification, condition reports, splitting a bill from a photo.
- wrong for: Private or low-light settings.
- needs: Camera permission inside the host app (check first, a cross-origin frame needs `allow="camera"`), and recognition that runs on the phone. Without both, use file upload.
- study: [Halide](https://halide.cam/): a one-handed camera with swipe up and down for exposure, left and right for focus; [2025 Apple Design Awards](https://www.apple.com/newsroom/2025/06/apple-unveils-winners-and-finalists-of-the-2025-apple-design-awards/): CapWords, which turns photos of everyday objects into language lessons
- trap: The host refuses the camera and the first screen is dead. Test: deny permission and complete the main task with the bundled still.

## A29 Audio first
- group: language
- ai: rare
- principle: Listening is the task, and the screen shows only what the ear needs.
- phone: Sound starts on the first tap, not before. One large control. A visual that follows the actual signal. Text limited to what is playing and what is next.
- desktop: The same control, plus the queue as its own column and keyboard control.
- suits: Quiz music rounds, guided tasks, language practice, radio.
- wrong for: Noisy venues, silent settings.
- needs: Audio the build may ship (synthesized, recorded for it, or openly licensed), and captions for all of it.
- study: [Radio Garden](https://radio.garden/): you find live radio by rotating a globe; [Endel](https://endel.io/): soundscapes generated on the device from time of day, weather and heart rate
- trap: Webviews block sound before a tap, and playback with the screen locked is not verified in the host. Captions and a silent mode are required. Test: finish the task muted.

## A30 Command line
- group: language
- ai: rising
- principle: Typing a short command is faster than any menu.
- phone: One input fixed above the keyboard, with completions as you type. Results appear above it, newest at the bottom, in a proportional face unless the output is code. The three most likely commands are tappable words.
- desktop: Full keyboard use. A shortcut opens the input from anywhere, and results use the full width.
- suits: Developers, repeat ordering by code, admin tools.
- wrong for: First-time consumers.
- needs: At least 5 real commands that repeat users would learn.
- study: [Raycast](https://www.raycast.com/): a launcher driven from the keyboard, with aliases and hotkeys for common commands
- trap: Terminal costume: black ground, green monospaced type, a fake prompt. Test: time the main task typed and tapped. If typing is not faster, this direction fails its trap.

## A31 Full-bleed type as image
- group: surface
- ai: rising
- principle: The one live word or number is so large that it is the picture.
- phone: A word or value cropped by the edges, 50% of the height or more. Its weight, width or fill responds to the data. A second level at 17 px carries the detail. The control is the word itself.
- desktop: The word spans the full width and re-fits on resize.
- suits: Yes or no status, countdowns, a single availability answer.
- wrong for: Long or translated text.
- needs: One answer of 1 to 5 characters or one short word, and a font that holds up at 300 px.
- study: none confirmed
- trap: A heavy condensed headline on near-black with one bright button is a retired look here. Use another width class or a light ground. Test: change the data. If the word's form stays the same, it is only a headline.

## A32 Poster with a live edge
- group: surface
- ai: rare
- principle: One composition announces one event, and its lowest band is the action.
- phone: A full-height poster in which date, place and title are arranged as image and type together. The bottom 88 px is the action (join, reserve, count me in), and using it changes the poster, for example by adding your name.
- desktop: The poster keeps its proportions. The guest list or detail takes the remaining width.
- suits: Parties, gigs, single events, fundraisers.
- wrong for: Ongoing tools.
- needs: One event with a date, a place and people who respond.
- study: [Partiful](https://partiful.com/): one link per event that holds the invitation, the replies and the guest updates
- trap: A torn or perforated edge makes it a paper object, a retired look. The edge is live because it works. Test: act once and compare screenshots. The poster itself must differ.

## A33 Magazine cover and contents
- group: surface
- ai: default
- principle: An editor has chosen what matters now, and the rest is a contents list.
- phone: One lead image cropped hard, with the headline placed by the image's own composition. Four contents lines below, each with a different treatment by importance. The choice changes daily or weekly.
- desktop: Cover left, contents right.
- suits: Real publications, seasonal menus, curated guides.
- wrong for: Utilities.
- needs: Someone who edits it, at least five pieces of real content, and a strong image for the lead.
- study: [The Public Domain Review](https://publicdomainreview.org/): one lead essay with a full summary, then essays and collections listed below
- trap: The closest entry to both retired looks: serif masthead on cream, and headline over a dark photo. Leave out issue numbers and masthead metadata, and use a colored or white ground. Test: remove the lead choice. If nothing changes weekly, it is not a magazine.

## A34 Spatial canvas
- group: surface
- ai: rare
- principle: Position means something, and the user places things.
- phone: A pannable surface shows 5 to 9 items at a readable zoom, already arranged. Drag moves an item, and nearness groups items. One add control in the corner. A "fit all" button. Text stays at 14 px or larger at default zoom.
- desktop: The same surface with more in view and multi-select.
- suits: Seating plans, sorting, planning together, allocation.
- wrong for: Linear tasks, one-handed use.
- needs: A meaning for nearness or position that the product acts on.
- study: [Kinopio](https://kinopio.club/): tap anywhere to add a card, drag a connector to relate two, and group them in boxes
- trap: People get lost, and dot-grid backgrounds are an AI habit. Limit the pan area and use a plain ground. Give a list view of the same items. Test: move one item and name what the product changed.

## A35 Game HUD
- group: surface
- ai: rare
- principle: The scene is the work, and status lives at the edges.
- phone: The center 70% is the play area. Corners hold at most three readings (turn, score, time). Actions sit in an arc within thumb reach at the lower right. Feedback happens at the point of touch.
- desktop: Corner readings stay at the corners of the play area, not of the window. The free width shows the other players.
- suits: Live quizzes, chores, practice, group challenges.
- wrong for: Money at risk, health.
- needs: A task that is played or practiced, with a true turn, score or time.
- study: [Finch](https://finchcare.com/): you take care of a pet by taking care of yourself, so the scene and the task are the same thing
- trap: Points and streaks nobody asked for. Test: each reading in a corner changes what the player does next, or it goes.

## A36 Hardware faceplate
- group: surface
- ai: rising
- principle: A fixed set of physical-feeling controls, always in the same place, each doing one thing.
- phone: The screen divides into a display zone (top 35%) and a control zone. Six to nine controls of clearly different kinds: a slider, a dial, a two-state switch. No scrolling and no menus. Each control clicks, moves and changes the display.
- desktop: The faceplate is recomposed wide, never stretched. Controls gain keyboard keys.
- suits: Timers, mixers, converters, calculators, sound tools.
- wrong for: Content, lists, more than nine functions.
- needs: 6 to 9 functions that are all used, each with a visible effect.
- study: [Playdate](https://play.date/): a handheld with clicky buttons and a crank that works as an analog control
- trap: The cream and orange instrument look is worn out, and cream is a retired ground. Take the colors from somewhere else. Test: every control moves something in the display.

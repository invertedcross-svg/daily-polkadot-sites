# Stage 4: build

Time: most of the day. You build the rest of the product inside the system the first screen fixed.

## Before writing code

Open what applies, and only that:

| If the product | Read |
|---|---|
| (always) | `recipe/ref/engineering.md`, `starter/README.md` |
| signs, pays or stores a file (nearly every product) | `recipe/ref/signed-in.md`: three failures that every new person hit, and the rules that stop them |
| has a contract or moves money | `recipe/ref/contracts.md` |
| (always: every product has a chat room) | `recipe/ref/chat-worker.md` |
| uses a capability you have not used before | its row in `recipe/ref/stack.md`, then `recipe/ref/known-facts.md` |
| uses photos or archive images | `design/assets.md` |
| moves (every motion value except `instant`) | `design/motion.md` |

## Order of work

1. **Finish the domain.** Stage 3 wrote the one rule the first screen needs. Now every rule the product promises, as pure functions in `src/domain/` with a property test for each promise. No new screens yet.
2. **Chain.** Contract (if any) with its Foundry tests, then the adapter calls in `src/chain/`. Every call exists in the fake too, so the sample and the tests run the same paths. The fake is always signed in and always has money, so each call that writes also gets the late-account, no-credit and refused-file tests in `recipe/ref/signed-in.md`. When the contract's tests pass, deploy it (`recipe/ref/contracts.md`, "Deploy it") and `git pull`: the workflow commits its address to your branch, and the preview in stage 6 needs it.
3. **Screens, one at a time, in the order a person meets them.** For each: build it, add its state to `quality.json`, and look at its screenshot before starting the next. Each screen keeps the contract: same type sizes, same radii, same palette jobs, same motion sentence.
4. **The core moment.** The one action the product exists for gets the one designed motion sequence (`design/motion.md`). Give it its own state in `quality.json` with `"motion": true` and, when a tap sets it off, the tap as its last entry in `clicks`: CI films six frames from that tap.
5. **Chat.** The room, its messages and its buttons, so the core action can be finished without opening the page. The worker's messages use the contract's voice. Then write the chat's sample: `src/worker/transcript.ts` plays the scenario through the real bot on the fake chain and writes what each side says, with the buttons, to the file named in its first argument; `package.json` runs it as `chat-sample`. The checks put it in `.quality/chat-transcript.md`. It is the only way you, the reader and the reviewers can read the chat as a conversation before someone holds a phone, and it is labeled as played on the sample. Keep the starter's frame, which needs no Node types. Press every button the chat offers at least once, leave the status line out (it is for whoever is debugging), then read the result as the person would: a menu that comes back after every message, an answer the chat does not understand, or an offer that makes no sense right after what was just done is a fault. The first transcript written this way found two.
6. **Edges.** Each of these is designed: empty, loading, an error the person can recover from, a broken or old link, a passed deadline, a slow network. Three of them must be states in `quality.json`, found by a part of their name between hyphens: one with `empty` (or `blank`, `none`, `new`), one with `error` (or `failed`, `refused`, `declined`, `offline`, `slow`), one with `broken` (or `missing`, `expired`, `old`, `late`, `closed`, `past`). For example `list-empty`, `pay-declined`, `link-expired`. Every sheet and dialog also gets a state (open it with `clicks`), or nobody ever sees its words: stage 5 lists the lines no state shows. Every error state keeps a control that does the next step, such as a retry that works: a message beside a disabled button is not designed. The empty state is a first screen: inside the Polkadot app a new person opens on it, not on the sample. It says what the product is for, gives the one reason to use it, and its first control works. No screen offers less offline than it does online without saying so.
7. **The dealt medium, in full.** Build its fallback and its test hook as its entry in `design/mediums.md` says. Stay inside its byte budget: engines over 30 kB load after first paint.

## Rules for every screen

- **One job per screen.** If a screen has two primary actions, split it or demote one.
- **No block of heading, paragraph and picture repeated down the page.** A screen is a tool or a list of the person's own things. When a state is taller than 2.5 phone screens and is not mostly their data, cut it.
- **Words come last.** Use labels while building. Stage 5 writes the copy. Do not write helper text, subheads or explanations now: they are the hardest thing to remove later.
- **Chain words stay on the review step.** Before anything is signed, one review step says in plain words what will happen, what it costs and whether it can be undone. "Paseo", "contract" and "account" appear there and nowhere else.
- **The chat and the reminder live in the main flow.** Offer each app surface at the moment it helps (after the first log: "next time, text it"; after the first week: the reminder), not as a row on a settings page. A reviewer scored "lives in the app" 3 for a chat button under More.
- **Dates and times are the product's own.** The browser's date and time fields draw in the device's format (30/11/2026, 14:30) beside the product's "Nov 30" and "2:30 pm", and fail tell K19. Choose a day from what the screen already draws (its squares, a strip of days) and a time from a short row of times.
- **Off looks off.** A control that cannot be used now, or is waiting on a send, has a look of its own: lighter ink and a lighter or dashed edge (tell K20). A row keeps all its items in every state and draws the unavailable one as off, so nothing jumps and nothing leaves a hole. A label keeps 8 px to its button's edge (tell K21).
- **A phone screen has no hole in it.** Content at the top, buttons pinned to the bottom and a third of the screen empty between them fails tell L19. Enlarge the thing the screen is about until it meets the controls.
- **Desktop is composed, on every screen.** The thing a screen is about (the grid, the day, the picture) sits beside its controls. A phone column with the other half empty fails tell L18.
- **Touch.** Targets 44 px or more. The primary action sits in the lower 40% of the screen or on the object itself. The page works at 200% text size: set sizes in `rem`. The check opens every state at 360 px wide and at 200% text, fails what runs past the edge, and saves `narrow-<state>.jpg` and `text200-<state>.jpg`. It also fails a field too narrow for what is in it and words drawn over a control. Thumb reach is judged by the critic, not measured.
- **Safe areas.** `viewport-fit=cover` is set in the starter. Pad fixed and edge-to-edge parts with `env(safe-area-inset-*)`.
- **Anything spatial has a plain twin.** A map, plan, dial or canvas also offers the same data as a list, for screen readers and small tasks.
- **Keyboard and screen reader.** Every control reachable and named. Focus styles designed in the look. `recipe/ref/engineering.md` has the full list.

## Each push

1. Push. Wait for "Quality checks", both its jobs: `app` and, when there is a contract, `contracts`. Run `node tools/recipe/shots.mjs apps/<dir>`.
2. Look at every new screenshot, phone then desktop.
3. Read `.quality/report.md` (overflow, console errors, accessibility) and `.quality/lint/*.md`.
4. Fix, then push again. Do not stack three features on a red run.

## Exit check

`node tools/recipe/check.mjs apps/<dir> build`

It checks: the last CI report has no overflow, console error or serious accessibility finding in any state; the contract tests passed; `quality.json` has five or more states, with one each for empty, error, and broken or late, and a `motion` state; the starter's EXAMPLE files are gone; every capability, stack area and depth item claimed in `site.json` is found in the code (`recipe/ref/stack.md`); the sample uses the scenario's names and no `Math.random`; `type` and `sameness` are clear on every state; no state is taller than its budget.

Finding the code is all this check can do. Whether the stack is used deeply, or only touched, is the product reviewer's call in stage 6.

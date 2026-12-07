# Daily recipe

Every morning one new app ships to the Paseo testnet bulletin chain and is announced with its link. The bar is simple and absolute: **every app must be beautiful, fully functional and top of the line**, the kind of thing a design-led product studio would be proud to put its name on. If a choice is between shipping on time and shipping something mediocre, make the app smaller, never worse.

Follow every section in order. Each section ends with checks; do not move on until every check passes. When this file says "must", there is no judgement call.

Reference implementation: `apps/2026-12-06-settle-tab` (read its `DESIGN.md` and `src/` before starting). Copy its tooling, never its look.

---

## 1. Pick the idea (15 minutes)

1. Read the README table. Never repeat an idea, a category two days running, or a look.
2. Rotate categories: finance, social, games, productivity, community and governance, learning, creativity, health and habits, travel, local life.
3. The idea must:
   - solve one real, specific problem a person has today, stated in one sentence a non-crypto person understands;
   - need the Polkadot app for something real: the person's product account, signing (transfers, remarks, batches), balances, or another host feature. A decorative wallet button does not count;
   - work as a static site: no server of ours. State lives in the URL, in the host's local storage, or on chain;
   - be finishable to a polished standard today. Cut scope, never quality.
4. Write the one-sentence pitch and the single core action (for example "pay my share").

Checks: idea not in README; category differs from yesterday's; core action uses the host; static-only.

## 2. Research (30 to 45 minutes, non-negotiable)

Search the web and read the pages themselves, not snippets. Cover all of:

1. **The category:** two or more design critiques or case studies of the best products doing this job (for example for habits: Streaks, Finch; for polls: Doodle, Slido). What do they make effortless? What do people complain about?
2. **Platform guidance:** the relevant parts of Apple's Human Interface Guidelines and Material Design for the controls you will use (sheets, lists, forms, buttons).
3. **Money and signing** (whenever anything is signed): how good wallets and fintech apps present a transaction before approval, show progress and handle failure. Ledger's transaction design guidelines and Wise/Revolut-style confirmation flows are the baseline.
4. **Visual inspiration:** at least three references for the look you are considering (type specimens, studios' sites, editorial design, posters). Name what you are taking from each.
5. **Accessibility** for any unusual control (games, drag, canvas): the WAI-ARIA pattern for it.

Record each finding with its source link in `DESIGN.md`. At least six sources; each finding must say what you will do because of it.

Checks: six or more sources with links; each tied to a concrete decision.

## 3. Design brief (`apps/<dir>/DESIGN.md`)

Use these headings, all filled in:

- **Who and what:** the person, the moment they use it, the one job, the emotional tone in three words.
- **Screens and their one job:** every screen or section, each with one sentence.
- **Key flows:** step by step, including first run, the core action, and recovery from every error.
- **Research findings used:** finding, source link, decision.
- **Visual identity:** type pairing, palette for light and dark with hex values, layout idea, iconography and illustration approach, motion style, and a name for the look.
- **Critique log:** added in section 7.

### Visual identity rules
- A distinct look every day. Compare with the README Look column: no reused font family, no reused primary colour, no reused layout idea. Range across editorial, Swiss, brutalist, playful, calm, retro, technical, luxurious, hand-made, game-like.
- **Never use the Unbounded font**, in any site, for any role (display, body or icon). This is the owner's rule, not a judgement call.
- Typography: one display face with character plus one workhorse (or a mono for numbers). Self-host with `@fontsource/*` packages, import only the weights used. A type scale of at most six sizes. Body text 16px minimum. Amounts and codes use tabular figures.
- Colour: define every colour as a CSS custom property on `:root`; a full dark theme under `@media (prefers-color-scheme: dark)`; text contrast at least 4.5:1 (3:1 for large text and UI borders) in both themes. Check with a contrast calculation, not by eye. Status colours: success green, danger red, never colour alone (add a word or icon).
- Spacing: a 4px-based scale (4, 8, 12, 16, 24, 32, 48). No arbitrary values.
- Shape and depth: one radius family and one shadow style, used consistently.
- Icons: inline SVG drawn for this app or a single consistent set bundled locally; no emoji as UI icons.
- Motion: purposeful (state change, arrival, success), 150 to 400ms, ease-out; all off under `prefers-reduced-motion`.

Checks: all headings filled; look differs from every previous row; no Unbounded anywhere (`grep -ri unbounded apps/<dir>` finds nothing outside `node_modules`); palette contrast verified in both themes.

## 4. Build

1. Copy `apps/2026-12-06-settle-tab` to `apps/<YYYY-MM-DD>-<slug>`. Keep `package.json` pins, `tsconfig.json`, `vite.config.ts`. Delete its `index.html` body, `src/style.css`, copy and logic, then write the new app. Rename the package.
2. dotNS name: `<slug>-<mon><dd>.paseo`, lowercase letters, digits and hyphens, the part before the final two digits at least 9 characters, ending in exactly two digits (for example `settle-tab-dec06.paseo`). This shape needs no personhood.
3. `site.json`: `name`, `displayName`, `description` (one plain sentence).
4. `polkadot-app-deploy.config.ts`: same `domain`, `displayName`, `description`, `icon: { path: "./icon.png", format: "png" }`, `executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 0] }]`.
5. Icon: design it to match the look. 256 by 256 PNG. Draw it as SVG and rasterise, or use `python3 tools/make-icon.py apps/<dir>/icon.png <hex> <slug>` only as a fallback.
6. Code structure: `src/main.ts` (wiring and events), pure logic in its own module(s) with no DOM, `src/style.css`. TypeScript strict, no `any` except where a library forces it.

### Polkadot app integration (must)
- `const manager = new SignerManager({ ss58Prefix: 0, dappName: "<slug>", hostTimeout: 6000, maxRetries: 1 })`, then `await manager.connect()`.
- Product account: `await manager.getProductAccount(site.name, 0)`; sign with `account.getSigner()` via `submitAndWatch` (one call) or `batchSubmitAndWatch(calls, chain.assetHub, signer, { mode: "batch_all" })` (several).
- Chains: `createChainClient({ chains: { assetHub: paseo_asset_hub } })` with only the chains used. Never `getChainAPI` (it bundles every network and bloats the upload).
- PAS has 10 decimals. Do all money maths in `bigint` planck; never floats.
- Outside the Polkadot app the page must still load fully, explain in one calm line that actions need the Polkadot app, and keep everything else usable.
- Show the connection state in a small status chip: looking, connected (with balance where relevant), browser-only, or error.

### Transaction UX (must, whenever anything is signed)
- Before the approval prompt, a review sheet: an intent line ("Review payment · Paseo Asset Hub"), From (the product account), each recipient with name and shortened address, each amount, the total, a note that a network fee applies and that payments can't be undone. Cancel always visible.
- During: "Approve in the Polkadot app", then "Sending to Paseo…", then "Included in a block…". Disable the action while busy.
- After success: plain words with amount and recipient ("Paid 14.17 PAS to Ana") and block number; update all affected UI.
- After failure: say nothing was sent (if true), the reason in plain words, and how to try again.

### UX states (must, for every screen)
- First run: an inviting empty state that explains the app in three short steps, with a one-tap sample or demo.
- Loading: skeletons or a calm message; never a blank region.
- Validation: inline, next to the field, as the person types where useful (addresses), in plain words.
- Errors: what happened, what it means, what to do.
- Success: a moment of delight (subtle motion), then the updated state.
- Destructive actions: confirm, or offer undo.

### Copy
- Plain, warm, specific. Sentence case. No jargon ("product account" is fine in the review sheet only; elsewhere "your account"). No exclamation marks except in celebrations. Every button label starts with a verb.

### Layout and responsiveness (must)
- Mobile first at 360 to 430px wide, then 768px and 1280px. 16px minimum side gutters, safe-area insets, no horizontal scroll at any width.
- Touch targets at least 44 by 44px. Primary action reachable by thumb on phones.
- Desktop must feel designed, not stretched: constrained reading width, a composition that uses the space.

### Use of space on phone and desktop (must)
Every site gets two deliberately designed layouts, not one layout that stretches or shrinks.
- **Plan both in DESIGN.md first.** Under a "Layouts" heading, sketch in words what sits where at phone width (360 to 500px) and at desktop width (1280px and up), and why. Name what is primary at each size.
- **Phone:** one column, the main content and main action in the first screen, nothing important below a long scroll of secondary material. Dense but calm: group related controls, no lone controls on full-width rows when they could share a row, no decorative blocks that push the content down. Leave room at the bottom for the host's bar.
- **Desktop (960px and up):** use the width with a real composition, such as content plus a sticky side rail for actions, a two or three column grid, or a split view of list and detail. A single narrow column floating in empty space fails. Keep text lines at 45 to 75 characters by limiting column width, not the whole page. Cap the page at about 1100 to 1280px and centre it.
- **Between sizes (720 to 959px):** a wider single column or a two column grid; check it does not look like a stretched phone.
- **Host chrome:** on desktop paseo.li floats its bar over the top centre of the page, so leave about 88px at the top. Make a side rail sticky only when it fits the viewport height (for example `@media (min-height: 820px)`), never with its own inner scrollbar. On phones its bar sits at the bottom.
- **Use CSS grid with `minmax(0, 1fr)` tracks** and switch layouts with media or container queries. Never let a fixed-width element set the page width.
- **Checks:** screenshots of the live page at 500px and at 1280px wide, empty and filled (sample loaded), both in the critique log. At 1280px, the eye should not see a large unused band beside a narrow column; at 500px, the main action should be reachable without hunting. If either fails, redesign that layout before reporting.

### Accessibility (must)
- Semantic HTML: landmarks, headings in order, real `<button>`, `<label>` for every field, `<dialog>` for sheets.
- Visible focus style; everything works with a keyboard; focus moves into and out of dialogs correctly.
- `aria-live` for status messages; `aria-label` for icon-only buttons.
- Contrast as in section 3.

### Performance (must)
- No runtime requests to third-party hosts (fonts, images, analytics). Everything bundled.
- Total `dist/` under 2 MB where possible; report it if bigger.
- First paint must not wait on the chain or the host.

Checks: `npm install` and `npm run build` succeed with zero TypeScript errors; `npx -y @parity/polkadot-app-deploy@0.24.0 product validate polkadot-app-deploy.config.ts` passes; pure logic tested with a quick script (`node --experimental-strip-types`) covering normal and edge cases (zero, one person, rounding, large numbers).

## 5. Self-review against this checklist

Go through every "must" in section 4 and tick it in the critique log. Anything not met gets fixed now.

## 6. Ship

1. Add the row to the README table (Date, App, What it does, Look, Link).
2. Commit `package-lock.json`, never `node_modules` or `dist`. Commit message: what the app is in one line.
3. Push to `main`. The "Deploy site to Paseo" workflow builds and deploys the newest changed app and checks the gateway answers HTTP 200.
4. Wait for the run for your commit. If it fails, read the job log, fix, push again; at most three attempts, then report exactly what failed.

## 7. Critique pass on the live site (must)

1. Open `https://<label>.paseo.li` in a real browser (a local Playwright browser if one is available, otherwise the session's browser tool). Take screenshots at 500px and 1280px wide, empty and with sample data, in light and, if the browser allows, dark.
2. Review them as a demanding design lead: hierarchy, alignment, spacing rhythm, type quality, colour, empty and filled states (load the sample), every state you can reach outside the host.
3. Write what you found and changed in the critique log in `DESIGN.md`. Fix everything that falls short, bump `appVersion`, push, wait for the redeploy, and look again.

Checks: no visual defect remains that you would point out in someone else's work, and both layouts pass the use-of-space checks in section 4.

## 8. Report

Post one short message: the app's name, what it does in one sentence, the link, and the look's name. Mention anything you could not verify (for example signing inside the Polkadot app itself).

---

### Known facts
- Deploys run on GitHub because the Claude cloud computer cannot reach Paseo servers. Build and validate locally; deploy only through the workflow.
- Names are registered by the deploy tool's shared testnet account unless someone signs in with the Polkadot app.
- The deploy tool may warn that DotNS is newer than the version it checked; that warning has been harmless so far.

### Lessons from live reviews (apply every day)
- Add `[hidden] { display: none !important; }` to the stylesheet. Any `display` rule on a button otherwise beats the `hidden` attribute, and controls that should be hidden show up.
- Give every grid column `minmax(0, 1fr)` and every input `width: 100%; min-width: 0`. A bare `1fr` lets a number input's natural width push the page sideways on a phone.
- Never ask for the payment permission on load. Build `SignerManager` with `createProvider` returning `new HostProvider({ ..., requestChainSubmitPermission: false })` (and `new DevProvider(...)` for "dev"), then call `requestPermission({ tag: "ChainSubmit", value: undefined })` from `@parity/product-sdk-host` right before the first signature.
- When the host connects but shares no account, tell the visitor to use "Sign in with Polkadot" at the top right of the page. Don't just say no account was shared.
- Review at `https://<label>.paseo.li`, inside the host frame, at 500px and about 1280px wide, because that is what visitors see.
- After a redeploy, paseo.li first shows the cached old version with a "New version available" banner. Press its Reload before judging the new build.

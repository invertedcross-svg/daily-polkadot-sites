# Daily recipe

Goal: one new, genuinely useful small app per day that makes sense on Polkadot and uses the Polkadot app host (TrUAPI) through Parity's product SDK. Never repeat an idea already in the README table. Rotate across finance, social, games, tools, community, learning.

## Design bar

Every site must look and feel like its own world-class product, not a variation of yesterday's. Design, UI and UX get as much effort as the code, every day.

Before writing any UI code:

1. **Research for this specific app.** Search the web for design and UX best practices for this kind of product (for example: bill splitting, habit tracking, voting, a puzzle game). Read at least four strong sources: respected design writing, platform guidelines (Apple HIG, Material), and two or three of the best-designed real products in the category. Note what they get right about flow, information hierarchy, empty states, feedback and trust. For anything that moves money or signs, research how good wallets and fintech apps confirm, show progress and recover from errors.
2. **Write a design brief** in `apps/<dir>/DESIGN.md` before building: who it is for, the one job of each screen, the emotional tone, the key flows step by step, and the specific findings from the research with their source links.
3. **Pick a distinct visual identity** and record it in the brief and the README table's Look column: a type pairing, a palette (light and dark), a layout idea, an iconography and illustration approach, and a motion style. Check the README table and don't reuse a previous day's fonts, palette or layout. Range widely: editorial, brutalist, playful, calm, retro, technical, luxurious, hand-made.
4. **Self-host all assets.** Bundle fonts (for example with `@fontsource/*` packages) and images in the build; load nothing from third-party CDNs at runtime.

While building and before pushing:

- Mobile first, then make it great on desktop too. 16px minimum gutters, no sideways scroll, 44px touch targets.
- Design every state: first-run and empty, loading, success, error, and outside the Polkadot app (read-only with a clear note).
- Transaction UX: say what will be signed and what it costs before the approve prompt, show progress, and show a clear result with a way out of errors.
- Accessibility: WCAG 2.2 AA contrast in both themes, real labels, visible focus, keyboard use, `prefers-reduced-motion` respected.
- Micro-interactions and polish: considered spacing scale, type scale, transitions, and copy written in plain, friendly words.
- **Critique pass:** build, then take screenshots at 390px and 1280px wide in light and dark (Playwright or a headless browser, if one is available), review them against the brief like a demanding design lead, and fix what falls short. Note the changes at the end of `DESIGN.md`.

## Steps

1. Pick an idea not in the README table. It must work as a static site and use the host for something real: a product account and signing (transfers, remarks, batches), balances, statement store, or similar.
2. Do the research, design brief and identity steps in "Design bar" above.
3. Copy `apps/2026-12-06-settle-tab` to `apps/<YYYY-MM-DD>-<slug>` for its tooling only (package.json, tsconfig, vite.config.ts, the host and chain wiring in src/main.ts). Replace all of its markup, styles and copy with the new design. Keep the same pinned package versions unless a build needs a change.
4. Choose the dotNS name: `<slug>-<mon><dd>.paseo`, all lowercase, base before the two digits at least 9 characters, ending in exactly two digits (for example `settle-tab-dec06.paseo`). Names of that shape need no personhood on Paseo.
5. Write `site.json` (name, displayName, description) and `polkadot-app-deploy.config.ts` (same domain, icon `./icon.png`, app executable `./dist`). Make the icon with `python3 tools/make-icon.py apps/<dir>/icon.png <hexcolor> <slug>`.
6. Host integration: `new SignerManager({ ss58Prefix: 0, dappName })`, `connect()`, then `getProductAccount(site.name, 0)`; sign with `account.getSigner()` through `submitAndWatch` / `batchSubmitAndWatch`. Connect to chains with `createChainClient({ chains: { assetHub: paseo_asset_hub } })` (only the chains used, to keep the upload small). The page must still work, read-only, outside the Polkadot app.
7. Mobile first: 16px gutters, no sideways scroll, light and dark colours.
8. `npm install`, `npm run build` must pass, and `npx -y @parity/polkadot-app-deploy@0.24.0 product validate polkadot-app-deploy.config.ts` must pass.
9. Run the critique pass in "Design bar". Add the row to the README table, with its Look, commit `package-lock.json` (not node_modules or dist), push to main.
10. Wait for the "Deploy site to Paseo" Actions run for that commit. On success, post the link. On failure, read the job log, fix, push again (at most two fixes), then report what failed.

# Daily recipe

Goal: one new, genuinely useful small app per day that makes sense on Polkadot and uses the Polkadot app host (TrUAPI) through Parity's product SDK. Never repeat an idea already in the README table. Rotate across finance, social, games, tools, community, learning.

## Steps

1. Pick an idea not in the README table. It must work as a static site and use the host for something real: a product account and signing (transfers, remarks, batches), balances, statement store, or similar.
2. Copy `apps/2026-12-06-settle-tab` to `apps/<YYYY-MM-DD>-<slug>` as the starting point (package.json, tsconfig, vite.config.ts, index.html, src/). Keep the same pinned package versions unless a build needs a change.
3. Choose the dotNS name: `<slug>-<mon><dd>.paseo`, all lowercase, base before the two digits at least 9 characters, ending in exactly two digits (for example `settle-tab-dec06.paseo`). Names of that shape need no personhood on Paseo.
4. Write `site.json` (name, displayName, description) and `polkadot-app-deploy.config.ts` (same domain, icon `./icon.png`, app executable `./dist`). Make the icon with `python3 tools/make-icon.py apps/<dir>/icon.png <hexcolor> <slug>`.
5. Host integration: `new SignerManager({ ss58Prefix: 0, dappName })`, `connect()`, then `getProductAccount(site.name, 0)`; sign with `account.getSigner()` through `submitAndWatch` / `batchSubmitAndWatch`. Connect to chains with `createChainClient({ chains: { assetHub: paseo_asset_hub } })` (only the chains used, to keep the upload small). The page must still work, read-only, outside the Polkadot app.
6. Mobile first: 16px gutters, no sideways scroll, light and dark colours.
7. `npm install`, `npm run build` must pass, and `npx -y @parity/polkadot-app-deploy@0.24.0 product validate polkadot-app-deploy.config.ts` must pass.
8. Add the row to the README table, commit `package-lock.json` (not node_modules or dist), push to main.
9. Wait for the "Deploy site to Paseo" Actions run for that commit. On success, post the link. On failure, read the job log, fix, push again (at most two fixes), then report what failed.

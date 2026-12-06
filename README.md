# Daily Polkadot sites

A new small app every morning, built for the Polkadot app (TrUAPI host) and published on the Paseo testnet bulletin chain. Each app lives in `apps/<date>-<slug>/`; pushing one runs `.github/workflows/deploy.yml`, which builds it and deploys it with Parity's `polkadot-app-deploy` to `https://<name>.paseo.li`.

How each day's app is made is in [RECIPE.md](RECIPE.md).

## Sites so far

| Date | App | What it does | Look | Link |
|---|---|---|---|---|
| 2026-12-06 | Settle Tab | Split a shared bill, compute the fewest payments, pay your share in PAS from the Polkadot app | System font, Polkadot pink on warm off-white, single column of cards (made before the design bar) | https://settle-tab-dec06.paseo.li |

# Daily Polkadot sites

A new small app every morning, built for the Polkadot app (TrUAPI host) and published on the Paseo testnet bulletin chain. Each app lives in `apps/<date>-<slug>/`; pushing one runs `.github/workflows/deploy.yml`, which builds it and deploys it with Parity's `polkadot-app-deploy` to `https://<name>.paseo.li`.

How each day's app is made is in [RECIPE.md](RECIPE.md). When an app needs a smart contract, its Solidity lives in `apps/<date>-<slug>/contracts/` and `.github/workflows/contracts.yml` compiles it and deploys it to Paseo Asset Hub (see `tools/contracts`).

## Sites so far

| Date | App | What it does | Look | Link |
|---|---|---|---|---|
| 2026-12-06 | Settle Tab | Split a shared bill, compute the fewest payments, pay your share in PAS from the Polkadot app | Receipt: Instrument Serif and IBM Plex Mono on till-paper cream, torn-edge receipt, PAID stamp | https://settle-tab-dec06.paseo.li |
| 2026-12-07 | Witness Mark | Prove a file existed today without sharing it: fingerprint it on your device, seal the fingerprint on Paseo, keep a certificate anyone can check | Intaglio: Bodoni Moda and JetBrains Mono, security-print certificate with a guilloché rosette drawn from each fingerprint, ultramarine on cool paper | https://witness-mark-dec07.paseo.li |
| 2026-12-08 | Show of Hands | Settle a group decision: ask one question, share the link, everyone raises one hand from the Polkadot app; a ShowOfHands contract on Paseo keeps one hand per account and closes polls on time | Town Hall Placard: Big Shoulders Display and Public Sans, heavy-bordered placard with a hard offset shadow, signal orange result bars, marker-yellow "your hand" tag | https://show-of-hands-dec08.paseo.li |
| 2026-12-09 | Habit Pact | Keep a small daily habit with friends: start a pact, share the link, everyone stitches each day from the Polkadot app; a HabitPact contract on Paseo allows one mark per person per day and no filling in missed days | Sampler: Fraunces and Work Sans on linen, each kept day a cross stitch in the member's own thread colour, madder red running-stitch borders | https://habit-pact-dec09.paseo.li |
| 2026-12-10 | Square Off | Play a slow game of dots and boxes with two to four friends: start a board, share the link, take turns from the Polkadot app; a SquareOff contract on Paseo keeps the board, the turn order and a turn clock, and you can practise against a local opponent anywhere | Graph Pad: Bricolage Grotesque and DM Mono on pale green engineering paper, ink-black lines, each player's boxes hatched in their own fountain-pen ink | https://square-off-dec10.paseo.li |
| 2026-12-11 | Who Has It | Lend things to neighbours and always know who has them: start a shelf, share the link, check things out and in from the Polkadot app; a WhoHasIt contract on Paseo keeps each thing's owner, holder and due date | Circulation Desk: Zilla Slab and Libre Franklin, cream index cards with blue rules and a red header line on a steel-grey desk, violet rubber date stamps | https://who-has-it-dec11.paseo.li |

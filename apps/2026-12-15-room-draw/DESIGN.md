# Room Draw: design

## The look: "Madori" (間取り図)
After the floor plans on Japanese estate-agent flyers: washi paper with a faint blueprint grid, heavy ink walls, a pastel tint per room, a thick poster face for names and prices, and an umber hanko stamp for each final price. Dark mode is a night blueprint. It shares no font, primary colour or layout idea with earlier sites.

- **Type:** Dela Gothic One (display: titles, room names, the person in each room) and Archivo variable (everything you read, tabular figures for every amount). Both OFL-1.1, self-hosted, latin subsets only.
- **Colour (OKLCH, `src/tokens.css`):** neutral washi paper and ink at hue 85/220, Shinbashi teal (hue 200) for actions and focus, umber (hue 55) for the seal and prices, eight room tints. Contrast is checked by axe in CI in both themes.
- **Space and shape:** 4px scale; radii 6/10/16; 3px walls; buttons sit on a 2px "printed" shadow that presses down.

## Research and the decisions it drove
Sources are in [`docs/research/room-draw.md`](../../docs/research/room-draw.md), section B.
1. **Splitwise "adjust" mode and Lightsplit's "allocated / total"** → bids start from an even split and every change rebalances the other rooms; the ribbon header always says the whole rent is placed.
2. **Doodle hidden polls and reminders** → the waiting room shows names and Sealed / Not yet, never numbers; the organiser sees exactly what everyone sees.
3. **Apple HIG sliders and steppers** → every divider is paired with a per-room stepper and an exact amount field.
4. **WAI-ARIA multi-thumb slider and spinbutton patterns** → dividers are `role="slider"` in fixed tab order with arrow, Page and Home/End keys and `aria-valuetext` naming both rooms; amount fields take arrow keys too.
5. **Apple HIG sheets and progress** → one review sheet at a time, always with Not now; determinate words for each transaction stage.
6. **Gal, Mash, Procaccia and Zick (2016)** → explain the guarantee with the person's own numbers: their room against every other room at its price.
7. **Lee et al. (CSCW 2019)** → people need a voice: anyone can object instead of signing, which stops the draw.
8. **Japanese floor-plan conventions and architectural line weights** → the plan grammar: heavy cut walls, windows on outer walls, door swings into the hall, labels inside rooms.
9. **Dela Gothic One and Archivo specimens** → poster voice for names and prices, a workhorse grotesque for the rest.
10. **Partiful critique** → no guilt copy when someone is slow; "Waiting for Mira", nothing more.

## Signature interaction: the plan becomes the result
The floor plan is the page's anchor from the first screen. While you bid, each room shows your amount for it and lights up as you edit it. When the last bid is revealed, the plan turns into the result: each person's name drops into their room and an umber hanko price stamp lands on it, one room after another (110ms apart; a single fade under reduced motion). Your room gets an umber outline. States: empty (rooms only), bidding (your amounts, focused room outlined), sealed, revealed (stamps), signed.

The second memorable piece is the **rent ribbon**: the whole rent as one bar cut into a band per room. Drag a divider and money moves between the two neighbouring rooms; the total can never be wrong. Each room also has a − / + stepper and an exact field, so the drag is never the only way.

## Layouts
- **Phone (360–500px):** title and progress steps; the plan (rooms wrap two by two); the action panel (what to do now, deadline, the editor); the result; who's in. The plan comes first so the room you're bidding on is in view, and the panel follows directly.
- **Desktop (1280px):** two columns. Left: the plan, the result and who's in. Right: the invite box and the action panel, sticky, so the editor and the plan are side by side while you bid.
- **Start a draw:** the form on the left and a live preview of the plan with the even split on the right (desktop); the preview follows the form on phones.

## Components and states
- **Buttons:** primary (teal), ghost, quiet, danger; rest, hover (lift), pressed (drop), focus ring, disabled, loading (spinner plus status words).
- **Review sheet:** a bottom sheet on phones, a centred dialog on desktop. Rows: what happens, amounts, storage deposit. Statuses: checking with Paseo, waiting for your approval, sending, in a block, done. On failure it stays open, says what happened and whether anything was sent, and offers Try again.
- **Draw page states:** loading skeleton (after 150ms, kept 300ms), not found, wrong key, can't reach Paseo (with Try again), invited, outside the app, bidding, sealed (with your private amounts), revealing, lost bid (sealed on another device), agreeing, signed, disputed, lapsed (host: more time or new round).
- **Who's in:** avatar, name, host and you badges, status (Joined, Bidding now, Sealed, Revealed, Signed), a green dot when someone is here now (statement store).

## Contract
`contracts/RoomDraw.sol`, deployed to Paseo Asset Hub at the address in `contracts/deployments.json`. 29 Foundry tests including two fuzz tests, plus an end-to-end smoke test after every deploy.

| Function | Who | What it can change |
|---|---|---|
| `create` | anyone (up to 40 draws per account) | a new draw with them as host |
| `join` | anyone holding a valid gate signature for their own address | adds them while rooms are free and bids are open |
| `leave` / `remove` | a member / the host | frees a place while bids are open (the host can't leave) |
| `rename` | a member | their own encrypted name |
| `updateMeta` | the host, before any bid is sealed | rooms and encrypted details |
| `extend` | the host, while bidding or after bidding lapsed | the closing time |
| `seal` | a member, while bidding | their own fingerprint (re-sealing allowed until the last bid is in) |
| `reveal` | a member, during reveal | their own bid, only if it hashes to their fingerprint |
| `agree` / `object` | a member, once all bids are revealed | their own signature; a mismatch or an objection marks the draw disputed |
| `reopen` | the host, after a dispute or a lapse | clears the round; everyone bids again |

**Attacks and how they're stopped**
- *Joining without the link:* `join` requires an EIP-191 signature by the draw's gate key over `keccak256("room-draw/v1/join", chainid, contract, id, who)`; the key exists only in the link. A signature copied from someone else's join names their address, so it fails for anyone else.
- *Peeking or changing a bid after seeing others:* only fingerprints exist until everyone has sealed, and `reveal` checks the hash. Copying someone else's fingerprint is refused (`SealTaken`), so nobody can mirror a bid they can't read.
- *Host overreach:* the host can't see bids, can't change rooms after the first seal, and can't sign for anyone.
- *A different result on one phone:* signatures are fingerprints of a canonical result text; any mismatch marks the draw disputed and nothing is settled.
- *Stalling:* bids and reveals have deadlines; the host can extend or start a new round.
- *Storage growth:* field sizes are capped (meta 1,200 bytes, names 120, bids 400; 2–8 rooms; 40 open draws per account).

Each contract error reaches the person as plain words (`ERROR_WORDS` in `src/chain/types.ts`), shown before anything is signed because every write is dry-run first.

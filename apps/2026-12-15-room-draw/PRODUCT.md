# Room Draw: product

Full research with every source: [`docs/research/room-draw.md`](../../docs/research/room-draw.md) (job stories, four teardowns, 19 sourced complaints, the rent-division papers).

## The problem in one sentence
When people share a flat or a holiday house whose rooms aren't equal, they need to decide who gets which room and what each pays, and today that's an awkward argument that someone resents months later.

## Job stories (from the research, A1)
1. **New lease.** When we've signed for a three-bed where one room has the en-suite and one is a box room, I want each of us to say privately what each room is worth to us, so we can settle rooms and rent before move-in without anyone arguing for a discount out loud.
2. **The quieter housemate.** When the loudest person usually gets their way, I want my numbers to count as much as theirs and stay hidden until everyone has entered theirs, so I'm not anchored or pressured.
3. **Trip organiser.** When I'm booking a villa for eight friends with a master suite and a bunk room, I want to send one link and see who still has to bid, without seeing anyone's numbers, so nobody can accuse me of grabbing the best room.
4. **Month ten.** When the result comes out, I want to see in plain words why I wouldn't swap with anyone at their price, and sign it with everyone else, so nobody reopens the deal later.
5. **Budget.** When I can't pay more than a fixed amount, I want to say so privately, so I'm not given a room I can't afford.

## Alternatives and what they miss
| Alternative | Gap Room Draw fills |
|---|---|
| Spliddit "Share Rent" (maximin envy-free, CMU) | The operator sees every bid; no sealed phase; no signed record; couldn't be confirmed live from here. |
| NYT / Su "Divide your rent fairly" (Sperner's lemma) | One device passed around, many rounds of "which room at these prices?"; the original applet no longer runs. |
| Square-metre calculators | Measure area, not what people value (light, quiet, en-suite). |
| Splitwise unequal split | Records a split once decided; doesn't decide who gets which room. |
| Straws, seniority, the group chat | The social friction behind most complaints (#3, #4, #7, #11 in the research). |

## Positioning
For housemates and trip groups with rooms that aren't equal, Room Draw is a sealed room ballot that gives everyone a room at a price nobody would swap, with the rent adding up exactly. Unlike Spliddit, nobody, not even the organiser or a server, can see or change a bid before the last one is in, and the result is signed by everyone.

### Why this needs Polkadot
- **A seal nobody can break, including us.** Each bid goes on Paseo as a keccak-256 fingerprint first and is revealed only once every fingerprint is in. The contract refuses a reveal that doesn't match. A normal web app would need everyone to trust its server.
- **A record nobody can rewrite.** Each person's phone recomputes the result from the chain and signs its fingerprint; the contract marks the draw signed only when all fingerprints match. That's the answer to "month ten".
- **Private by default without a server.** Names, rooms and bids are AES-GCM encrypted with a key that only exists in the invite link; the invite gate is a signature from a key derived from that link, checked on chain, so only invited people can join and a copied signature is useless to anyone else.
- **It plugs into the other daily sites.** A draw can start from an Arrivals trip board (read straight from that site's contract) and links back to it.

## Scenario: a week in a Sliema flat
This is the story demo mode plays.

- **Monday evening.** Bea has signed for a four-bedroom flat in Sliema from February at €2,400 a month. The front room has a balcony, the garden room has its own bathroom, and the box room is small. She starts a draw in the Polkadot app, names the rooms and sets bids to close on Thursday. She sends the invite link to Alex, Kofi and Mira in the group chat.
- **Tuesday.** Kofi opens the link and joins. He wants the garden room but can't pay more than €700, so he sets a private budget limit. Alex joins on the bus and drags the rent ribbon towards the front room, which matters most to them. Nobody can see anyone else's numbers, only who has sealed.
- **Wednesday.** Mira hasn't bid yet. Bea sees "Waiting for Mira" and nothing more, so there's no guilt message to send. Mira seals that evening.
- **Thursday.** Once everyone has sealed, each person reveals. Every phone works out the same result. Alex gets the front room for €744.67 and can see why they wouldn't swap: every other room at its price is worth less to them. The four prices add up to exactly €2,400.
- **Friday.** All four sign the result, and the draw shows Settled. Ten months later, when someone says the box room was a bad deal, the signed result is still on Paseo with each person's reasoning on their own receipt.

**Without Room Draw:** the loudest person argues for a discount in the group chat, Bea is accused of keeping the best room, and the split is reopened months later.

## Scope
**Core action:** seal what each room is worth to you.

| Feature | Job story | Complaint or gap |
|---|---|---|
| Rent ribbon editor: split the rent across rooms by dragging dividers or typing exact amounts; always adds up | 1, 2 | "It is much (MUCH) easier to divide the cost per person evenly" (#9): starting from an even split keeps effort low |
| Sealed bids with commit-reveal on Paseo | 2, 3 | Organiser can see everything (Doodle, Spliddit) |
| Maximin envy-free result, computed exactly in integer cents on every phone | 1, 4 | "the amount I owe is not deterministic" (#19) |
| Personal receipt: your room against every other room at its price | 4 | "it's nice that I got more I guess, but it's also not fair" (#16) |
| Everyone signs; any mismatch or objection stops the draw | 4 | "One roomie is not happy after 10 months, suddenly." (#1) |
| Private budget limit | 5 | "I was assigned an option that was too expensive for me" (#12) |
| Start from an Arrivals trip board | 3 | Trip groups (#4, #10) |

**Largest thing on screen:** the floor plan, which becomes the result: each room stamped with its person and price.

**Non-goals:** collecting or paying rent (Room Draw moves no money); legal contracts (a signature records agreement, it isn't a lease); proposing swaps after the result (a later version; for now, object and re-run).

## Stack
| Capability | What it does for the person | Package and call | Permission | Without it |
|---|---|---|---|---|
| RoomDraw contract on Paseo Asset Hub (pallet-revive) | Holds the draw, the sealed fingerprints, the reveals and the signatures; enforces the phases | `ReviveApi.call` dry run at best block, then `Revive.call` via `@parity/product-sdk-tx` `submitAndWatch`; viem for ABI | Signing in the Polkadot app; `SmartContractAllowance` requested on connect | Outside the app: read-only view of a draw, or the demo |
| Product account and username | Signs each step; prefills your name | `@parity/product-sdk-signer` 0.18 `SignerManager`, `getProductAccount`, `getUserId` | Sign-in | "Open this link in the Polkadot app to join" |
| Invite gate (secp256k1 signature checked by `ecrecover`) | Only people with the link can join | `viem/accounts` `signMessage` with a key derived by HKDF from the link | None | — |
| Encryption | Names, rooms and bids readable only with the link | WebCrypto HKDF-SHA256 and AES-GCM with per-field associated data | None | — |
| Statement store | Live presence: "Mira is bidding now" | `@parity/product-sdk-statement-store` 0.7.15, topic `room-draw/v1/<id>`, encrypted 45-second pings | `StatementStoreAllowance` on connect | Statuses still come from the chain every 7 seconds |
| Host storage | Keeps your sealed bid on this device so you can reveal it | `getHostLocalStorage().readJSON/writeJSON` | None | Browser localStorage, then memory |
| Notifications | "Bids close in two hours" | `requestDevicePermission("Notifications")`, `getNotificationManager().push({ scheduledAt })`, asked when you tap the reminder | Device notifications | Button hidden |
| Theme | Follows the Polkadot app's light or dark | `getThemeProvider().subscribeTheme` | None | `prefers-color-scheme` |
| Ecosystem: Arrivals | Start from a trip board; open it from the draw | Reads `getBoard` and `getEntries` on `0xd9e8…d0d6`; `navigateTo("https://arrivals-board-dec12.paseo/#b=<id>")` | None | Link opens in a browser tab |

**Pattern from the prototypes** (`docs/research/prototypes.md`): presence is built on the statement store as Parity's prototypes use it, with one short-lived statement per account per channel. A chat room with custom cards, as `lovelaced/mandate` uses `registerRoom`, was considered and left for later: bids need a private page, and a room card can't yet carry the sealed editor.

**Tie level:** 2. Room Draw reads Arrivals. It stops short of level 3 because no earlier site has state that should decide who may join a draw; the invite link does that. Its `isMember` and `phaseOf` views are built for a level 3 tie from a future shared-costs site.

## What other sites can build on
See the Room Draw entry in [`ECOSYSTEM.md`](../../ECOSYSTEM.md).

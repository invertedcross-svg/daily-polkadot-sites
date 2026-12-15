# Room Draw: review

Written after the live review on 15 Dec 2026, against RECIPE.md "The bar, made concrete". Version 1.0.2. Room Draw was built before the bar's Stack-deep and Native minimums (16 Dec 2026), and it does not meet them yet; both are marked below.

## Toy tests
1. **The contract is a database:** passes. The contract keeps sealed fingerprints and refuses a reveal that doesn't match. It moves the draw through its phases by deadline, and marks it signed only when every fingerprint matches. A server would have to be trusted to do the same.
2. **One person can use all of it alone:** passes. A draw needs every member to seal, reveal and sign, and everyone sees who has done each step.
3. **The Polkadot part is a token:** passes for the contract and the statement store, which do real work. Usernames are only shown, which is a token use and isn't counted.
4. **The demo is the product:** passes for the code, which runs the real flow on Paseo through the same screens. Signing from inside the Polkadot app is still untested (see Untested).
5. **No hard part:** passes. The maximin envy-free division is property-tested for adding up, no envy beyond one cent, welfare maximising and maximin.
6. **Nobody would come back:** passes. People come back at the bid deadline, the reveal and the signature, with a reminder they can set.
7. **It looks like a template:** passes. The Madori floor plan, hanko stamps and rent ribbon are drawn for this product, and desktop has its own two-column layout.
8. **It ignores the app:** fails. Room Draw has no product chat, and the notification reminder is its only app surface beyond sign-in and storage.

## Minimums
- **Useful:** the scenario is in `PRODUCT.md`, and demo mode plays it (Sliema flat, €2,400, Alex, Bea, Kofi, Mira). The research has 19 sourced complaints.
- **Deep:** `algorithm`, `crypto`, `multiparty` and `realtime` (see `site.json` `bar`).
- **Stack-deep: not met (2 of 4).** `contracts` and `statements` are deep and share the core flow. See Stack depth.
- **Native: not met.** No product chat yet.
- **Optional tie:** level 2, reading Arrivals `getBoard` and `getEntries` in `src/chain/arrivals.ts`.
- **Technical:** 40 unit and property tests and 29 Foundry tests, two of them fuzz tests. Adapters with timeouts in `src/chain/`, and a fake chain used by tests and demo mode.
- **Polished:** see Polish.

## Stack depth
| Area | The person's words | The flow | Removal test |
|---|---|---|---|
| `contracts` | "Nobody, not even the organiser, can see or change my bid before everyone has sealed, and the result we signed can't be rewritten." | Join, seal, reveal and sign all write to RoomDraw; the result is read back from it | Replace it with a server and everyone has to trust that server not to peek or edit |
| `statements` | "I can see Mira is bidding right now." | While bidding, each phone publishes an encrypted presence ping and subscribes to the others | Remove it and status comes only from the chain every 7 seconds; nobody can cheat, so this is the lighter of the two |

**To reach four:** a product chat with Seal and Sign buttons and deadline posts (`app`); a personhood gate so one human holds one place in a draw (`identity`); or floor-plan photos on Bulletin referenced by the draw (`bulletin`).

## Invariants
| Promise | Checked by |
|---|---|
| The prices add up to the rent exactly | `fair.test.ts` "property: prices add up to the rent exactly" |
| Nobody would rather have another room at its price (to within one cent of rounding) | `fair.test.ts` "property: nobody envies anyone by more than one cent" |
| Among fair results, the worst-off person does as well as possible | `fair.test.ts` "property: the result is the maximin one" |
| Every phone works out the same result | `fair.test.ts` "same input, same output"; `settle.test.ts` "the settlement text is the same however often it is worked out" |
| A budget limit is kept when it can be | `fair.test.ts` "property: when caps can be met, nobody pays more than their cap" |
| Editing bids never changes the total or goes negative | `split.test.ts` "property: edits always keep the total and never go negative" |
| Only invited people can join, and a copied invite is useless | `RoomDraw.t.sol` `test_joinWithoutInviteFails`, `test_copiedInviteOnlyWorksForItsOwner`, `testFuzz_onlyTheGateKeyOpensTheDoor` |
| Bids stay hidden until revealed, and a reveal must match its seal | `test_bidsAreHiddenUntilRevealed`, `test_revealMustMatchSeal`, `test_copiedSealIsRefused` |
| A signed draw can't be changed | `test_signedIsFinal` |

## Musts
Gone through sections 2 to 5 of RECIPE.md one by one.
- **Fixed in the live review:** the send-permission prompt on the home page (1.0.1 and 1.0.2), and demo sheets that used real-chain wording (1.0.1).
- **Within budget:** the main chunk is about 58 KiB gzip; the 315 KiB of chain metadata loads only after first paint.
- **Open:** the in-app transaction statuses ("Approve in the Polkadot app", "Included in block N") have only been seen in demo mode, because no real signature was made.

## Scores
| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 4 | The home page says who it's for and what to do. The pitch needs the floor plan to land, which takes a scroll on a small phone |
| Visual craft | 4 | The Madori look is distinct and consistent in light and dark. Icons inside the page are simple |
| Interaction quality | 4 | The rent ribbon has drag, stepper and exact paths. In the live demo, dragging 60px moved €362 smoothly |
| Accessibility | 4 | axe found no serious faults in 28 states. The dividers follow the ARIA slider pattern with keys |
| Performance | 4 | The first screen paints before the chain loads; main JS is about 58 KiB gzip |
| Robustness | 4 | Timeouts, a can't-reach-Paseo state, a broken-link state, lapsed deadlines and lost-bid recovery. Real signing is untested |
| Depth of Polkadot use | 5 | Contract, commit-reveal, link-key encryption, invite gate on chain, statement store, host storage and notifications working together |
| App integration | 2 | No product chat; a notification reminder and host storage only. Below the bar from 16 Dec 2026 |

## Polish
- **First screen:** the title, one-line pitch, Start a draw and Try the demo are all visible at 390px.
- **Real content:** the demo uses the Sliema flat and real-sounding names. Empty and invited states explain the next step.
- **Numbers:** euro formatting with two decimals and tabular figures. Plural forms were fixed in 1.0.1 ("1 of 4 has signed", "1 person").
- **Motion:** stamps land 110ms apart and sheets slide in. The live review saw the end states; stamp timing is still to judge on a real phone.
- **Craft details:** a drawn icon, designed focus rings in teal, and pressed buttons that drop onto their printed shadow.
- **Copy:** read through in the live review. Demo sheets now say "Demo" instead of Polkadot app wording (1.0.1).
- **Dark mode:** a night blueprint, checked in the CI screenshots.
- **Edges:** broken link, wrong key, not found, lapsed, lost bid, outside the app and can't reach Paseo each have a state.

## Adversarial
- **Hostile:** joining twice, joining without the invite, using someone else's invite, copying a seal, revealing early or a different bid, agreeing to a different result, or never acting. Each is refused by the contract, or ends in Lapsed or Disputed with a fresh round open to the host (see the Foundry tests above).
- **Confused:** the back button and two tabs read the same chain state. A refresh mid-sign keeps the sealed bid in host storage. Bidding on another device shows the lost-bid state. On a slow network a send says "still confirming" and never sends again.

## Untested
Inside the Polkadot app: signing and sending (join, seal, reveal, sign), the timing of the permission prompt, statement-store presence, notifications, host storage, following the app's theme, and opening Arrivals with `navigateTo` (iOS may drop the hash).

# Daily recipe

Every day one new product ships to the Paseo testnet and is announced with its link. It runs inside the Polkadot app (the TrUAPI host), is published on the Paseo bulletin chain and is served at `https://<label>.paseo.li`.

**The bar: products, not toys.** Each site is a researched answer to a real problem for a named kind of person, built with the care of a design-led product studio, and it uses the Polkadot stack the way only this stack allows: contracts, People chain identity, the statement store, Bulletin, native assets, XCM, governance and the Polkadot app's own chat, payments and notifications, several of them working together in the core flow. Someone who has never heard of Polkadot should want to use it next week; someone who builds on Polkadot should want to read its source. "The bar, made concrete" below turns this into tests a site passes or fails.

**It must look and move like a professional design studio made it.** From 19 Dec 2026 every site follows the design standard in [`docs/design-standard.md`](docs/design-standard.md): a real design process (brief, references, art direction, design system, key screens first), art-directed photography or illustration from licensed sources, purposeful motion, and a separate design review that can fail a site on design alone (gate 8). [`docs/design-audit-2026-12-19.md`](docs/design-audit-2026-12-19.md) explains why: fourteen sites were one template in different fonts.

Quality beats speed. A build may take the whole day, or carry over into a second session, as long as nothing ships before the review gate in section 7 passes. If scope must shrink, cut features, never craft or tests.

Follow the sections in order, starting with the gates below: they decide whether the product is worth having, and the rest of the recipe decides whether it is built well. Each section ends with checks; do not move on until every check passes. "Must" means no judgement call. Research gathered on 15 Dec 2026 lives in [`docs/research/`](docs/research/): read it before your own research, then extend it, never repeat it.

Reference implementation: `apps/2026-12-15-room-draw` (the first site built to this recipe). Copy its tooling, structure and tests, never its look or its product shape: it was built before the gates and would fail gates 3 to 6.

---

## The gates: judged from evidence, never ticked

Fair Shake, a test site built to this recipe on 15 Dec 2026, passed all 68 automated bar checks and was still a failure in the owner's eyes: weak on a phone, no real purpose, no visible chat in the Polkadot app, no screenshots and no reason to care. Its builder had marked every toy test "passes" and scored it 4 or 5 everywhere. Checklists and self-scores can't find those problems, so from 16 Dec 2026 seven gates come first (eight from 19 Dec 2026, when the design gate was added), and two rules decide them:

1. **Evidence, not claims.** A gate passes only on the evidence it names: a screenshot, a recording, a reviewer's words. A sentence saying it passes is not evidence.
2. **The builder never grades their own work.** An independent reviewer (gate 7) judges the pitch before any code, and the finished site before it is reported. CI only checks that the evidence exists; passing CI never means a gate passed.

A site that fails a gate is not done. It may still be deployed for review, but the report leads with the failing gate.

| # | Gate | Passes when | Evidence | Judged at |
|---|---|---|---|---|
| 1 | A real person with a real, recurring problem | A specific person you can picture, a problem they hit weekly or at a moment they can't avoid, and why today's tools fail them, all from research | `PRODUCT.md` "Pitch" | Pitch review |
| 2 | It beats the obvious alternative | Side by side with what they'd do anyway (usually a group chat), it's clearly better in their first minute, and the Polkadot part is the reason | `PRODUCT.md` "Pitch", "Beats the obvious alternative" | Pitch review |
| 3 | Original | A new kind of product, not a retired shape or "like an earlier site, but for X" | `site.json` `originality`, `PRODUCT.md` "Originality", `docs/ideas.md` | Pitch review |
| 4 | Phone first | The phone screens hold up next to three named best-in-class apps | Phone screenshots beside the references' | Final review |
| 5 | Chat in the Polkadot app, visible and central | The core action can be done in the site's room in the app's Chats, and a capture from inside the app shows it | `proof/app-chat.*`, `REVIEW.md` "In-app proof" | Final review |
| 6 | Explained, with hero screenshots | A stranger can tell in ten seconds what it's for and why they'd want it | `apps/<dir>/README.md`, `public/hero/`, the site's first screen | Final review |
| 7 | Independently reviewed | A fresh reviewer's verdicts are pasted unedited, and every gate and score passes in the latest one | `PRODUCT.md` "Pitch review", `REVIEW.md` "Independent review" | — |
| 8 | Designed like a studio made it | A separate design reviewer scores all eight design criteria 4 or more and finds no hard fail: a concept, real imagery, choreographed motion, a first screen that isn't the template | `DESIGN.md` "Design brief" to "Imagery", `photos.json`, the motion filmstrips, `REVIEW.md` "Design review" | Design review |

### Gate 1: a real person with a real, recurring problem
Write the pitch first, at the top of `PRODUCT.md` under "Pitch", before any other research write-up:
- **Person:** one kind of person in one situation, specific enough to picture: "a nursery teacher who runs the class's parent fund", not "friends", "groups" or "communities".
- **Problem:** what goes wrong for them, in their own words: two or more quotes from complaint mining, each with its link.
- **How often:** weekly or more, or at a moment they can't avoid (rent day, every trip, every match). Once a year doesn't pass.
- **What they use today:** the tools they actually use now, by name.
- **Why those fail them:** what goes wrong with each, from the complaints and the teardown, never from guesses.

Fails when the person is a category, the problem was picked to fit a technology, or the quotes don't show pain.

### Gate 2: it beats the obvious alternative
Name the obvious alternative: what this person would do anyway, most often a WhatsApp group, a pinned list, a shared note, a spreadsheet, a bank transfer, or just asking. Then, under "Beats the obvious alternative":
- the job done the old way, step by step, and how long it takes;
- the same job with this product, step by step, counting sign-in and every approval in the Polkadot app;
- the one thing they get that the old way can't give them, which they'd notice in their first minute, and why the Polkadot part is what makes it possible.

Fails when the product takes more steps for the same result, or the advantage only matters to a blockchain fan ("on chain", "trustless" with no consequence the person feels). Fair Shake failed here: a pinned list in the group chat already decides who plays, and the chain only added steps.

### Gate 3: original, a new kind of product
Eleven of the first twelve sites have one shape: start a [thing], share the link, a closed group of friends each does one action from the Polkadot app, and a contract keeps the record. [`docs/ideas.md`](docs/ideas.md) lists every site's shape, and that shape (`group-link`) is **retired**. Each new site:
- names its shape in `site.json` `originality.shape` and adds its row to `docs/ideas.md`. The shape must not be retired, and must differ from the last three sites';
- names its three nearest earlier sites in `originality.nearest`, and says under "Originality" in `PRODUCT.md` how it differs from each in person, problem, shape and signature interaction;
- can't fairly be described as "like [earlier site], but for [X]".

`docs/ideas.md` lists shapes nobody has tried: a tool one person uses every day, something strangers use in public, a market between strangers, a creator tool, an agent acting within limits, a live game, a moment tied to a place, a civic tool on real OpenGov data, a product that lives in the chat first. They are a start, not a menu. This is where the creativity goes: the boldest idea that still passes gates 1 and 2.

**Pitch review, before any code:** once gates 1 to 3 are written, run the pitch review (gate 7). If its verdict is "rework" or "kill", do that before writing code. Try up to three ideas; if none passes, report that instead of building a weak one.

### Gate 4: designed for the phone first, judged against named apps
- **References first.** Before designing, pick three named phone apps that are the best at this kind of job (for example Splitwise, Revolut, Monzo, Partiful, Luma, Strava, Things, Linear, Apple Wallet, Airbnb). Save two or three phone screenshots of each, from their App Store page or their own site, in the session's working folder (not the repo: they're someone else's work). List them in `DESIGN.md` under "Phone references", with a link and what you take from each.
- **Phone first.** Design and build every screen at 390 by 844 first. Desktop adapts the phone design, never the other way round.
- **What the reviewer checks on the phone:** the first screen says what it is and for whom, with the main action in thumb reach (the bottom third, or a sticky bottom bar); one primary action per screen; lists as rows, not a column of heavy cards; no card inside a card; no decoration taking more than a quarter of the first screen unless it carries the product's information; body text 16px or more; 44px targets; bottom sheets for steps; the host's bars and safe areas respected.
- **Evidence:** the live site's phone screenshots, light and dark, put beside the references' at the same size for the final review. The reviewer answers "would this look at home next to these apps, and what looks worst?" Fix what it names and review again.

Fails when the phone screens are clearly weaker than the references, or a phone screen is a squeezed desktop layout. Fair Shake was built desktop first and squeezed down: a dense column of cards and a decorative court.

### Gate 5: the chat in the Polkadot app is visible and central
- **Central:** the product chat (section 4c) is part of the main flow, not an extra. The core action can be finished in the site's room, the page sends people there at the right moment ("Continue in Chats"), and the landing section (gate 6) shows the chat.
- **Proof from inside the app:** a screenshot or screen recording taken in the Polkadot app, showing the site's room with real messages and their buttons, ideally with the core action finished there. Save it as `apps/<dir>/proof/app-chat.<png|jpg|webp|mp4|webm|mov>`, and under "In-app proof" in `REVIEW.md` say who captured it, on which device and app build, and when.
- **Getting the proof:** a builder on the cloud computer can't open the Polkadot app. So deploy, report this gate as **failing: not yet proven**, and ask the owner in the report to open the site in the app, go to its room, and send a screenshot or recording (on a nightly build, the worker can be added under Settings → Debug menu → Product bots → Add product, with `https://worker.<label>.paseo/worker.js`). Her upload lands in `/mnt/project-files/uploads/hearth/`. Look at what it shows, then commit it. A room that is missing, broken or empty is a fail to fix, not proof.
- **No mock chats.** Never draw a chat in the page or a screenshot as if it were the app. Fair Shake's "chat preview" card looked like a mock and counted against it.

### Gate 6: explained, with hero screenshots
- **The app's README** (`apps/<dir>/README.md`), in this order: one sentence on who it's for and what it does; two or three hero screenshots of the real product on a phone, from the live site, saved in `public/hero/` (one of them the chat in the app, once proven); "Why it's useful": three plain lines a non-crypto person understands, each a difference they'd feel; "How it works" in five steps or fewer; "Why Polkadot" in two or three lines; the link.
- **The landing section:** the site's first screen, before someone starts or signs in, shows the same: what it is in one sentence, a hero screenshot of the real product (not an illustration), the three lines of why it's useful, and the main action. People who already have a group go straight to it.
- The repo README's row for the site links the app's README.

Fails when a stranger can't tell in ten seconds what it's for and why they'd want it, or the screenshots are mock-ups.

### Gate 7: an independent review
The prompts and the owner's own words for the reviewer are in [`docs/review-prompt.md`](docs/review-prompt.md). Each review is a **fresh** reviewer: a new general-purpose subagent started with the Agent tool, given only that prompt and what a stranger would see (the live link, the phone screenshots, the reference screenshots, the app README, the in-app proof). It forms its first impression before reading the builder's notes.
- **Pitch review** (gates 1 to 3) before any code; its verdict goes word for word under "Pitch review" in `PRODUCT.md`.
- **Final review** (gates 4 to 6, the owner's points on Fair Shake, the toy tests and the eight scores) after the live review; its verdict goes word for word under "Independent review" in `REVIEW.md`. Its scores are the site's scores.
- Never edit a verdict. Fix the site and run a new review, keeping the older verdicts below the newest. A gate the reviewer fails, a score under 4, or one of the owner's points it says the site misses means fix and review again, up to three rounds; then report the site as not done, and say which gates fail.

### Gate 8: designed like a studio made it
Follow [`docs/design-standard.md`](docs/design-standard.md) from the first hour, not after the build:
- **Process, in order, each leaving its section in `DESIGN.md`:** Design brief; References (six or more visual references beyond gate 4's phone apps, with what you take from each); Art direction (a concept about the subject, the composition idea, type, colour story, imagery direction, motion personality); Design system; Key screens (the first screen on phone and desktop and the signature moment, built and critiqued before the rest); Motion (every motion, with trigger, duration, curve and reduced-motion fallback); Imagery.
- **Imagery:** art-directed photographs from Pexels or Unsplash only, listed in `photos.json` and fetched by the "Fetch photos" workflow (section 3c), credited in `public/photos/CREDITS.md` and the footer; or commission-quality illustration where the subject has no visual world.
- **Motion:** entrance choreography, scroll reveals, state transitions and one signature moment (section 3b); no full re-render without a transition on the main interaction; reduced motion respected.
- **The banned first screen:** an eyebrow, a headline, a 40-word paragraph, two pill buttons and a framed screenshot. At most 30 words above the fold on a phone.
- **No stock AI design habits** (design standard, section 2.5): no italic or coloured emphasis inside headlines, no two-beat headlines, no eyebrows or labels in tiny spaced capitals, no repeated section kit, no decorative numbering, no tilted device shots, no glow and glass, no em dashes or "seamless" copy. The owner, 19 Dec: "all of this stock ai randomly italicized text is not it" and "same with mini eyebrows and all of those ai tells, we need to be innovative and bold". CI catches headline italics, eyebrow and kicker labels and em dashes; the reviewer checks the rest.
- **One bold move** (section 2.6): name it in DESIGN.md "Art direction" as "The bold move:", say why it comes from the subject, and build it first. Safe is a fail.
- **The design review** (gate 7's reviewer is not enough): a separate fresh reviewer with the "Design review prompt" in [`docs/review-prompt.md`](docs/review-prompt.md), judging the live screenshots, the motion filmstrips and `DESIGN.md`. Its verdict goes word for word under "Design review" in `REVIEW.md`, newest first. **It can fail the site on design alone**: a score under 4 on any of its eight criteria, or any of its eight hard fails, means fix and review again, up to three rounds, and the site is reported as not done.

### Worked example: Fair Shake (16 Dec 2026) against the gates
| Gate | Result | Why |
|---|---|---|
| 1 Person and problem | Weak | A real group, but a small problem, picked from online complaints, that most groups already handle with a list |
| 2 Beats the alternative | **Fail** | A pinned list in the group chat already settles who plays; the draw, fees and personhood added steps nobody asked for |
| 3 Original | **Fail** | The retired `group-link` shape, and a fair draw like Room Draw's the day before |
| 4 Phone first | **Fail** | Built desktop first; a dense column of cards and a decorative court on the phone |
| 5 Chat in the app | **Fail** | Never seen inside the app; the page showed a chat preview that looked like a mock |
| 6 Explained | **Fail** | No product screenshots, no plain answer to why someone would want it |
| 7 Independent review | **Fail** | Self-graded: every toy test "passes", every score 4 or 5 |

---

## The bar, made concrete

"Impressive" is not a check, so this section turns the engineering and stack side of it into checks. It applies on top of the gates above, never instead of them. Read it before you pick an idea, and again before you ship. A site that fails any toy test, or misses any minimum below, does not ship that day: cut scope and keep the bar. The toy tests are answered by the independent reviewer (gate 7), not by the builder.

### Toy tests: any one of these fails the site
1. **The contract is a database.** Taking Paseo away and storing the same rows on a server would change nothing for the person (a contract that only saves strings, a counter, a list of names).
2. **One person can use all of it alone.** Unless the product is plainly single-person (a habit, a journal), its core moment needs at least two people acting, and the site must show what the others did.
3. **The Polkadot part is a token.** A technology is used only so it can be named: a balance on screen, a wallet button, a contract that stores a string, a statement nobody reads, a username shown and nothing more (see "Stack depth" below).
4. **The demo is the product.** If the only way to see the core moment is demo mode, because the real flow stops at "coming soon" or an unhandled host error, the site is a mock-up.
5. **No hard part.** Nothing in `src/domain` would take a strong engineer more than an hour, and nothing is property-tested.
6. **Nobody would come back.** You can't name the moment next week or next month when the person opens it again (a deadline, someone else's turn, a reveal, a renewal, a reminder).
7. **It looks like a template.** Default component styling, a centred card on a plain background, stock icons, or a layout that is the phone layout stretched to 1280px.
8. **It ignores the app.** It behaves the same in a browser tab as inside the Polkadot app: no room in Chats, no notification, no app sheet, nothing in the Pocket (section 4c).

### The six minimums
Each is written up with evidence in the app's `REVIEW.md` (section 6), and CI checks what it can (section 7).

| Bar | The minimum | Evidence |
|---|---|---|
| **Useful** | Gates 1 and 2, plus a **week-in-the-life scenario** in `PRODUCT.md`: three or more named people, what each does on which day, and what would have gone wrong without the site. The demo plays this same scenario, with the same names and amounts, and gives the same outcome every time it runs (seeded, never `Math.random` or the clock), with realistic data (real-sounding names, amounts in a real currency, a believable place), never "Alice, Bob, test". | `PRODUCT.md` "Pitch" and "Scenario"; CI finds the scenario's names in the demo code |
| **Deep** | At least **two** items from the depth menu below, each doing work the person feels. | `site.json` `bar.depth`; tests and code CI can find |
| **Stack-deep** | At least **four areas** of the Polkadot stack used deeply, including a chain area and the app area, with two of them on the same core flow (see "Stack depth" below). Ties to other daily sites are optional and don't count. | `site.json` `bar.stack`; the code CI finds for each area; `REVIEW.md` "Stack depth" |
| **Technical** | Pure domain logic with property tests for every invariant the product promises; a state machine whose every transition and failure has a test; a contract (when there is one) with a Foundry test for every external function, every custom error and every attack in section 4b; every untested host capability behind an adapter with a timeout and a fallback. | CI test output; `REVIEW.md` "Invariants" lists each promise and the test that checks it |
| **Native** | A product chat (section 4c) on every site, central to the main flow and proven inside the app (gate 5), where people finish the core action, paying included, without opening the page; plus at least two other app surfaces (notifications, Pocket card, payment sheet, contacts, usernames, trusted products). | `site.json` `bar.capabilities` includes `chat`; the worker in `polkadot-app-deploy.config.ts`; `proof/app-chat.*`; `REVIEW.md` "Untested" names each other surface |
| **Polished** | Every item of the polish list below, checked in the live review on phone and desktop, light and dark, and gate 4's comparison with the reference apps. | `REVIEW.md` "Polish" with a line of evidence each; the reviewer's phone verdict |

### Stack depth: the Polkadot part must be load-bearing (must)
Each site draws on the **whole Polkadot technical stack**, not just one contract. Pick from the areas below. A site must use **at least four areas deeply**, and they must work together:
- at least one **chain area** (`contracts`, `assets`, `identity`, `statements`, `bulletin`, `xcm`, `governance`);
- the **app area** (`app`), because every site is a product in the Polkadot app (section 4c);
- at least **two areas on the same core flow**, passing data or authority from one to the next. For example, a personhood proof that a contract checks, a contract event that the product chat posts, a Bulletin CID that a contract stores, or a statement that triggers a payment sheet.

| Id | Part of the stack | Deep use (counts) | Token use (does not count) | What CI looks for |
|---|---|---|---|---|
| `contracts` | Asset Hub smart contracts (pallet-revive) | The contract enforces a rule the product promises, and people write to it in the core flow | A contract that only stores a string or a counter | A `.sol` file with custom errors and Foundry tests, plus both a `Revive.call` write and a `ReviveApi.call` read in `src/` |
| `assets` | Asset Hub native pallets: assets, NFTs, balances, staking and pools | Value or ownership moves as part of the core action: a ticket minted as an NFT, a deposit in an asset, a pool joined | Showing a balance | An `assetHub.tx.<Assets, Nfts, ForeignAssets, Balances, NominationPools or Staking>` call and an `assetHub.query` read |
| `identity` | People chain: personhood, ring-VRF proofs, usernames | Personhood or a ring-VRF alias changes what someone may do: one vote per person, one claim per human, an anonymous but unique member | Showing a username | `readPersonhoodState`, `createRingVRFProof` or the personhood precompile (`0x…0a010000`). Usernames alone don't count |
| `statements` | Statement store on the People chain | Live signals that change what people see or do: presence, turns, encrypted messages between members | A ping nobody reads | `@parity/product-sdk-statement-store` with both a submit and a subscribe |
| `bulletin` | Bulletin chain storage | Content the product depends on, fetched by CID and verified, with expiry or renewal handled | Uploading a file nobody reads back | `@parity/product-sdk-cloud-storage` with both a store and a fetch |
| `xcm` | XCM between Paseo chains | Value or a message crosses chains in the core flow, after a dry run proves the route | Mentioning XCM | An XCM pallet call and a dry run |
| `governance` | OpenGov: referenda, conviction voting, treasury | The product helps people read, discuss or vote on real referenda, or ties its own decisions to them | A link to Polkassembly | A `Referenda` or `ConvictionVoting` query or call |
| `app` | The Polkadot app as a host: product chat, payment sheets, notifications, Pocket cards, contacts, host storage, trusted products | A product chat where people act (section 4c), plus at least one more surface in the core flow | Only the default sign-in | A worker in `polkadot-app-deploy.config.ts` with `getChatManager` in `src/`, plus another surface's API |

**How to tell deep from token,** for each area you claim, in `REVIEW.md` under "Stack depth":
1. **The person's words:** what someone can do because of this area, in a sentence a non-crypto person understands.
2. **The flow:** which step of the core flow uses it, and which other area hands it data or authority.
3. **The removal test:** what breaks, or what someone could cheat, if it were removed or replaced by a server. If the honest answer is "nothing much", it is a token use.

CI checks that each claimed area has both halves of its code evidence (a write and a read, or a publish and a subscribe). `REVIEW.md` must answer the three questions above. The live review judges the rest.

Ties to other daily sites are **optional**. They're welcome when they help the person (section 5), but they never count towards this bar.

### The depth menu: engineering depth (pick at least two)
| Id | What it is | Counts only if | Examples |
|---|---|---|---|
| `algorithm` | A real algorithm with a stated guarantee | It is in `src/domain`, cited (paper, standard or well-known method) and its guarantee is a `fast-check` property | Envy-free rent division (Room Draw), stable matching, fair scheduling, ranked-choice counting, route or seating optimisation, conflict-free merging |
| `crypto` | Cryptography that protects people | It changes what someone else can see or do: hiding, sealing, proving, gating | Commit-reveal, AES-GCM with a key that lives only in the link, signatures checked on chain, Merkle proofs, ring-VRF personhood proofs |
| `multiparty` | A shared process with rules code enforces | Three or more phases, deadlines both ways, enforced on chain, and every person can leave without being stuck | Sealed bidding, turn-taking, quorum votes, escrow with release conditions |
| `realtime` | A live moment between people | Uses the statement store for presence or signals, with a fallback that still works by polling the chain | "Mira is bidding now", live cursors, a shared countdown, "your turn" pings |
| `composition` | This site's behaviour depends on another product's on-chain state (a daily site, or any contract or pallet on Paseo) | Another product's state gates or changes what people can do here | Only members of a settled Room Draw can join; voters must hold a pool membership |
| `storage` | Files or media kept on Bulletin, with a pointer in a contract | Content is fetched by CID and verified; renewal or expiry is handled in the interface | Photos, receipts, recordings, long documents |
| `identity` | Personhood or usernames that change what the site allows | Read from People chain or checked by the personhood precompile | One person one vote, verified-human badges, username lookup instead of addresses |
| `agent` | Software that acts for a person within limits they set | Limits are enforced by a contract or a signed mandate, and every action leaves a receipt the person can read | Patterns in `lovelaced/mandate` (mandates and receipts) and `polkadot-chat-agents` (bots in chat rooms with custom cards); see `docs/research/prototypes.md` |

### Ties to other daily sites (optional)
Not required. When a tie makes the product better for the person, use this ladder to describe it in `site.json` `bar.tie`, and CI will check the claim:

| Level | What it means |
|---|---|
| 1 | Opens another site with a link or `navigateTo` |
| 2 | **Reads** another site's contract and uses the data so the person does less (imports people, dates, places, results) |
| 3 | **Composes:** what this site allows depends on another site's state (gates, eligibility, proofs of agreement); counts as `composition` |
| 4 | **Two-way:** two sites read each other, or share one statement topic |

"Ideas for future ties" in `ECOSYSTEM.md` lists ones worth building.

### The polish list
- **First screen:** the landing section (gate 6) says who it is for, why they'd want it and what to do in one look on a 390px phone, with a hero screenshot of the real product and the main action in thumb reach without scrolling.
- **Real content everywhere:** no lorem ipsum, no "Item 1"; empty states say what will appear and offer the first action.
- **Numbers:** tabular figures, a real currency format with the right symbol and grouping, relative times ("in 2 hours") with the exact time on hover or long-press, plural forms right ("1 person", "2 people").
- **Motion:** the entrance choreography, scroll reveals, state transitions and signature moment from section 3b all play in the live review and in the CI filmstrips; every sheet and toast enters and leaves; nothing jumps when data loads; reduced motion leaves only short fades.
- **Imagery:** every photograph art-directed and cropped for the phone, painted over its placeholder without a layout shift, credited.
- **Craft details:** a drawn icon and favicon in the look, a `<title>` and description, focus rings designed in the look (not the browser default), designed hover and pressed states, a skeleton that matches the real layout.
- **Copy:** read every string aloud once; no jargon outside the review sheet; buttons say what will happen.
- **Dark mode:** designed rather than inverted; images and tints still read.
- **Edges:** a broken or old link, a full group, a passed deadline, the host missing, a slow network: each has a designed state.

### Worked example: Room Draw (15 Dec 2026) against the bar
Room Draw was built before the gates. Against them it would fail gate 3 (the retired `group-link` shape), gate 5 (no chat), gate 6 (no hero screenshots or app README) and gate 7 (self-reviewed); this table covers only the bar below.

| Bar | How Room Draw clears it | Where it is still thin |
|---|---|---|
| Useful | Housemates and trip groups with unequal rooms; replaces the group-chat argument and Spliddit; 19 sourced complaints; scenario with four flatmates in `PRODUCT.md` | Not tried by a real group yet |
| Deep | `algorithm` (maximin envy-free division, Gal et al. 2016, property-tested to within 1 cent), `crypto` (commit-reveal, link-key AES-GCM, invite gate checked by `ecrecover`), `multiparty` (join, seal, reveal, sign, with deadlines and objections on chain), `realtime` (encrypted presence on the statement store) | Presence is untested inside the host |
| Stack-deep | `contracts` (the RoomDraw contract enforces the seal, the reveal match and the signing) and `statements` (encrypted presence, both published and subscribed) are deep, and they share the core flow. Optional extra: it reads an Arrivals board | **Not met: 2 of 4 areas.** `app` needs a product chat; `identity` is usernames only, which is a token use. A personhood gate (one person, one place in a draw) or Bulletin floor-plan photos would make a fourth |
| Technical | 40 unit and property tests; 29 Foundry tests with two fuzz tests and the attacker list; adapters with timeouts and fakes; demo on the same fakes | Real host signing untested |
| Native | Notifications for the deadline, the app's theme, host storage, usernames | **Not met: no product chat.** Built before this bar; the next version should post joins, seals, reveals and the sign step in a room per draw, with Seal and Sign buttons |
| Polished | Floor plan that becomes the result with hanko stamps; rent ribbon with keyboard and stepper paths; 28 CI screenshots clean; live review fixed a permission prompt on load and wording slips | — |

Room Draw shows the engineering depth to aim for (four depth items and a real algorithm), but it falls short on the stack and the app: it would fail today's bar on Stack-deep and Native. Two depth items and four stack areas are the floor, not the target; a site that stops at the floor says why in `REVIEW.md`. Room Draw's own `REVIEW.md` and the `bar` block in its `site.json` are the templates to copy.

---

## 0. Read first (15 minutes)

1. README table: every idea, category and look so far.
2. [`ECOSYSTEM.md`](ECOSYSTEM.md): every site's contract, the views other sites can read, the links other sites can open, and the shared statement topics. Your site can build on these.
3. "Known facts" and "Lessons" at the end of this file.
4. The previous site's `REVIEW.md`, for mistakes not to repeat and for the ties it hoped someone would build.
5. [`docs/ideas.md`](docs/ideas.md): every earlier site's person, problem and shape, the retired shapes and the ones nobody has tried (gate 3).
6. [`docs/review-prompt.md`](docs/review-prompt.md): the owner's own words on what she wants and why Fair Shake failed, and the prompts for the independent reviews (gate 7) and the design review (gate 8).
6b. [`docs/design-standard.md`](docs/design-standard.md) and [`docs/design-audit-2026-12-19.md`](docs/design-audit-2026-12-19.md): how every site is designed now, and why. Reserved (`apps/2026-12-18-reserved`, rebuilt 19 Dec 2026) is its worked example: copy its process and tooling (`src/ui/photo.ts`, `src/ui/motion.ts`, `photos.json`), never its look.
7. [`docs/research/prototypes.md`](docs/research/prototypes.md): working code from Parity's own app prototypes, `lovelaced/mandate` and `Shawntabrizi/polkadot-chat-agents`. Pick at least one pattern from it you could use, and name it in `PRODUCT.md` under "Stack" (used, or considered and why not).
8. The latest "Probe Paseo" run (`.github/workflows/probe.yml`, runs on any push to `tools/probe/**`): what is live on the Paseo chains today.

## 1. Product research and the idea (60 minutes, in `PRODUCT.md`)

### Idea rules
- **Pitch first:** gates 1 to 3 are written at the top of `PRODUCT.md` and pass the pitch review (gate 7) before anything else in this section is final and before any code.
- Never repeat an idea, a shape (gate 3), a category two days running, or a look. Rotate: money, home and housing, social, games, work and productivity, community and governance, learning, creativity, health and habits, travel, local life, events, commerce.
- Solve one real, specific, recurring problem for one specific person, stated in one sentence a non-crypto person understands, that beats what they'd do anyway (gate 2). Test: would the person reach for it again next week, instead of the group chat?
- The Polkadot part must do real work the person feels: shared truth nobody controls, rules code enforces, private data only its owner can open, identity that works across apps, money that moves with the action. A decorative wallet button fails.
- Static sites only: no server of ours. State lives on chain (contracts, statements, Bulletin), in host storage, or in the URL.
- Aim high. Not every site needs every technology, but each should be something a builder would call impressive: a real algorithm, a real-time multi-person moment, cryptography that protects people, or a new kind of interplay between apps.

### Research protocol (write all of it in `PRODUCT.md`)
0. **Pitch (gates 1 to 3):** "Pitch" (person, problem with quotes, how often, what they use today, why those fail them, beats the obvious alternative) and "Originality" (shape, the three nearest earlier sites and how this differs). Steps 2 and 4 below feed it, so draft it, do them, then finish it. Add the site's row to `docs/ideas.md`.
1. **Job stories (10 min):** three to five "When [situation], I want to [motivation], so I can [outcome]." Name the person and the moment.
2. **Alternatives (10 min):** what people do today, including the group chat, the spreadsheet and doing nothing. Pick two to four, including one small or unusual product from a nearby field.
3. **Teardown (15 min):** run the same two or three key tasks on each alternative (from its site, docs, screenshots and reviews). Record steps, what is effortless, where it fails.
4. **Complaint mining (15 min):** read low-star App Store or Play reviews, Reddit or forum threads for the top two alternatives. Copy 10 or more complaints in the person's own words (no names), each tagged bug, missing, confusing, trust or cost, with its link.
5. **Positioning:** "For [person] who [job], [product] is a [category] that [value]. Unlike [main alternative], it [the thing only we do]." Then one paragraph on **why this needs Polkadot**: what the stack makes possible that a normal web app could not, in plain words.
6. **Scenario:** a week in the life with the product, in a section called "Scenario": three or more named people, what each does on which day, what they see, and what would have gone wrong without the site. Demo mode plays this exact scenario: the same names, amounts and outcome, every time it runs.
7. **Scope:** the core action, three to six features each traced to a job story and to a complaint or teardown gap (cut anything that traces to neither), explicit non-goals, and the one number or fact that should be the largest thing on screen.

8. **Pitch review:** run it (gate 7, `docs/review-prompt.md`) and paste the verdict under "Pitch review". "Rework" or "kill" means back to step 0.

Checks: the pitch, originality and a "build" verdict from the pitch review; job stories, alternatives, teardown, 10+ sourced complaints, positioning, "why Polkadot" and the scenario written; every feature traces to research.

## 2. Stack plan (in `PRODUCT.md`, under "Stack")

Pick the Polkadot capabilities that serve the product. **Use at least four stack areas deeply, including a chain area and the app area, with two of them on the same core flow, and cover at least two items of the depth menu** ("The bar, made concrete"). Record the choice in `site.json` under `bar` (section 7 checks it against the code). For each one write: what it does for the person, the exact package and call, the permission or allowance it needs, and what the site does when it is missing (outside the host, refused, or not supported on this device).

| Capability | Status on Paseo (15 Dec 2026) | How (details in `docs/research/polkadot-stack.md`) |
|---|---|---|
| Product account, signing, batches | Proven | `@parity/product-sdk-signer` `SignerManager`, `getSigner()`, `submitAndWatch`, `batchSubmitAndWatch` |
| Solidity contracts (pallet-revive) | Proven (reads in host; writes from a dev key) | Section 4b. `ReviveApi.call` dry run, then `Revive.call`. `@parity/product-sdk-contracts` for typed calls |
| Reading other sites' contracts | Proven (same as above) | ABI and address from `ECOSYSTEM.md` |
| Statement store (live pub/sub, presence, signals) | Live on People chain (RPCs seen by the probe); untested from a site | `@parity/product-sdk-statement-store` `StatementStoreClient`, `ChannelStore`. One statement per account per channel (a new one replaces the old), short expiry, small per-account allowance: signals, not storage |
| Bulletin storage (files, images, JSON by CID) | Live; untested from a site | `@parity/product-sdk-cloud-storage` `CloudStorageClient` (`store().send()`, `fetchBytes`). Needs `BulletinAllowance`. Content lasts about two weeks; keep anything permanent in a contract |
| Host key-value storage | Live; untested | `@parity/product-sdk-local-storage` `createLocalKvStore` (device only, per product) |
| Encryption and derived keys | Pure JS | `@parity/product-sdk-crypto` (sealed box, AES-GCM, XChaCha), `@parity/product-sdk-keys` with host `deriveEntropy` |
| Usernames and personhood state | Live on People chain; untested | `signer.getUserId()`, `@parity/product-sdk-individuality` `readPersonhoodState`, `lookupUsername` |
| Personhood in a contract | Precompile at `0x…0a010000` (`personhoodStatus`, `personhoodInfoByProof`); untested | Ring VRF proof from `signer.createRingVRFProof`; mock it in Foundry tests |
| Notifications, deep links, opening another site | Live; untested | `@parity/product-sdk-host` `getNotificationManager().push({ text, deeplink, scheduledAt })`, `navigateTo("other.paseo/#...")` |
| QR scanner, contact picker, payments, Pocket cards, chat rooms with custom cards | Live in the host API; untested | See `docs/research/prototypes.md` for working code in Parity's own products |
| Assets, NFTs (Nfts, Scarcity), staking and pools, OpenGov | Pallets present on Asset Hub (probe) | PAPI calls on `chain.assetHub.tx.*`; no SDK helpers |
| XCM between Paseo chains | Pallet present, routes unverified | Only with a dry run proving the route |
| Attestations (reputation) | Not ready: no published Paseo address | Deploy your own only if the product needs it |


**Combinations that work.** The stack is most impressive when pieces lean on each other. Start from one of these and make it your own:

| Combination | What it gives people | Where it is proven or shown |
|---|---|---|
| Contract + commit-reveal + link-key encryption | A sealed, private group decision nobody can peek at or rewrite | Room Draw (`src/domain/codec.ts`, `contracts/RoomDraw.sol`) |
| Contract for the rules + statement store for the moment | Turns and deadlines enforced on chain, with live "here now" and "your turn" signals | Room Draw presence; `docs/research/prototypes.md` statement-store section |
| Personhood proof + contract gate | One person, one vote or one claim, without collecting identities | Personhood precompile; ring-VRF proofs in `docs/research/prototypes.md` 2.9 |
| NFT or asset on Asset Hub + contract rules | Tickets, passes, shares or deposits that people actually hold and can move | `assetHub.tx.Nfts`, `assetHub.tx.Assets`; `docs/research/prototypes.md` 2.10 |
| OpenGov referenda + statement store | A group reads, discusses and votes on real referenda together | `Referenda`, `ConvictionVoting` on the relay chain |
| Bulletin for content + contract for the pointer and the rules | Photos, receipts or documents that a group shares and a contract refers to | `docs/research/prototypes.md` Bulletin section (mandate, chat-agents) |
| Personhood + contract | One person, one vote or one claim, without collecting identities | Personhood precompile; `docs/research/prototypes.md` |
| Product chat worker + contract + payment sheet | The group follows along, approves and pays inside the app's Chats, where it already talks | Section 4c; Mandate's worker (`docs/research/prototypes.md` 2.6) |
| Signed mandate + agent + receipts on the statement store | Software that acts for you inside limits you set, and shows what it did | `lovelaced/mandate` |
| Notifications scheduled from on-chain deadlines | People come back at the right moment without a server | Room Draw (untested in host) |

Rules:
- Use a capability only when it makes the product better for the person. Each one used must appear in the interface as something the person understands ("Saved on Paseo", "Only you and Sam can open this"), never as jargon.
- Every capability marked untested above is a risk: wrap it in an adapter with a timeout, detect support first (`featureSupported`, `isInsideContainer`), and give the person a working path without it. The first site that proves one from inside the Polkadot app records it under Known facts and updates this table.
- Ask for a permission or allowance at the moment it is needed, after one line explaining why, never on load.

Checks: four or more stack areas used deeply, with the three questions answered for each; a product chat planned (section 4c) with the core action in it; two or more depth items; a pattern from the prototypes named; each capability with a fallback; `ECOSYSTEM.md` row added with what this site offers others.

## 3. Design: process, research and system (in `DESIGN.md` and `src/tokens.css`)

Design comes before the build and follows [`docs/design-standard.md`](docs/design-standard.md) section 1, in order: Design brief, References, Art direction, Design system, Key screens, Motion, Imagery (gate 8). The research below feeds it.

### Research (at least eight sources, each with link and the decision it drives)
1. **Phone references (gate 4):** three named best-in-class phone apps for this kind of job, with two or three phone screenshots of each saved in the session's working folder, listed in `DESIGN.md` under "Phone references" with a link and what you take from each: what they make effortless, their layout on a phone, their microcopy, their empty and error states.
2. Platform guidance: Apple HIG and Material 3 for the controls you will use.
3. Signing and money (whenever anything is signed): Ledger clear-signing guidelines and good wallet review sheets.
4. At least six visual references for the look, beyond the phone apps (product sites, studios, editorial, print, type specimens; the design standard lists where to look), each with what you take from it, under "References".
5. The WAI-ARIA pattern for every non-standard control.
6. The rules in `docs/research/product-design.md`, applied to this product.

### The design system (must)
- **Signature interaction:** one interaction designed for this product that people will remember and that no earlier site has (a physical metaphor, a live multi-person moment, a reveal). Describe it and its states in DESIGN.md.
- **Tokens** in `src/tokens.css` as custom properties, and nothing raw in components:
  - Colour from at most three inputs (neutral hue, accent hue, contrast), defined in OKLCH, for light and dark, with exactly these names, so every site reads the same way. A colour used for text has its own `-text` token, because a fill that works as a background is often too light for small text (Fair Shake's red):

    | Token | Used for | Contrast it must meet |
    |---|---|---|
    | `--bg` | the page | — |
    | `--surface`, `--surface-2` | cards and sheets; raised or inset areas | — |
    | `--fg` | body text | 4.5:1 on `--bg` and both surfaces |
    | `--fg-muted` | secondary text | 4.5:1 on `--bg` and both surfaces |
    | `--line` | dividers and borders | 3:1 when it is a control's only edge |
    | `--accent` | filled buttons, selected states | 3:1 against its neighbours |
    | `--on-accent` | text on `--accent` | 4.5:1 on `--accent` |
    | `--accent-text` | links and accent-coloured text | 4.5:1 on `--bg` and both surfaces |
    | `--danger`, `--success`, `--warning` | status fills and icons | 3:1 on `--bg` |
    | `--danger-text`, `--success-text`, `--warning-text` | status words | 4.5:1 on `--bg` and both surfaces |
    | `--focus` | focus rings | 3:1 on everything it sits on |

    Product-specific colours (a team colour, a room tint) get their own names after these, with a `-text` partner when they colour text. axe checks contrast in CI in both themes.
  - Type: one display face with character plus one workhorse (or a mono for numbers), self-hosted with `@fontsource/*`, only weights used. A fluid scale of at most six steps with `clamp()`. Body at least 16px. Tabular figures for amounts.
  - Space on a 4px scale; at most four radii, concentric; at most three elevations.
  - Motion tokens: `--dur-1` to `--dur-5` (120, 200, 320, 560 and 900ms or more), `--ease-out`, `--ease-in-out`, `--ease-in` and a `linear()` spring, and a reduced-motion override (design standard, section 3).
  - Type scale: a ratio of 1.25 or more; the display size at least 4 times body on desktop and 2.5 times on a phone; colour as ramps of five or more steps per hue, not single swatches (design standard, section 2).
- **Components** with every state written out: rest, hover (fine pointers only), pressed, focus-visible, disabled, loading, selected, error. Data views also need empty, sparse, dense and error.
- **Layouts** for phone (360 to 500px) first, then desktop (1280px) as an adaptation of the phone design (section 4, "Use of space"; gate 4).
- **Landing section** (gate 6): the first screen before someone starts or signs in, with the one-sentence pitch, a hero screenshot of the real product, three lines of why it's useful and the main action.
- **Name the look.** It must differ from every README row in font families, primary colour and layout idea. **Never use the Unbounded font**, for any role, in any site (the owner's rule; `grep -ri unbounded apps/<dir> --exclude-dir=node_modules` must find nothing).

### 3b. Motion (must)
Every site has the four layers of the design standard's section 3: an entrance that assembles the first screen in a considered order, scroll reveals, transitions for every state change on the main flow, and a signature moment of about 600ms that people remember. Write each in `DESIGN.md` under "Motion" (trigger, what moves, duration and curve, reduced-motion fallback). A screen that rebuilds its DOM on every tap must still animate: keep elements that persist (photos), and run selection and list motion after each render from remembered positions (Reserved's `src/ui/motion.ts`). Mark the states whose entrance matters `"motion": true` in `quality.json`; CI saves a filmstrip of each (frames from 0 to 2000ms) for the design reviewer.

### 3c. Imagery (must)
Pick photographs in the session browser on [Pexels](https://www.pexels.com/) (Unsplash refuses the cloud browser), to the art direction: one light, one grade, crops that work on a phone, no recognisable faces, logos or signs. List each in `apps/<dir>/photos.json` (name, source, id, page, photographer, profile, licence, alt, use, focus, widths) and push: the **"Fetch photos"** workflow downloads each by id from the source's own host, encodes AVIF and WebP at 640, 1024 and 1600px with a blurred placeholder and the dominant colour into `public/photos/` and `src/photos.gen.json`, and commits them to the branch (`git pull` before pushing again). Show them with `<picture>`, `srcset` and `sizes` (Reserved's `src/ui/photo.ts`), the placeholder first, the LCP photo eager and the rest lazy; credit them in `public/photos/CREDITS.md` and the footer. Photos are under the Pexels or Unsplash licence, not the repository's MIT licence. Budget: 180 KiB for the LCP photo on a phone, 350 KiB for all images on the first screen.

Checks: the design standard's seven `DESIGN.md` sections written in order; three phone reference apps and six visual references listed; eight or more sources tied to decisions; tokens file complete for light and dark with the names above, ramps, type scale and motion tokens; photos fetched and credited; signature interaction and moment described; landing section planned; look unique; no Unbounded.

## 4. Build

### Set-up
1. Create `apps/<YYYY-MM-DD>-<slug>` by copying the reference implementation's tooling (`package.json` scripts and pins, `tsconfig.json`, `vite.config.ts`, `quality.json`, `contracts/foundry.toml`), then write the new app.
2. DotNS name: `<slug>-<mon><dd>.paseo`, lowercase letters, digits and hyphens; the part before the final two digits at least 9 characters; ends in exactly two digits.
3. `site.json` (`name`, `displayName`, `description`, `originality`: `{ "shape": "<shape from docs/ideas.md>", "nearest": ["<label>", "<label>", "<label>"] }`, and `bar`: `{ "depth": [...], "stack": [...], "capabilities": [...], "tie": { "level": 2, "sites": ["<label>"] } }` with the ids from "The bar, made concrete" and `tools/quality/recipe-check.mjs`; the tie is optional), `polkadot-app-deploy.config.ts` (same fields, `icon`, `executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 0] }]`), and a 256 by 256 PNG icon drawn for the look.

### Architecture (must)
```
src/domain/   pure logic: no DOM, no SDK, no time or randomness except passed in. Fully tested.
src/chain/    one adapter per capability (contract, statements, storage, host), each behind a small
              interface, each with a timeout, plus an in-memory fake used by tests and by demo mode
src/state/    one store: state + actions + a reducer (or small state machines). Pending chain writes
              are a list of operations over confirmed state, so the UI can show them and roll back
src/ui/       rendering and events only, reading from the store
src/main.ts   wiring
src/tokens.css, src/style.css
```
- TypeScript strict; no `any` except where a library forces it.
- **SDK set:** the `@parity/product-sdk-*` packages pin each other exactly. Use one matching set (15 Dec 2026: host 0.37.2, signer 0.18.0, chain-client 0.14.2, descriptors 0.17.0, tx 0.5.15, address 0.3.1, plus statement-store 0.7.15, cloud-storage 0.14.2, local-storage 0.3.31 when used). Never mix with older pins.
- **Chains:** `createChainClient({ chains: { assetHub: paseo_asset_hub, ... } })` with only the chains used; load it after first paint (dynamic `import()`), never block the first screen on the chain or the host.
- **Host calls:** every one gets a timeout (some hang for two minutes) and a plain-words failure. Handle sign-out: with signer 0.18 a host sign-out clears accounts and a later sign-in fires `onConnect` again, so permission requests there must be safe to repeat.
- **Money is CASH (must, from 16 Dec 2026).** Prices, locks, payments and payouts use CASH, the dollar coin the Polkadot app shows on its home screen, never PAS. On Asset Hub, CASH is the pUSD asset (id 50000413, 6 decimals): keep amounts in `bigint` base units (1 CASH = 1,000,000) and show them in dollars (`$600`), with the exact CASH figure on the review sheet. PAS is only for fees and storage deposits. See "CASH: the coin contracts and payments use" in section 4b for how a contract takes it, how to get test CASH and how to check balances.
- **Demo mode:** a one-tap sample that runs the whole product on the fakes in `src/chain`, so every screen can be seen and tested outside the host, by people and by CI. It plays the `PRODUCT.md` scenario with the same names and amounts, and its outcome is the same on every run: any randomness comes from a fixed seed (a fixed "block hash" for a draw), never `Math.random()` or the clock, so screenshots, reviews and the README's hero images all show the same story.
- **Connection chip:** looking, connected (with name or balance where relevant), browser-only, or error.

### Engineering (must)
- **Tests** (`npm test`, run by the "Quality checks" workflow on every push):
  - domain: unit tests for normal and edge cases (zero, one, many, rounding, large numbers, bad input), and property tests with `fast-check` for every invariant the product promises (for example "no one envies another's share", "amounts always add up"). fast-check's default sizes stay small (arrays of about ten), so ask for the sizes the product really meets (`fc.array(x, { minLength: 1, maxLength: 48 })`, `fc.integer({ min, max })`); never use `fc.pre` or `.filter` to reach a size, because a filter that rarely passes can spin until the test runner gives up (Fair Shake lost a CI run to this). Give slow properties an explicit `numRuns` and the test a timeout, and test the product's largest real case at least once;
  - state: reducer tests for every action, including failure and rollback of a pending write;
  - contract: Foundry tests in `contracts/test/` for every function, every custom error, and the attacks in section 4b;
  - `quality.json`: the states CI screenshots at 390 and 1280px in light and dark and scans with axe (WCAG 2.2 AA). At least: start, demo loaded, the core action's review sheet, an error state.
- **Performance budget:** initial JavaScript under 150 KiB gzipped before the chain client chunk; fonts as WOFF2, at most two preloaded; no runtime requests to third-party hosts; LCP under 2.5s, no layout shift on load. The CI step summary prints the bundle table; report anything over budget.
- **States:** every screen has first-run, loading (skeleton after about 150ms, kept at least 300ms), empty, sparse, dense, error, offline or host-missing, and success states. Errors say what happened, what it means and what to do.
- **Robustness:** reconnect after the host or chain drops; refresh after writes; never show stale data as current (mark it "as of block N" or refresh it); idempotent retries; no double submits.

### Interaction quality (must)
- Visible feedback within 100ms of every press; optimistic updates only with a visible pending state and rollback.
- Prefer undo over confirm for reversible actions; for irreversible ones, confirm in the page (never `window.confirm`) with a button that names the outcome.
- Animate only `transform` and `opacity`, never `transition: all`; 150 to 300ms (sheets up to 400ms), ease-out, exits faster than entrances, never from `scale(0)`; no animation on actions repeated many times or triggered by keyboard; everything still under `prefers-reduced-motion` except fades.
- Desktop: keyboard paths for the core action (Enter to confirm, Escape to close, arrow keys in custom controls), visible focus.
- Touch targets at least 44 by 44px; nothing important hidden behind the host's bars; a tap alternative for every drag.
- Copy: plain, warm, specific, sentence case, verbs on buttons, the person's own words from complaint mining. "Product account" only in the review sheet.

### Transaction UX (must, whenever anything is signed)
- Review sheet before the approval prompt: intent line ("Seal your bids · Paseo Asset Hub"), what it does in plain words, from (the product account), each recipient or contract by name with short address, each amount, the total, the network fee and any storage deposit, what becomes public, and that it can't be undone. Cancel always visible.
- During: "Approve in the Polkadot app", "Sending to Paseo…", "Included in block N", "Finalized". A rejection returns to editing without an error tone; a timeout means "still confirming", never resubmit.
- After success: plain words with what changed and the block number; update everything affected.
- After failure: whether anything was sent, the reason in plain words, how to try again.
- Batch related calls into one signature where the chain allows (`batchSubmitAndWatch`).

### Use of space on phone and desktop (must)
- Plan both in DESIGN.md under "Layouts": what sits where at 360 to 500px and at 1280px, and why.
- **Phone, designed first** (gate 4): one column; the main content and the main action in the first screen, the action within thumb reach; rows rather than a stack of heavy cards, and no card inside a card; dense but calm; room at the bottom for the host's bar.
- **Desktop (960px and up), adapted from the phone:** a real composition (content plus a sticky side rail, a two or three column grid, or a split list and detail); text lines 45 to 75 characters; page capped at about 1100 to 1280px and centred; leave about 88px at the top for paseo.li's floating bar; make a rail sticky only when it fits the viewport height.
- **Between (720 to 959px):** a wider single column or a two column grid, never a stretched phone.
- CSS grid with `minmax(0, 1fr)` tracks; no fixed-width element may set the page width.

### Accessibility (must)
- Semantic HTML: landmarks, headings in order, real buttons, labels for every field, `<dialog>` for sheets with focus moving in and back.
- Everything works by keyboard with a visible focus style; `aria-live` for status; `aria-label` for icon-only buttons; the ARIA pattern for every custom control; a tap alternative for every drag; WCAG 2.2 target size and focus-not-obscured.
- axe in CI reports no serious or critical problems in any listed state, light or dark.

Checks: CI "Quality checks" green (typecheck, tests, build, screenshots, axe, Foundry); `npx -y @parity/polkadot-app-deploy@0.24.0 product validate polkadot-app-deploy.config.ts` passes in CI; bundle within budget or explained.

## 4b. Smart contracts

Use a contract when state is shared between people or rules must be enforced by code. The repo's pipeline (`tools/contracts`, `.github/workflows/contracts.yml`) compiles with solc and deploys to Paseo Asset Hub through pallet-revive as the public dev account Alice.

### Write it
1. Source in `apps/<dir>/contracts/<Name>.sol`, Solidity `^0.8.28`, one contract per job.
2. **No owner and no admin powers** (the deployer key is public): no `onlyOwner`, proxy, pause, `selfdestruct` or withdraw-to-deployer.
3. Every promised rule is enforced in the contract. Custom errors that read as plain reasons, each mapped to plain words in the site.
4. An event for every change; view functions that return exactly what each screen needs, paged when lists grow. **Design views for other sites too** (for example "what does this address owe on board N", "who belongs to group N") and list them in `ECOSYSTEM.md`.
5. No unbounded loops over growing storage in a write. Checks, effects, interactions. Anyone holding CASH in the contract can withdraw their own share with no one's help (pull payments).
6. **Foundry tests** in `contracts/test/<Name>.t.sol` with `contracts/foundry.toml` (copy the reference's): every function, every error, zero/one/many users, deadlines on both sides (`vm.warp`), and an attacker list: someone acting twice, acting for someone else, acting out of order, front-running a reveal, griefing by never acting, sending dust or the maximum. Mock any precompile with `vm.mockCall`. The "Quality checks" workflow runs them and fails on any compile error or failing test (before 16 Dec 2026 a pipe hid both).
7. Write the review in DESIGN.md under "Contract": who can call each function, what each can change, how each attack above is stopped, and how each error reaches the person.

### CASH: the coin contracts and payments use (must)
The owner's rule (16 Dec 2026): contracts and payments use CASH, because that's the coin the Polkadot app shows. Sign Off (`apps/2026-12-16-sign-off`) is the reference.

**What CASH is on Paseo (probe of 16 Dec 2026, `tools/cash/probe.mjs`):**
- **On Asset Hub** CASH is the pallet-assets asset **50000413**, name "Paseo USD", symbol pUSD, 6 decimals, sufficient (an account can hold it with no PAS), minimum balance 1 unit. This is what a contract holds.
- **In the Polkadot app** the CASH balance on the home screen is a set of private coins on the People chain (the Coinage pallet), backed one-for-one by pUSD that the People chain holds as a foreign asset. A contract can't hold those coins. Paying from that balance into a contract needs a hop out of the coins to Asset Hub (Parity's getcash flow: unload to pUSD, XCM to Asset Hub). Nobody in this repo has done it yet, and the app's `requestPayment` (section 4c) is untested on Paseo. So for now a site's account (the product account the app keeps for the site) holds pUSD on Asset Hub, and paying into a contract does **not** change the CASH figure on the app's home screen. Say so on the site where people pay.
- **The peg:** the Psm pallet on Asset Hub mints pUSD 1:1 from USDt (asset 1984) and redeems it back, with a 0.5% fee (`Psm.mint(internal_asset, external_asset, external_amount, max_fee)` and `Psm.redeem`); minimum swap 1 pUSD. USDC is 1337 and dotUSD 7873, also 6 decimals; they are not CASH.

**A contract takes CASH through the asset's ERC20 address.** pallet-assets assets have an ERC20 precompile at `0x` + the asset id as 8 hex digits + 24 zeros + `01200000`; for CASH that's `0x02faf21d00000000000000000000000001200000` (`totalSupply`, `balanceOf`, `transfer`, `transferFrom`, `approve`, `allowance`, `decimals` = 6, `symbol` = "pUSD"). The pattern, as in `SignOff.sol`:
1. Pass the CASH address to the constructor (`ICash public immutable cash`), so Foundry tests can use a mock token. Deploy args: `[..., "0x02faf21d00000000000000000000000001200000"]`.
2. Nothing is `payable`. The payer approves the contract for the amount (a call to the CASH address), then calls the contract, which pulls exactly the agreed amount with `transferFrom` and checks its own balance rose by it (`NoCash()` otherwise). Every payout is `cash.transfer`; check the returned bool, and a token that returns nothing or false fails the same way.
3. Foundry: a `MockCash` in the test file with switches to refuse a payee, return nothing, move nothing, or call back into the contract (Sign Off's tests have all four).

**From the site:** read balances with `Assets.Account(50000413, ss58)` (not `System.Account`). Before a pull, dry-run `allowance(owner, contract)` on the CASH address; if it's short, the review sheet says the app will ask twice, the site sends `approve` as its own `Revive.call` to the CASH address, then dry-runs and sends the contract call (`src/chain/paseo.ts` in Sign Off; the first call can't be dry-run until the approval is on chain). Show "Step 1 of 2" and "Step 2 of 2" while it runs. Show which account pays (the product account, not the person's main account), its CASH, and how to add test CASH when it's short.

**Test CASH:** push a change to `tools/contracts/cash-request.json` (`{ "to": "<ss58>", "amount": 0 }`): the "Test CASH balances and sends" workflow lists the dev accounts' CASH, USDt and PAS and the target's CASH. An amount (whole CASH, at most 20) buys that much with a dev account's test PAS through Asset Hub's PAS/pUSD pool (`AssetConversion`; 10 PAS bought about 18 CASH on 16 Dec 2026) and sends it straight to the target; it falls back to a dev account's own CASH, then to minting from USDt through the Psm. The same pool is how anyone with test PAS can get test CASH: `AssetConversion.swap_exact_tokens_for_tokens` with the path `[{ parents: 1, Here }, { parents: 0, X2: [PalletInstance 50, GeneralIndex 50000413] }]`. Sending to someone's account is sending money: ask the owner first, naming the amount and the address. On 16 Dec 2026 Alice held about 21 CASH, Bob 2 and the others none, and no dev account held USDt; the smoke test locks 2 CASH from Alice, so swap PAS for more when she runs low.

**Checking balances:** the site's own account on Asset Hub (`Assets.Account`), the contract's (`balanceOf(contract)` on the CASH address, which the smoke test checks), and, for the app's home-screen CASH, the People chain's Coinage pallet, which a site can't read for a person.

### Deploy it
1. Push the branch, then start the workflow:
   `gh api -X POST repos/invertedcross-svg/daily-polkadot-sites/actions/workflows/contracts.yml/dispatches -f ref=<branch> -f 'inputs[dir]=apps/<dir>' -f 'inputs[contract]=<Name>' -f 'inputs[args]=[...]' -f 'inputs[send_fn]=<core write>' -f 'inputs[send_args]=[...]' -f 'inputs[check_fn]=<view>' -f 'inputs[check_args]=[...]'`
2. Always run the core write once and read it back (`send_fn`, optional `send2_fn`, `check_fn`): the deploy is not done until the log shows both.
3. **End-to-end smoke test** (for any contract that holds money or has phases): `contracts/smoke.mjs` exports `async function ({ read, send, deployer, balance, fund, ensureMapped })` and plays one real round, as Fair Shake's does. `send(fn, args, who, value, at)` attaches `value` planck to payable calls, and `at` (`assetAt(50000413)` for CASH) sends to another address such as an asset's ERC20; `read` takes the same `at`, and `assetBalance(id, who)` reads an asset balance; `fund(who, planck)` sends testnet PAS from Alice to another dev account (Charlie and later dev accounts start empty on Paseo Next). Every `send` waits for finalisation, about 30 seconds, so set deadlines from the current time just before you need them and allow about a minute for each write that must land before the deadline. It runs before the address is saved, so a contract that fails it is never written to `deployments.json`.
4. Wait for the run, read the log, then `git pull`: the workflow commits `contracts/deployments.json` and `contracts/build/<Name>.json`. Redeploying gives a new address and empty state, so deploy once the contract is final and its tests pass.
5. At most three attempts; then report exactly what failed. Constructor arguments are appended to the code (Paseo Next refuses them in the call's data since 15 Dec 2026); `tools/contracts/deploy.mjs` does this.

### Use it from the site
- Address from `../contracts/deployments.json`, ABI from `../contracts/build/<Name>.json`, encoded with `viem` functions imported by name.
- Read with a dry run: `api.apis.ReviveApi.call(origin, address, 0n, undefined, undefined, data)`; origin is the person's account or the deployer's SS58 when nobody is signed in. Check `result.success`, treat `flags & 1` as a revert, decode errors into plain words.
- Write with `api.tx.Revive.call({ dest, value, data, weight_limit, storage_deposit_limit })` using the dry run's weight and deposit plus 30%. Always dry-run first and stop with a plain message if it would revert.
- Accounts map automatically (`Revive.AutoMap` is on); `msg.sender` is `deriveH160(publicKey)`.
- The review sheet names the contract in plain words with its short address, says what the call does, any CASH it moves (in dollars and exact CASH), fee and deposit, and that it can't be undone.

## 4c. Inside the Polkadot app: the product chat and the other app surfaces

A daily site is a **product in the Polkadot app**, not only a web page that happens to open there. The app gives a product more surfaces than its page: a room in the app's Chats, buttons and cards inside messages, notifications that open the right screen, payment approval sheets, a card in the Pocket, and grants between products. The best Parity prototypes (`lovelaced/mandate`, Shawn Tabrizi's `polkadot-chat-agents`, the individuality apps) live mostly in these surfaces, and so should we.

### The product chat
A product chat is a room in the app's Chats that belongs to the site. It needs no AI: it is an interactive bot that posts what is happening ("Mira sealed her bid", "Bids close in 2 hours"), shows the person what to do next as buttons and cards, and lets them act, including paying, without leaving the chat. The page stays the place for rich editing. The chat is where the group already looks, so it is where people are nudged, answer, approve and pay.

**Every site ships a product chat, and it is central (gate 5).** Even a one-person tool has a room: the person's own bot that reminds, reports and takes the next step. The chat must:
- let the person finish the **core action** there, not only small steps; the page sends people to the room at the right moment and its landing section shows the room;
- post each event that changes what someone should do, in plain words, once (no chatter);
- give every next step as a button or card in the message, and let the person finish small steps there (join, confirm, approve, pay, sign) without opening the page;
- open the page with the right state for anything bigger (`navigateTo` or a notification `deeplink`);
- answer typed messages with a short line and the buttons that apply, never silence;
- keep working after the app restarts.

**Prove it inside the app** before calling it done: a screenshot or recording from the Polkadot app in `proof/app-chat.*` (gate 5 says how to get one). Until then the chat is unproven, whatever the tests say.

### Two ways to build a bot, and which one we use
| | Product worker (we use this) | Chat contact bot (`polkadot-chat-agents`) |
|---|---|---|
| Where it runs | Inside the Polkadot app, as the site's `worker` executable, while the app is alive | A process on a laptop or server, talking over the statement store |
| Fits "static sites, no server of ours" | Yes | No: it needs a machine running all the time |
| Who signs | The person's product account, from the worker, with the app's approval prompt | The bot never signs for the person: a `tx` button carries a TxIntent (spec 0007) that the person's client dry-runs and signs |
| What to borrow | Everything below | Its UX rules: at most 8 rows of 4 buttons, one-shot button sets, a transaction reference message after each send, Revive limits at 1.5× the worst-case dry run (`reviveIntentLimits`), chunking long answers, acknowledging every message. MIT licence, so code may be reused with credit |

### The worker, step by step (APIs from `@parity/product-sdk-host` 0.37.2)
1. **Code layout:** `src/worker/main.ts` next to the page. It imports the same `src/domain` and `src/chain` code as the page, so the rules are written once. It has no DOM.
2. **The room:** `const chat = await getChatManager()` (null outside the app). `chat.registerRoom({ roomIdSource: "<slug>/<id>", name, icon, config: { productSource: false, reactionDetails: false, reportSeen: false } })`. The same `roomIdSource` always gives the same room, so use one room per group (per draw, per board) or one room per product. `registerBot` is refused on the iOS and Android apps (Parity's individuality apps), so use rooms. On Android build 1100 pass **no icon** (`icon: undefined`): the app reads the icon as an `Option<ImageSource>`, and a string, even a data URL, makes the request a malformed frame and no room appears (Sign Off, 16 Dec 2026, proven on a phone).
3. **Messages:** `chat.sendMessage(roomId, payload, { alt })`, where `payload` is:
   - `{ tag: "Text", value: { text } }` for a plain line;
   - `{ tag: "Actions", value: { text, actions: [{ actionId, title }], layout: "Column" | "Grid" } }` for host-drawn buttons (a press arrives as `ActionTriggered` in `chat.subscribeAction`);
   - `{ tag: "Custom", value: { messageType, payload } }` for a card the worker draws. `chat.onCustomMessageRenderingRequest(req => ...)` streams a renderer tree (`Text`, `Button` with `clickAction`, `Column`, `Row`, modifiers such as `Padding` and `FillWidth`) and `req.subscribeActions` receives the presses. Redraw the card when its state changes (sending, done, failed).
   - Always give `alt`, the one line the chat list shows.
   - **On Android build 1100 only `Text` is proven.** An `Actions` message is refused with "this host cannot render a Actions message" (Sign Off, 16 Dec 2026). `Custom` cards work for Mandate on the same phone, but Sign Off's never showed while its worker had the unhandled-rejection bug below, so treat them as unproven for your site until you see one. The proven fallback: write the buttons as numbered options in plain text ("Reply with a number: 1. Lock $300 2. Not now") and treat a typed number, or the option's words, as the press (`optionsText` and `pick` in `apps/2026-12-16-sign-off/src/worker/logic.ts`, with tests). Keep the options offered in each room in host storage, so a number means what the person saw.
   Host limits: text 16 KiB, at most 32 actions per message, custom payload 256 KiB.
4. **Typed messages and commands:** `chat.subscribeAction(a => ...)` with `a.payload.tag` `MessagePosted`, `ActionTriggered` or `Command`.
5. **Footer:** `(await getTruApi()).chat.setRoomFooter({ roomId, footer: { tag: "Card", value } })` replaces the text box with a card (for example "Seal your bid" or "Pay your share"). Use `"TextInput"` when typing helps.
6. **Acting and paying from the chat:**
   - **Contract calls:** the worker signs with the person's product account, exactly as the page does. Mandate's worker sends `approveRequest` from an Approve button this way, and the app shows its approval prompt. Use the same review words as the page's review sheet in the card before the press.
   - **Paying a person or a business:** `(await getPaymentManager()).requestPayment({ id, amount, destination })` asks the app to show its own payment sheet from the person's balance. Follow it with `subscribePaymentStatus(id, ...)`; reusing an `id` is refused, so derive ids from your state to make retries safe. Balances need the `BalanceAccess` permission. This is the "send money directly in the app" path, and it is **untested on Paseo**: Parity's W3S Receipts prototype uses it on Android against the CASH coinage purse, and nothing in this repo has tried it yet. It pays from the app's CASH coins on the People chain to an account, so it can't fund a contract call on Asset Hub directly (see "CASH" in section 4b).
7. **Memory:** the worker restarts from nothing whenever the app does. Keep the room id, which events already have a message and each card's state in `getHostLocalStorage()` (`readJSON`, `writeJSON`), and write through one promise chain so saves never interleave.
8. **Watching:** poll the contract (Mandate uses 15 seconds) and subscribe to the statement-store topic where there is one. Post only on changes.
9. **Notifications:** `(await getNotificationManager()).push({ text, deeplink, scheduledAt })` for the moments that matter, with a deep link to the page or the room.
10. **Never let the worker die quietly.** The app gives a worker no visible logs, and an unhandled promise rejection appears to end it: the bot posts in its first seconds, then goes silent for good, and removing and re-adding it doesn't help. Sign Off lost a day to this, from a timeout helper written as `Promise.race([p, sleep(ms).then(() => { throw ... })])`, which leaves a rejected promise behind every time `p` answers first. So:
   - write timeouts that clear their timer and settle once (`new Promise((res, rej) => { const t = setTimeout(...); p.then(v => { clearTimeout(t); res(v) }, e => { clearTimeout(t); rej(e) }) })`), or resolve to a fallback as `timeout()` in `src/chain/host.ts` does;
   - give every fire-and-forget promise a `.catch`, call `main().catch(() => undefined)`, and add `globalThis.addEventListener?.("unhandledrejection", e => e.preventDefault?.())`;
   - put a timeout on every host call (`registerRoom`, `sendMessage`, storage), so one call that never answers can't stall the loop;
   - save the bot's memory right after each post, so a restart doesn't repeat it.
11. **Make the worker report on itself.** Register a room for the product itself (`roomIdSource: "<slug>/home"`, named after the site) as the very first step, before the chain or the account, and keep one status line there that changes only when something changes: signed in or not, how many jobs or groups it can see, rooms open, messages sent, the last problem with its time, and a build stamp (`define: { __BUILD__: ... }` in the esbuild call). On a new build, post "Bot updated (build …)" once. Then a single screenshot from the owner says which code is running and what failed, instead of rounds of guessing.
12. **Compare with a bot that works.** If a room misbehaves and Mandate's room works on the same phone, compare the two builds first: `.github/workflows/worker-compare.yml` clones `lovelaced/mandate`, prints its worker build and room code, builds ours, and checks that it evaluates and parses as a classic script.
13. **Build:** bundle the worker with esbuild into `dist-worker/worker.js`, minified with `charset: "ascii"`, then fail the build if any byte is over 127, because the app reads worker code as Latin-1. On 12 Dec 2026, build 1100 of the Android app expected a room's `icon` as an `Option<ImageSource>` (send none) and a two-field room `config`, while `@parity/truapi` 0.33.0 (inside host 0.37.2) sends a string and three fields. Mandate's build swaps that one codec and fails loudly if the SDK changes. Sign Off's `build-worker.mjs` keeps both shapes and picks one at run time (`globalThis.__signOffRoomCodec`); `S.lazy` caches its first answer, so the switch has to be a hand-made `[enc, dec]` codec. Mandate's build script is AGPL, so write your own esbuild plugin that does the same, and check whether it is still needed.
14. **Deploy:** add the worker to `polkadot-app-deploy.config.ts`: `{ kind: "worker", path: "./dist-worker", appVersion: [...], entrypoint: "worker.js", includes: { chat: true, pocket: false } }`, and a `build:worker` script in `package.json`. The "Deploy site to Paseo" workflow then publishes `dist-worker` to `worker.<label>.paseo` before the page. On a site's first deploy the name doesn't exist yet, so the worker can't go under it; the workflow then publishes the page alone first to register the name, then the worker, then the page with its manifest. The page deploy writes the manifest that gives the site's page "Proceed in chat" in the app. Mandate found that this manifest write fails for a name a phone owns; our names belong to the deploy tool's account, so it may work, and the first site to try records the result under Known facts. Until then, a nightly build of the app can add the worker by hand: Settings → Debug menu → Product bots → Add product, with the script URL `https://worker.<label>.paseo/worker.js` (the form Mandate uses). To load a new build, the owner removes the bot there and adds it again; the "Bot updated" line (step 11) confirms which build runs.
   - **Sending people to the room:** no link is known that opens a product's room (`polkadotapp://chats` is a guess, unproven). Don't show an "Open the room" button; say in words where the room is ("go to Chats and look for …").
15. **Test:** unit-test the worker's event-to-message logic against a fake chat manager (what it posts for each chain change, what each press does, how it recovers after a restart). The worker itself can only be seen inside the app, so its first real run goes on the untested list.

### The other app surfaces
| Surface | Use it for | API | Status on Paseo (15 Dec 2026) |
|---|---|---|---|
| Notifications | The moment someone must act; scheduled from on-chain deadlines | `getNotificationManager().push({ text, deeplink, scheduledAt })`, `cancel(id)` | Untested |
| Pocket card | A live card in the person's Pocket: a balance, a pass, the current state of their group | Worker with `includes: { pocket: true }`, `getPocketManager()`, `drawPocketCard` from `@parity/product-sdk-react-renderer` | Untested; see `docs/research/prototypes.md` 2.7 |
| Payments | Paying a person or business from the app's own sheet | `getPaymentManager().requestPayment`, `subscribePaymentStatus` | Untested on Paseo |
| Contacts | Choosing who to invite from the person's contacts instead of pasting links | `(await getTruApi()).contacts.pick(...)` | Untested |
| Usernames | Showing people by their app name | `signer.getUserId()`, `lookupUsername` | Untested |
| Trusted products | Letting a sister site read this site's storage (`storage`) or act as its account (`context`) without a prompt | `trustedProducts: { "<other label>": ["storage"] }` in `polkadot-app-deploy.config.ts` (bare label, no `.paseo`) | Untested; `context` lets the other site sign as this one, so never grant it |
| Theme | Following the app's light or dark mode | `getThemeProvider().subscribeTheme` | Untested |

Checks: a product chat on every site, with the core action in it and proof from inside the app (gate 5); its worker shares the page's domain code; the worker bundle is ASCII; the event-to-message logic has tests; every surface used is listed with its fallback; the untested list names each surface.

## 5. Ecosystem: listing (must) and ties to other sites (optional)

- Ties to other daily sites are optional. Use one when it makes the product better for the person, and describe it with the ladder in "The bar, made concrete".
- Add the site to `ECOSYSTEM.md`: contract address, the views other sites can read, the hash links other sites can open (`navigateTo("<label>.paseo/#...")`), and any statement topics it publishes (`<slug>/v1/<purpose>/<id>`).
- Where an earlier site has data this one can use, read it (for example import the people on an Arrivals board), and say so in the interface ("Imported from your Arrivals board").
- Where this site can hand the person on to another site, do it with the state they need already filled in.
- Add at least one idea to "Ideas for future ties" in `ECOSYSTEM.md`, naming the view a future site would call, and remove any idea this site has now built.

## 6. `REVIEW.md`: the builder's evidence and the independent review

Every site has an `apps/<dir>/REVIEW.md` with these sections, in this order (CI checks the headings and the scores). The builder writes the evidence; the judgement comes from the reviewer.

1. **Independent review:** the final reviewer's verdicts (gate 7), word for word, newest first, each with its date. The newest one's scores table (`| Criterion | Score | Evidence |`, eight criteria) is the site's score, and CI reads it.
1b. **Design review:** the design reviewer's verdicts (gate 8), word for word, newest first, each with its date and its "Verdict: pass" or "Verdict: fail: <why>" line. CI reads its scores table (`| Design criterion | Score | Evidence |`).
2. **In-app proof:** what `proof/app-chat.*` shows, who captured it, on which device and app build, and when; or "Not yet proven", with what was asked of whom.
3. **Gates:** one line per gate with its result from the newest review and the evidence's path.
4. **Minimums:** each of the six bars, with its evidence (file, test name, screenshot state).
5. **Stack depth:** for each area claimed, the person's words, the flow and the removal test ("The bar, made concrete").
6. **Invariants:** every promise the product makes (for example "the rent always adds up"), and the property test or Foundry test that checks it.
7. **Musts:** every "must" in sections 2 to 5, done, or fixed now.
8. **Polish:** each item of the polish list, with a line of evidence from the live review.
9. **Adversarial:** what a hostile and a confused participant could do (section 7, step 4), and how each is handled.
10. **Untested:** every capability and flow not exercised from inside the Polkadot app.

There is no section where the builder scores the site or answers the toy tests: those are the reviewer's.

## 7. Review gate (must pass before the site is reported as done)

1. **CI:** the "Quality checks" run for the final commit is green, including the **bar check** (`tools/quality/recipe-check.mjs`). The bar check fails the run when the evidence for a gate is missing (the pitch and its review, originality, phone references, the in-app proof, the app README and hero images, the independent review), when `PRODUCT.md`, `DESIGN.md` or `REVIEW.md` is missing a required section, a score in the newest review is under 4, the demo doesn't use the scenario's names or uses `Math.random`, `site.json` `bar` claims fewer than two depth items or fewer than four stack areas (without a chain area or the app area), a claimed area lacks either half of its code evidence, a claim has no matching code, there are no property tests, `quality.json` lacks a demo or error state, a contract has no Foundry tests or has owner powers, Unbounded appears, or the README or `ECOSYSTEM.md` row is missing. Green means the evidence exists, never that the gates pass. The screenshot step also fails on any element that pokes past the screen edge. Then look at every screenshot: download the `quality-<app>` artifact (`gh api repos/invertedcross-svg/daily-polkadot-sites/actions/runs/<id>/artifacts`, then the `archive_download_url`); where the download is refused from the cloud computer, read the report table in the job log (`gh api repos/invertedcross-svg/daily-polkadot-sites/actions/jobs/<job id>/logs`) and look at the states yourself in the live review.
2. **Live:** deploy (section 8), open `https://<label>.paseo.li` in the session's browser at 390 to 500px first and then about 1280px, press Reload on the host's "New version available" banner, and walk the demo through every state reachable outside the Polkadot app. Fix what you find before the review.
3. **Hero screenshots:** take the phone screenshots of the real product for `public/hero/` from the live site (or from CI's phone screenshots), write the app README (gate 6), redeploy so the landing section shows them, and check it live.
4. **Adversarial pass:** list what a hostile participant could do (contract attacker list, spam, abandoning a flow halfway) and what a confused one could do (back button, two tabs, refresh mid-sign, slow network). Fix or explain each.
5. **Untested list:** write down in `REVIEW.md` every capability and flow that could not be exercised from inside the Polkadot app itself.
6. **Final review** (gate 7): a fresh reviewer with the prompt in `docs/review-prompt.md`, given the live phone screenshots, the reference screenshots, the app README and the in-app proof if there is one. Paste its verdict. Fix what it fails and review again, up to three rounds.
6b. **Design review** (gate 8): a second, separate fresh reviewer with the "Design review prompt" in `docs/review-prompt.md`, given the live phone and desktop screenshots in light and dark, the motion filmstrips from CI, `DESIGN.md`'s brief, references and art direction, and the phone reference screenshots. Paste its verdict under "Design review". It can fail the site on design alone: fix what it names and review again, up to three rounds.
7. **In-app proof** (gate 5): with no proof yet, the report asks the owner for it, and the site is reported as failing that gate until it arrives.

## 8. Ship

1. Work on the session's branch. Add the README row (Date, App, What it does, Look, Link, and a link to the app's README), the `ECOSYSTEM.md` entry, the `docs/ideas.md` row, the app README with `public/hero/`, and `REVIEW.md`.
2. Commit `package-lock.json`, never `node_modules` or `dist`. Commit messages say what changed in one line.
3. Deploy the contract (4b) before the site. Deploy the site by starting "Deploy site to Paseo" on the branch: `gh api -X POST repos/invertedcross-svg/daily-polkadot-sites/actions/workflows/deploy.yml/dispatches -f ref=<branch> -f 'inputs[app]=<dir>'`. It builds, deploys and checks the gateway answers HTTP 200.
4. After each fix from the live review or the independent review: bump `appVersion`, push, redeploy, look again.
5. Merging into `main` waits for the owner's yes.

## 9. Report

One short message that opens with the hero (they should be the strongest design in the report, not a test screenshot): attach the two best phone screenshots from `public/hero/` (copy them to `/mnt/project-files/` so they can be attached) and say in one sentence who it's for and why they'd want it. Then:
- the link, and the app README's link;
- each gate with its result from the newest independent and design reviews, failing gates first, in plain words;
- the in-app proof: what it shows, or the ask, in one line: "Can you open <link> in the Polkadot app, go to its room in Chats, and send me a screenshot or a short screen recording?", with the Debug-menu path from gate 5 for a nightly build;
- the stack areas that work together and the app surfaces, in a line each;
- what could not be tested inside the Polkadot app.

Never call a site done while a gate fails; say which gates fail and what would fix them.

---

### Known facts
- Deploys and contract deploys run on GitHub, because the Claude cloud computer cannot reach Paseo servers. Do not install a project's npm dependencies on the cloud computer without the owner's yes; typecheck, test and build in the "Quality checks" workflow instead.
- Sites run on Paseo Next (`paseo-next-v2`). Asset Hub `wss://paseo-asset-hub-next-rpc.polkadot.io` (runtime next-asset-hub-paseo 3006000 on 15 Dec 2026), People `wss://paseo-people-next-system-rpc.polkadot.io` (next-people-paseo 3006000, statement store RPCs live), Bulletin `wss://paseo-bulletin-next-rpc.polkadot.io` (bulletin-paseo 1000030, TransactionStorage and DataRenewal present). Inside the host, the chain client routes through the host and needs no URLs.
- `Revive.NativeToEthRatio` is 100000000 and `Revive.AutoMap` is on (probe, 15 Dec 2026).
- CASH on Paseo Asset Hub is asset 50000413 (pUSD, 6 decimals) with ERC20 address `0x02faf21d00000000000000000000000001200000`; the app's home-screen CASH is coinage on the People chain (probe, 16 Dec 2026). Section 4b, "CASH".
- Names are registered by the deploy tool's shared testnet account unless someone signs in with the Polkadot app. The deploy tool may warn that DotNS is newer than it checked; harmless so far.
- The contracts workflow commits back to the branch it ran on: `git pull` before pushing again.
- Calling a contract from inside the Polkadot app: reads work (2026-12-08). `createChainClient` connects in the host before anyone signs in, and `ReviveApi.call` dry runs with the public Alice SS58 as origin return data. Writes from a real host account are still untested; the first site whose owner signs one must record the result here.
- `block.timestamp` on Paseo Asset Hub's pallet-revive is in seconds.
- Some `@fontsource` packages map `./*` to `./*.css`: import `@fontsource/<family>/latin-700` without `.css` if the `.css` form fails.
- The deploy tool's DotNS signer (`5DfhGyQd…`) needs at least 16.1 PAS free. If a deploy stops on that, run "Testnet dev funds" (`dev-funds.yml`): blank to see balances, or `top_up` (at most 40).
- No browser can be installed on the cloud computer; CI screenshots with Playwright, and the session's browser tool is for the live review. The host (dot.li, behind paseo.li) only passes the page's hash on first load and never forwards later hash changes into the page. So in the live review, reach each state with the page's own links and buttons, or open the full link fresh in a new tab; editing the hash in the address bar does nothing. Make every state the review needs reachable from inside the page (demo controls that skip ahead).
- Parity's own prototypes (cloned list and code paths in `docs/research/prototypes.md`) show working calls for the statement store, Bulletin, chat cards, Pocket cards, notifications and personhood. Apache-2.0 and MIT code may be reused with credit; GPL and AGPL code is for ideas only.

- Statement store signing (Fair Shake, 15 Dec 2026): inside the Polkadot app the host signs statements with the product's statement allowance key, which is not the person's contract account (`msg.sender`). So a statement's signer can't be matched to a contract entry directly. Put the person's account in the statement's payload, treat a signer equal to the account as verified, and otherwise pin the first signer heard for that account and ignore others (Fair Shake's `src/domain/rollcall.ts`); or have the contract store the person's statement key at entry.
- Dev accounts on Paseo Next (15 Dec 2026): Alice and Bob are funded; Charlie and later dev accounts start empty. The smoke helper's `fund` sends them testnet PAS from Alice.
- Product chat (15 Dec 2026, from Mandate's notes and Parity's SDK): the worker runs only while the app is alive and restarts from nothing; `registerBot` is refused on the iOS and Android apps; Android build 1100 needs the room codec swap in section 4c; only nightly and debug builds open names that aren't built into the app.
- Product chat, proven on an Android phone (Sign Off, 16 to 17 Dec 2026), side-loaded through Settings → Debug menu → Product bots:
  - Rooms appear with `registerRoom` and **no icon**; a string icon gets no room.
  - `Text` messages arrive, and typed messages reach `subscribeAction` as `MessagePosted`; numbered text options work as buttons.
  - `Actions` messages are refused ("this host cannot render a Actions message"). `Custom` cards: unproven for us (see section 4c, step 3).
  - An unhandled promise rejection appears to end the worker silently, and the Debug menu shows no logs (section 4c, step 10).
  - Inside the worker, the product account (`getProductAccount("<label>.paseo", 0)`) is available: Sign Off's bot reported "signed in" and found its owner's job.
  - Not yet tried: "Proceed in chat" on the page, a signature or payment started from the room.
  - A worker can open more than one room: Open Books (18 Dec 2026) showed its own room plus one room per fund, named after the fund, with a request posted into the fund's room.
- The dot.li host (`<label>.paseo.li`) runs the worker in the browser as well as the page (Open Books, 17 Dec 2026). A worker that pushes a notification while it starts, for example to say its room failed to register, opens a "Show in-app and system notifications" permission sheet over the page on every visit. Report start-up problems with `note()` (section 4c, step 11) and send notifications only for something the person asked to hear about.
- Contracts (Open Books, 17 Dec 2026): with the recipe's compile settings (optimizer, no viaIR) a function with many locals and a long event fails with "Stack too deep". Split it into small internal helpers (validate, build the record, emit) rather than turning on viaIR, so the Foundry tests and the CI compile stay the same.

- Stock photos (19 Dec 2026): the cloud computer can't reach Pexels or Unsplash, and the session browser is refused by Unsplash but can browse Pexels, including its image host (`images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg?w=1200` opens a photo alone, a quick way to judge it). The "Fetch photos" workflow runs on a push that changes `apps/*/photos.json`.
- Preview deploys (19 Dec 2026): "Deploy site to Paseo" takes an optional `name` input that publishes the branch's app under another name (`-f 'inputs[name]=<label>.paseo'`), so a redesign can be compared with the live site before it replaces it. The preview's product account and chat room differ from the live site's.

### Lessons from live reviews (apply every day)
- Add `[hidden] { display: none !important; }` to the stylesheet.
- Give every grid column `minmax(0, 1fr)` and every input `width: 100%; min-width: 0`.
- Never ask for the payment permission on load. Build `SignerManager` with a `HostProvider` that has `requestChainSubmitPermission: false`, then `requestPermission({ tag: "ChainSubmit", value: undefined })` right before the first signature.
- When the host connects but shares no account, tell the visitor to use "Sign in with Polkadot" at the top right of the page.
- Review at `https://<label>.paseo.li`, inside the host frame, at 500px and about 1280px.
- After a redeploy, paseo.li first shows the cached old version with a "New version available" banner. Press its Reload before judging.
- Never use `window.confirm`, `window.alert` or `window.prompt`: the paseo.li host frame blocks them silently.
- CI screenshots run with reduced motion; check animations in the live review.
- Never rebuild the whole screen on a tap without a transition: in Reserved 1.1 every choice re-created the page, so nothing could animate and photos would reload. Keep persistent nodes (photos, covers) and animate from remembered positions after each render (19 Dec 2026).
- Load nothing that signs on the home page. Keep a read-only chain client for reads (your own contract, other sites' contracts) and connect the signer only when a screen needs it (2026-12-15: Room Draw 1.0.0 asked for the send permission as soon as the home page opened).

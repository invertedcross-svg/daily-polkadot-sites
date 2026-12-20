# Reserved: review

The builder's evidence for each bar, then the independent reviewer's verdicts. The builder does not score the site; the scores are the reviewer's.

## Independent review

### Round 1, 18 Dec 2026 (fresh reviewer, general-purpose subagent with the final review prompt; headings demoted to fit this file, words as written)

#### Reserved: independent final review (18 Dec 2026)

The live site (reserved-dec18.paseo.li) was blocked by this environment's network, so this review is based on the 13 screenshots, the README and hero images, PRODUCT.md, REVIEW.md and the source code.

##### Step 1: first impression (before reading the builder's notes)

**What it is for.** A free booking page and table book for small restaurants. Guests pick a party size, day and time, then manage the booking in a chat in the Polkadot app. The restaurant runs the evening from a timeline of tables.

**Who would use it.** An independent restaurant owner who takes bookings by phone, WhatsApp and a paper book, and that restaurant's guests.

**Would I use it?** As a restaurant, I'd use the phone-bookings book and the evening plan. As a guest, only if I already had the Polkadot app. A browser visitor on the restaurant's shared link gets "You're looking at this in a browser. To book, open … in the Polkadot app and pick restaurant 1". In practice, almost every guest who follows the link from Instagram hits a dead end.

**First thing that looks worse than the reference apps.** The restaurant's phone view. The plan screen (phone-5) is a desktop Gantt chart squeezed into a sideways scroller:
- Tables 1, 5 and 7 show unnamed slivers of bars.
- Hannah's label "Hannah 2 · late 15" is cut by the red "now" line.
- Green and pink have no legend.

Below it, phone-7 repeats the same evening as a column of heavy cards about 110px tall. OpenTable GuestCenter uses dense rows. WhatsApp Business would never make you type `arrived 12` (more on that below).

##### Screen-by-screen problems

**phone-1, home**
- The hero picture is a cropped PNG of the booking form, with "How many people" sliced in half at the top of the phone frame. The desktop hero has the same crop.
- The picture shows the least distinctive part of the product (a form) instead of the chat or the plan.
- The primary button "Add your restaurant" sits at about 40% of screen height, not in the bottom third. The guest path is a small text link, "see your bookings".

**Headline vs. the product**
- The headline "Bookings, with a chat for every table" doesn't match what was built. The README says "a chat for every booking". The code (`bot.ts`) runs one room per restaurant per guest.

**phone-2, home chat**
- The chat is an HTML mock, `chatMock()` in `home.ts`, not a capture from the app.
- It shows options as numbered text ("1. Book 8:00 PM … ") with the guest typing "1". That reads like a phone menu ("press 1"), not WhatsApp, even though the worker actually sends `Actions` buttons.

**phone-3, desktop-2, guest booking**
- The sample banner (amber box plus four step pills) takes about 20% of every phone screen. Its copy is stilted and full of jargon: "Marisol is asleep; the book answers for her. Nothing here touches Paseo."
- The pinned "Book Sat 19 Dec, 8:00 PM for 4" bar covers the time grid. On desktop it hides the selected 8:00 chip, so the time you picked is under the button that names it.
- On desktop, the day chip "7" has a stray dark ring.
- On desktop, the pink "After you book" panel takes half the width to repeat steps already on the home page.

**phone-4, booked**
- The booking card (with a red left border) contains a "What the chat sent you" bubble, which is a card inside a card.
- The bubble ends with "1. Cancel booking" as plain text.
- At the bottom, the pinned button is a half-transparent red pill sitting on top of the "Book another table" heading. It looks broken.

**phone-6, booking detail sheet**
- "Cancel booking" is a full-width saturated red button with as much weight as the primary "Seated", stacked under it. A destructive action is shown as loudly as the main one.

**phone-8 and phone-9/10, phone bookings and sign-up**
- These are fine, sensible forms. "Goes to table 7 (4 seats)" is a genuinely good touch.
- The pill-shaped table preview chips in the sign-up only repeat the counters above them.

**Owner's chat**
- The owner's side of the chat is a command line. `OWNER_HELP` in `logic.ts` reads: "arrived 12: mark booking 12 as seated / no-show 12 / cancel 12 / reply 12 and your message".
- That is the opposite of "like people do today on WhatsApp".

**Hero screenshots**
- They are of the real product (the sample on the live site), but none shows the chat.
- `plan-desktop.png` shows the sample banner's pills ghosting through the see-through header.
- `plan-phone.png` has a blurred ghost shape in the header and unnamed bars cut off at the left.
- The README's only chat image, `proof/app-chat.png`, is a dead link: there is no `proof/` folder.

##### Against the owner's own request

She asked for "a restaurant table reservation platform for any restaurant which wants to sign up and can also send people info/management for their bookings like people do today on WhatsApp".

- **Sign-up for any restaurant:** delivered.
- **Booking page:** delivered.
- **Management:** delivered (the plan and phone bookings).
- **"Send people info/management … like on WhatsApp":** not delivered.
  - The chat has never been run in the app (REVIEW.md "In-app proof: None yet").
  - Today it only appears after adding the worker by hand under Settings → Debug menu.
  - The restaurant's side is typed commands in one shared room.
  - The restaurant has no way to message tonight's guests, send a menu or post "kitchen closes early".

**Copy.** Much better than the rejected idea, but strange lines remain:
- "the book answers for her"
- "Nothing here touches Paseo"
- "Sample: nothing goes on chain"
- "What the chat sent you"
- "pick restaurant 1"
- "late 15"
- the tab "Share and rules"

##### Step 3: gates and checks

**Gate 4, phone first: FAIL.**
- The guest booking page could sit next to OpenTable's diner app.
- The restaurant side couldn't:
  - a squeezed desktop Gantt with clipped, unlabelled bars;
  - a column of heavy cards (phone-7);
  - a card inside a card (phone-4);
  - a sample banner eating a fifth of every screen;
  - a pinned bar overlapping content (phone-3, phone-4, desktop-2).
- The home screen's main action is not in thumb reach.

**Gate 5, chat in the app: FAIL.**
- No proof. REVIEW.md says the chat ran only against the in-memory fake.
- The only chat on the site is an HTML mock with numbered text instead of buttons.
- The owner's room is a command interface.

**Gate 6, explained: FAIL (narrowly).**
- The README's first line and the home headline are clear within ten seconds, and the hero shots are of the real product.
- But:
  - the headline selling point, the chat, has no real screenshot anywhere, and its README link is dead;
  - the crops show clipped labels and ghost artifacts;
  - the first screen never says that guests without the Polkadot app can't book. PRODUCT.md promised the honest limits "on the site's first screen".

**The owner's Fair Shake points**

| Point | Fixed? | Why |
|---|---|---|
| UI on mobile | Partly | The guest page is good; the restaurant phone views are not. |
| Real purpose | Partly | The purpose is real (it is her idea), but the shared link dead-ends for any guest without the Polkadot app, which is nearly all of them. |
| Chat integration | No | Unproven, and the owner's side is a CLI. |
| Hero screenshots | Partly | Real, but no chat, cropped, and one dead link. |
| Why it's useful | Yes | The README's "Why it's useful" is concrete and sourced. |
| Creativity | Modest | A literal OpenTable-lite. The evening plan with the hatched late hold is the one original visual idea. |

**Toy tests (RECIPE.md, "The bar, made concrete")**

- **Pass:**
  - 1: the contract enforces no double booking and no table too small.
  - 2: a guest and a restaurant both act.
  - 5: table fitting is property-tested.
  - 6: nightly service and day-before reminders bring people back.
  - 7: the desktop has its own layout, though the four-card feature row on desktop-1 is template-like.
- **Fail:**
  - **4, the demo is the product.** The core moment (a guest books, says "late 15", the owner sees the table held) has only ever been seen in the sample on the fake chain. Signing `book`, `change`, `late` and `arrived` from the page or the chat is listed under "Untested".
  - **8, it ignores the app.** It fails on evidence: nothing shows it behaving any differently inside the app.
- **At risk:**
  - **3, the Polkadot part is a token, for identity.** Personhood is off by default and has never been read for a verified person. The CASH deposit has never run end to end.

##### Step 4: scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 3 | The headline and lede are clear, but "a chat for every table" is wrong (it is a room per restaurant), the sample banner talks about Paseo, and the first screen hides that guests need the Polkadot app. |
| Visual craft | 3 | A coherent serif-and-burgundy system and a good booking page, but a clipped hero mock, a pinned bar ghosting over content, a clipped Gantt on phone, heavy card lists and ghosting in the hero images. |
| Interaction quality | 3 | A Book button that names the booking, a detail sheet, and auto table assignment for phone bookings are good. But the selected time hides under the pinned bar, Cancel is as loud as Seated, the guest chat is shown as "reply 1" and the owner chat is `arrived 12`. |
| Accessibility | 3 | Axe is clean per CI and the dialogs and labels are sound. But table labels and bar text are about 11–12px, plan bars are about 32px tall (under 44px), and status relies on green vs pink with no legend. |
| Performance | 3 | Unverified: the live site was out of reach. Hero PNGs are 70–100KB and the chain client is said to load after first paint. Nothing measured. |
| Robustness | 2 | The contract has 38 Foundry tests and a smoke run on Paseo. But no real guest booking, change, late notice, deposit or seal between two real accounts has ever run in the app. |
| Depth of Polkadot use | 3 | The contract genuinely enforces the book. CASH deposits are optional and unrun. Personhood is off by default and never read for a real person. Sealing via `deriveEntropy` is untested. |
| App integration | 2 | A real worker exists with `Actions` buttons and notifications, but there is no proof, it needs the Debug menu to install, and the owner's room is a command line. |

##### Step 5: the three changes that matter most

1. **Make the chat real and make it the hero.**
   - Get the worker installable without the Debug menu, and capture the guest room in the Polkadot app with real buttons ("Book 8:00 PM", "Running late", "Cancel"), not typed "1".
   - Replace the owner's `arrived 12` / `reply 12 …` commands with a card per booking (Seated · No-show · Reply) and a "Message tonight's guests" action. That is the WhatsApp-style "send people info" the owner asked for.
   - Put those captures in `proof/`, the README and the home hero, replacing the cropped form.
2. **Run the core flow end to end on Paseo inside the app and record it.** Book with a CASH deposit for six, change the party, send late 15, mark seated and get the refund, with sealed names between two real accounts. That clears toy tests 4 and 8 and the robustness score. In the same pass, give browser visitors on a restaurant's link something useful (the restaurant's phone or WhatsApp, and how to get the app) instead of "pick restaurant 1", and state that limit on the home screen.
3. **Rework the restaurant's phone screens and the copy.**
   - Plan: on phone, lead with dense rows grouped as Late / Arriving next / Seated, with the timeline as a second view with a legend.
   - Sample banner: shrink it to a slim pill.
   - Pinned bar: stop it covering the selected time and the "Book another table" card.
   - Booked screen: remove the card inside a card.
   - Detail sheet: tone Cancel down to a text button.
   - Hero images: recrop them cleanly.
   - Copy: rewrite the stilted lines ("the book answers for her", "Nothing here touches Paseo", "What the chat sent you", "late 15", "Share and rules", "a chat for every table").

Verdict: not yet: gates 4, 5 and 6 fail; toy tests 4 and 8 fail; robustness 2 and app integration 2; no score reaches 4.

## Design review

Gate 8 (docs/design-standard.md). Each round is a fresh general-purpose subagent given the "Design review prompt" in docs/review-prompt.md, the CI screenshots and motion filmstrips, and DESIGN.md. Its words are pasted as written, newest first; headings demoted to fit this file.

Builder's note on round 1 (not the reviewer's words): the screenshots it was given came from CI run 50420620056 (commit 6e3d823), whose `public/hero/` still held the 1.1 "linen and wine" product shots; the new shots of the redesign landed in 4c2ae2a, after it was started. Everything else it judged is the redesign as built.

### Round 12, 20 Dec 2026 (fresh reviewer, failed with no hard fail)

Screenshots from CI on commit 48eb7b9: the now rule kept after its sweep, one warm grade for every photograph, the terrace's phone crop on its tables, ellipses on clipped names. No hard fail applied; concept, motion and distinctiveness scored 4. Summary of the reviewer's findings, in its words where quoted; its scores table and verdict are as written.

- **First impression:** "The phone first screen isn't" a template: "No booking product opens like this." The desktop poster "reads as project software", the guest page as "a competent Resy/Airbnb restaurant page", and the lime "the standard crypto and fintech palette".
- **What a designer would screenshot:** "the phone poster, with the vertical name spines and the 8:10 rule", and "the "Held for you · Reserved" seal drawing its ring and check on the ticket".
- **Weakest screen:** the home page below the poster on desktop (a dead gutter in the guest section, a stretched chat column, the drawn room over the terrace, a two-line footer).
- **Craft faults it listed:** the top bar's "For restaurants" unreadable in light mode after load (a quiet style added in round 12 left dark text on the night ground); the 8:10 pill on the 8 PM label on the phone poster; clipped names; a "·" ending a line of the plan's count; the desktop poster cut at the viewport edge.

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 4 | "The book" is a real idea and shows on the poster, the lane plan and the ticket stub. The guest restaurant page carries none of it and is a generic cover-plus-card. |
| Composition and layout | 3 | The phone first screen is a real composition. Below it on desktop: a 170px dead gutter in the guest section, a chat transcript stretched to 860px with the right third empty, a floor-plan box floating over the terrace, and a two-line footer. The join page's photo panel stops at 800px while the form runs on beside an empty black column. |
| Typography | 3 | Strong poster scale (desktop headline about 110px over a 16px body), tabular times and nice small "PM" suffixes. But League Gothic does every job (logo, headlines, 14px chart names, sheet titles, times), so nothing has a second register. The names on the phone poster are rotated 90° and read sideways. The sub-headlines break into awkward three-line rags at a narrow measure ("Guests book a / table without / …"). |
| Colour and tone | 3 | The night and bone grounds are planned, and amber for late is good. The lime-on-espresso reads as crypto, not citrus. Home light and dark are almost identical. In dark mode the ticket, guest section and poster blur into one brown (home-desktop-dark crop 02). |
| Imagery | 3 | The kitchen pass is excellent and well used. The ceviche is studio stock with a flash look. The only full-bleed photo on home, the terrace, is murky and out of focus on the phone and partly covered by the plan box. The phone home has no photograph until the second screen, and then only inside a product shot. |
| Motion | 4 | A real choreography in the filmstrips: headline rise, bars drawing in, the now line sweeping to 8:10, plan bars wiping in, and the seal stamping and drawing its check. Held back from 5 by the frame-0 grey wash on demo-guest and demo-booked: a light, washed-out frame flashes before the night ground. The interaction motion can't be judged from stills. |
| Craft and polish | 2 | Six faults: the invisible "For restaurants" button in light mode; the "8:10" pill on the "8 PM" axis label; clipped names in the lanes; data that disagrees (held until 8:30 PM in the home chat against 8:15 PM on the plan; "Mrs Alvarez" against "Mrs Álvarez"); a dangling "·" at a line end in the plan's stat line; the desktop poster cut at the viewport edge. |
| Distinctiveness | 4 | The phone poster with vertical spines and the drawn seal could not be swapped onto another daily site. On desktop the poster becomes a generic Gantt, and the guest page is a Resy lookalike, which keeps it off 5. |

Its five changes, in order: (1) fix the broken first impressions (the top bar's pill, the frame-0 wash, the 8:10 pill's place); (2) the poster as a ruled ledger, not a Gantt, fitted or visibly bled at 1280; (3) recompose the home page below the poster on desktop and end on the night closing; (4) the lane plan as crafted as the poster (sticky names, one set of sample data, the count in unbroken groups); (5) a warmer, lower-chroma citrus in place of the lime, grounds stepped further apart in dark mode, the terrace re-cropped with the drawn room off it.

Verdict: fail: no hard fail applies, but four criteria and craft score under 4 (composition and layout 3, typography 3, colour and tone 3, imagery 3, craft and polish 2).

Builder's note on round 12 (not the reviewer's words): the top bar's pill is filled again, the 8 PM label steps aside under the 8:10 pill on a phone, the plan's count is set as two unbroken lines, and the dark ticket is lifted a step, in the commit after this verdict.

### Round 11, 20 Dec 2026 (fresh reviewer, failed)

Screenshots from CI on commit a54a86b: the poster's payoff on the phone's first screen, names pinned on the owner's lanes, the guest page's form first on desktop, lime kept for fewer jobs, one dark ground across the guest screens' top. Summary of the reviewer's findings, in its words where quoted; its scores table and verdict are as written.

- **First impression:** "The first screen, no" template: "Nobody else in this category draws that." Below it, the three statement-paragraph-object sections and the guest page read as familiar patterns. What a designer would screenshot: "The phone home poster", then "the hour-by-hour time grid on the booking card".
- **A real bug found:** with motion on, the poster's lime now rule vanished after its sweep (the keyframes ended on the resting opacity of 0), and its pill read 8:10 while the rule was still travelling.
- **Hard fail 6:** the flash-lit ceviche with a cobalt plate, the red tungsten kitchen and the street terrace read as three shoots; the terrace's phone crop loses its laid tables.
- **Other notes:** clipped names without an ellipsis on the plan; the late party drawn solid amber where DESIGN.md still described a hatched ribbon; an orphaned "· 1 running late"; two bone pills on the phone's first screen; the confirmation sheet still a key-value sheet; the page ends on two footer lines.

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 4 | "The book" is an idea about the subject and is legible on the home poster, the owner's lane plan, the phone-bookings lanes and the ticket stub. It weakens exactly where the guest is: the restaurant page shows no book at all. |
| Composition and layout | 3 | The first screen is a real composition on both sizes, and the desktop poster bleeding off the right edge is good. Below it: four sections run the same statement, paragraph, object formula; "Never double-booked." leaves the right half of desktop empty, and the chat transcript is a 920px left column with a dead right third; the product-shot crop slices the time grid through the "6 PM :00 :15" row; the page ends on a two-line footer floating in cream; the phone hero has two identical bone pills competing; on demo pages, 240px of narrator chrome sits above the cover. |
| Typography | 3 | The poster type and the hour-by-hour time grid are strong, and the scale clears 2.5× on phone and 4× on desktop. But one condensed face at one weight does every job; all four section headlines are the same size and treatment; bar names clipped without an ellipsis; the plan's stat line wraps to an orphan "· 1 running late"; the hours range dash sits high; a straight apostrophe in "You're booked" in the ticket chat. |
| Colour and tone | 3 | The dark moments are planned and dark mode steps its grounds well. But lime is the answer to everything. In light mode the accent goes to a forest green, and the pale-lime dashed stay box looks unfinished. The photos' cobalt and blood-red casts fight the espresso and bone palette rather than belonging to it. |
| Imagery | 3 | Photography is present, credited and served properly. But the cover is a cliché martini-glass ceviche on a black void; the terrace shows street and car lights; the kitchen is graded so red that the join header is mud. These read as three stock sources, not one night, and the terrace's phone crop loses its subject (hard fail 6). |
| Motion | 3 | The entrances are choreographed (headline lines, bar wipes, photo settle from blur, seal stamp and draw). But the bold move's now line disappears after its sweep (opacity keyframe bug) and its pill reads "8:10" while the line is at 5:40. The 0ms frames of the demo pages show a pale grey veil over the dark page before the photo settles. The signature moment starts from a static key-value sheet. |
| Craft and polish | 3 | Sticky names claimed but not built, and the late party's specified hatch and outline not built (solid amber instead). Also: in dark mode, the sticky Book bar is a darker stripe cutting across the card; the "Add another booking" underline runs into its + circle; the confirm and detail sheets have unbalanced empty space under their buttons; the phone broken-link page has a cream header bar over a night page in light mode; the stylesheet is layered "rounds" with dead rules underneath. |
| Distinctiveness | 4 | The poster could not be mistaken for any other daily site or a template, and it lands on the first screen at both sizes. It is carrying the whole site alone. |

Its five changes, in order: (1) fix the now rule so it stays, and let its label count up to 8:10 as it travels; (2) put the book on the guest's restaurant page (a slice of the evening with other parties as outlines, the narrator chrome collapsed); (3) make the confirmation sheet the ticket, with the seal stamping into it in place; (4) one night of photographs under one grade, with a phone crop of the terrace that keeps its tables; (5) recompose the home page below the poster and end it on a night band.

Verdict: fail: hard fail 6 (stock photos that don't belong together, and the terrace's phone crop loses its subject); composition and layout 3, typography 3, colour and tone 3, imagery 3, motion 3, craft and polish 3.

### Round 10, 20 Dec 2026 (fresh reviewer, failed with no hard fail; the first round with none)

Screenshots from CI on commit 4da198d: the owner's side as the book (the kitchen pass lifted, "By time" as a ruled column), the seal's ring words back, curly quotes, the plan's key clear of its sheet. No hard fail applied; concept, typography, motion and distinctiveness scored 4. Summary of the reviewer's findings, in its words where quoted; its scores table and verdict are as written.

- **First impression:** the home first screen is not a template: "A night-black sheet with twelve table columns, guest names set as vertical spines and a lime "8:10" now line is not something a template produces." What a designer would screenshot: "The phone poster", and second "the ticket with the "Held for you · Reserved" seal stamping down."
- **Weakest screen:** the guest's restaurant page, "the Airbnb listing and Resy venue pattern almost exactly", with the time lane's hours stopping at 9, the party row cut at 5 without a cue, the chairs bunched on one side, the dark card close to its ground, a cream header against the black narrator strip, and "After you book" above the form on desktop.
- **Other notes:** the poster's payoff (the 8:10 rule, the late party) sits below the phone's first screen; "Camila's group" mangled on its spine; names cut under the table column on the owner's lanes; lime used for too many jobs in dark mode; the home page's only photograph far down; the drawn room fighting the terrace photo's tables.

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 4 | "The book" is an idea about the subject and shows up on four screens (home poster, Tonight's plan, Phone bookings lanes, the guest's dashed stay) plus the ticket stub. It is weakest exactly where guests are: the restaurant page is a generic cover and card. |
| Composition and layout | 3 | On the phone the home's first viewport is the headline over the empty 5–6 PM rows; the poster's payoff is below the fold. On desktop "Never double-booked." runs to within about 18px of its paragraph. The chat section on desktop leaves the right 30% empty. demo-guest on desktop puts "After you book" above "Book a table". The page ends on a two-line footer. |
| Typography | 4 | League Gothic at poster size against a 16px Inter Tight body is real drama on desktop (about 6x). The written-out time grid and the vertical spines use the condensed figures well. Held back by the mangled "Camila -   s group" spine on the first screen and 11–12px bold labels ("How many people", "Day") that feel undersized next to the display face. |
| Colour and tone | 3 | The night, bone and amber ramps are real, and dark mode steps its three grounds lighter, which is good. But lime does too many jobs in dark mode: the headline, the guest's chat lines, sender names, the plan stats, the "Different hours on some days" link, the seal and the now line. The guest card in dark mode nearly disappears into its ground. Light-mode guest screens have a cream header slammed against a black narrator strip. |
| Imagery | 3 | The grade is consistent and the phone crops are right. But the home page's only photograph is 4000px down. The terrace reads as generic stock (a street café, car lights). The line-drawn table plan is pasted over the photo's real tables and fights them. The studio-flash ceviche and the ambient interiors are two shoots. |
| Motion | 4 | A choreographed home entrance with the poster drawing in, a plan wipe with the now line sweeping, and a seal that stamps with rotation on demo-booked: a real signature moment. Minor: frame 0 of home shows a grey header band before it goes night, and the first 150ms are an empty black screen. |
| Craft and polish | 3 | Several defects visible in screenshots: the apostrophe broken in the vertical "Camila's group" spine; the plan and phone-booking bars losing names under the table column ("a Méndez", "amila's group"); the time lane's hour labels stopping at 9 and clipped at the top; the party row cut at 5; a smeared shadow and ghost band under the light-mode ticket on demo-booked; the header seam on guest screens. |
| Distinctiveness | 4 | The night-book poster could not be swapped onto another daily site, and the seal is ownable. Below it, the guest page and the desktop sign-up fall back on familiar listing and sign-up layouts. |

Its five changes, in order: (1) the poster's payoff inside the phone's first screen; (2) the type in the lanes (punctuation that turns with the letters, names pinned to the visible start of each bar); (3) the guest page as the book (the evening lane as the card's main picture, an overflow cue on the party row, chairs spread round the table, no "After you book" above the form); (4) the photography as one shoot, and the drawn room off the photograph; (5) lime kept for now, the seal, selection and the progress rail, one ground across the guest screens' top, the promise on its own row, a lifted dark card, a tighter ticket shadow, a composed close to the page.

Verdict: fail: no hard fail applies; composition and layout 3, colour and tone 3, imagery 3, craft and polish 3

### Round 9, 20 Dec 2026 (fresh reviewer, failed; after the round 8 fixes)

Screenshots from CI on commit 14cd166: 25 words on the phone's first screen, sheets headed by the fact itself, plain chapter numbers, larger poster names drawn in after the headline, paper day pills, phone bookings keeping the new booking in view. Hard fails 1 and the sheet labels cleared; one copy habit remained. Summary of the reviewer's findings, in its words where quoted; its scores table and verdict are as written.

- **First impression:** "Not on the first screen" a template: "The phone home opens on the night's sheet standing upright ... No template does that." Past the first screen, the restaurant page is the listing pattern and the desktop plan "a resource-scheduler Gantt chart over a list with green pill badges".
- **Weakest screen:** the owner's side on a phone: the kitchen-pass cover "graded so dark it reads as brown mud", names losing their first letters under the sticky table column, "By time" a generic list with green pills, the step strip cut mid-chip.
- **What a designer would screenshot:** "The phone poster: the upright book with vertical names on the spines and the lime now line crossing at 8:10. It is a real bold move and it lands on a phone."
- **Hard fail 8:** the deck under the headline, "Guests book in the Polkadot app. You run the book.", read as a two-beat line with a pun.
- **Other notes:** three two-column splits on desktop home; straight quotes and apostrophes; the seal reads as a success check, not a stamp; the ceviche's light; the guest cover's pale first frame; "held until" 8:30 PM in the home chat against 8:15 PM on the plan.

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 4 | "The book" is an idea about the subject and shows up on home (poster), plan (lanes), phone bookings (dashed new bars) and the guest card's evening lane. |
| Composition and layout | 3 | Strong phone first screen. Then three two-column splits on desktop home; the chat section leaves the right third of the desktop empty; "After you book" sits above the form on the desktop guest page; the footer is two grey lines with no closing moment. |
| Typography | 3 | League Gothic at scale and the "5 PM :30 :45" time grid are good. But the phone headline doesn't use the width; quotes and apostrophes are straight everywhere ("Mum's birthday", "Camila's group", "You're"); League Gothic is cramped at bar size ("Tom 2"). |
| Colour and tone | 3 | A planned night ground and a lit dark mode. But lime on near-black reads as fintech or crypto, not Calle Ocho. The light guest page is cream, ink and one green. The owner's side ignores the light theme entirely. |
| Imagery | 3 | The ceviche cover is strong on its own. The kitchen pass is crushed to mud on the plan and phone-bookings covers. The ceviche (flash, cool plate) doesn't share the terrace's light. Error and generic covers are blurred washes. The footer credits two of the four photographers. |
| Motion | 3 | A real staggered entrance on all four filmstrips and a now-line sweep. But the 0ms frame of the guest page washes the cover in a pale grey placeholder instead of its near-black dominant colour, and the signature moment lands as a check in a circle, not the stamped seal the spec promises. |
| Craft and polish | 2 | Visible collisions and clipping, and stray content and component errors (full list in change 1 below). |
| Distinctiveness | 4 | The upright phone poster can't be mistaken for another daily site or a template, and a designer would screenshot it. Desktop and the owner's screens dilute it. |

Its five changes, in order: (1) a craft pass (column gap beside "Never double-booked.", the plan's legend outside its box, sticky names under the table column on phone bookings, the step strip opened on the active chip, no drag handle on desktop sheets, a defined shadow under the light ticket, curly quotes, one "held until" time, all photographers credited); (2) the poster as a poster at both sizes (the phone headline across the full measure, one plain deck sentence, desktop rows taller with spines and large faint hour numerals); (3) the owner's side as the book (a regraded kitchen cover, "By time" as a ledger, a paper version of the plan); (4) the seal as a stamp with ring text on a perforated stub, and the cover's dominant colour at 0ms; (5) a middle of the home page where no two sections share a structure, ending on the night's book at closing time.

Verdict: fail: hard fail 8 (two-beat deck "Guests book in the Polkadot app. You run the book." on the home first screen); composition and layout 3, typography 3, colour and tone 3, imagery 3, motion 3, craft and polish 2

Builder's note on round 9 (not the reviewer's words): the deck was replaced with one plain sentence, "Every booking from the Polkadot app lands in your book.", in the commit after this verdict.

### Round 8, 20 Dec 2026 (fresh reviewer, failed; the first round with the book as the first screen)

Screenshots from CI on commit 8e33b67: the night poster as the home page's first screen, the guest's booking card beside the stub, the chat as one column, the terrace with the drawn tables for restaurants, the owner's plan drawn like the poster. Concept, motion and distinctiveness reached 4. Summary of the reviewer's findings, in its words where quoted; its scores table and verdict are as written.

- **First impression:** "The home page is neither" a template nor another product. "The poster of lanes on night ground is not a template move, and I can't name another booking product that leads with it." Below it "the product gets more generic". What a designer would screenshot: "the desktop home hero ... It is ownable and comes from the subject."
- **Weakest screen:** phone bookings on a phone: the lanes clipped at about 7:45 PM, so the bookings being typed in fall off the right edge; names cut mid-word.
- **Hard fail 1:** 38 words above the fold on the phone home (headline, the sentence, the button and a two-line caption).
- **Hard fail 8:** "Book Cevichería Marisol" as a small title over "Saturday 19 Dec, 8:00 PM" in the booking sheet, and "Luis, 5:30 PM" over "Saturday 19 Dec, 5:30 PM" in the plan's detail sheet. Borderline, not counted: "01" to "04" in lime on the sign-up.
- **Other notes:** the phone poster's vertical names too small; the poster drawn by 150ms, before the headline; lime reads as fintech neon in places; seven solid lime day pills on the sign-up; guest chat lines green in light mode read as links; the kitchen-pass header mostly black; the product shot cut through a row.

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 4 | "The book" runs through the home poster, the guest's time lane (the dashed stay), tonight's plan and phone bookings. The guest's ticket and seal are the one place it turns into a generic check-ring confirmation. |
| Composition and layout | 3 | The desktop hero poster is a real composition. Elsewhere: on desktop the chat section is held to about 920px, leaving the right third of a 1280 screen empty. The home's product shot slices the booking card through the "6 PM :00 :15" row. Phone sections fall back to headline, two lines, visual, three times in a row. The phone lane charts clip bars to slivers. |
| Typography | 3 | League Gothic at poster size is dramatic, the scale is well over 4×, and headlines are plain. But the condensed face is pushed down to tiny UI sizes: vertical names in the phone poster at about 10 to 11px, ":30 :45" in the time grid, times in the "By time" column. The 9 PM gridline cuts through the "8:00 to 10:00" stay label. On the broken-link desktop page the "p" of "part" nearly touches the paragraph below. |
| Colour and tone | 3 | Night ground, warm paper, lime, with amber kept for status, and dark mode lit in three warm steps (good). But lime on near-black reads as fintech neon, not Calle Ocho. The join form's seven solid lime day pills are the loudest thing on the site. In light mode the guest's chat lines turn forest green and read as links. The guest booking page is still cream plus one green. |
| Imagery | 3 | The ceviche cover is strong and well cropped tall for phones. But the home shows photography only as a mockup thumbnail and a dimmed, blurred terrace band, which on a phone is a soft curtain. The kitchen-pass header on the owner's side is mostly murky black. |
| Motion | 4 | Filmstrips show a real system: the page fades up, the photo settles from its blurred placeholder, the booking card rises, plan bars wipe in left to right with the now line sweeping to 8:10, and the seal ring and check draw in by 1200 to 2000ms. Held back from 5: the home poster is fully drawn by 150ms (too fast to see, and ahead of the headline), and the "stamp" reads as a fade. |
| Craft and polish | 3 | The phone lane charts truncate names ("Ros", "Jorg", "Sofía Ménde") and hide new bookings off-chart. The time lane's axis stops at 9 while the stay runs to 10. The sheets repeat the time ("Luis, 5:30 PM" over "…5:30 PM"). The light-mode header stays a cream bar over the dark broken-link page. The step-chip strip opens cut mid-chip ("ooked"). On desktop the seal ring crowds the ticket's top-right corner. |
| Distinctiveness | 4 | The night drawn as a poster is ownable and comes from the subject; no other daily site or booking product leads with it. The guest flow under it (card, ticket, chat) could swap logos with Resy or Airbnb. |

Its five changes, in order: (1) bring the phone first screen under 30 words and make the poster readable at phone size, with the headline landing first and the bars visibly drawing in; (2) make the phone lane charts show what matters (open the plan with now a third in, keep the booking being typed in view, fade the right edge); (3) remove the small titles over the sheets' big dates, and drop the lime leading-zero numerals on the sign-up; (4) give the photography a real job on the home page and lift the kitchen-pass crop; (5) retune the colour (lime only for now and the stay, paper day pills, ink chat lines in light mode, the legend's marks in "By time") and restage the confirmation as a stub torn from the book.

Verdict: fail: hard fail 1 (38 words above the fold on the phone home), hard fail 8 ("Book Cevichería Marisol" and "Luis, 5:30 PM" as small labels over the sheets' date headings); composition and layout 3, typography 3, colour and tone 3, imagery 3, craft and polish 3.

### Round 7, 20 Dec 2026 (fresh reviewer, failed; after the round 6 fixes)

Screenshots from CI on commit ce28bd5: the night poster upright on a phone, the guest's booking card as a page of the book, one plain hero line, the ticket band on the grid, the chat band ruled as the book's margin, the broken link full bleed. The reviewer's words follow as written, headings demoted.

#### Step 1: First impression (before reading the team's notes)

**The idea in one sentence.** A restaurant's night drawn as a booking sheet: tall condensed type and lime on night ground, with Saturday at Marisol laid out as lanes of parties.

**Would I mistake it for a template or another product?** Below the hero, no. Above it, yes. The phone and desktop first screen is a darkened stock restaurant photo, a giant condensed sans headline ("One book runs the whole night."), one grey line, a cream pill and a product card. That is the stock 2025 Framer hospitality hero. Swap the logo and it could be a wine bar, a supper club or a POS startup. The first screen says nothing about "the book". The idea only shows up one scroll down.

**The single weakest screen.** The home page's restaurant band on desktop ("A restaurant is set up in minutes.", home-desktop-light, around y 4600 to 5080):
- A headline over a kitchen photo that is graded almost to black.
- Three equal columns under hairlines, each opening with a bold phrase: "Set the hours and the tables." / "Share one link." / "Run the night from the till."
- An underlined arrow link.

This is the template value trio with borders swapped for rules. It is also the band that is meant to sell the product to the owner. The error page on desktop comes a close second (broken-link-desktop): a blurred photo panel that stops 160px short of the right edge and leaves a cream strip, a headline with no full stop, a paragraph, a pill and a link.

**What would a designer screenshot and send to a friend?** One thing: the night poster on the phone (home-phone, around y 1690 to 2500). The twelve tables are upright columns, each party is a paper spine with its name set vertically, Hannah's late spine is amber, and a lime 8:10 rule cuts across. That is an object no booking product has. The desktop version of the same poster is a standard Gantt chart with cream rounded bars, and it would not get sent. The guest page's timetable ("5 PM :30 :45 / 6 PM :00 :15 …" set in League Gothic) and the party picker (a table from above that gains a chair) are good details but not screenshot-worthy. So the product is not "safe" overall, but the bold move lands on one breakpoint only.

#### Step 2: Does it deliver the team's intent?

Partly. Where it falls short:

- **The concept ("The book") is strong on paper and visible in three places:** the phone poster, the owner's lane plan and the ticket stub. Three things work against it:
  - **The first screen doesn't carry it.** Key screen 1 is a terrace photo with a headline and a screenshot. The bold move sits a full scroll below a conventional hero, so the stranger's five seconds go to the generic part.
  - **The poster and the product's plan don't match.**

    | | Home poster | Owner's plan (demo-plan) |
    |---|---|---|
    | Seated parties | Solid paper spines | Dark sage-green fills |
    | Names | League Gothic | Inter Tight |
    | Late party | Solid amber | Outlined, with a hazard-striped ribbon |

    The art direction says "the same plan, at working size, is the owner's screen". It isn't the same picture, so the bold move reads as marketing art rather than the product.
  - **DESIGN.md contradicts the build.** "Composition idea" still says "the name or the promise set over it in a big serif", and Key screen 5 says chat messages are "in the serif". There is no serif; it is League Gothic and Inter Tight. A second designer executing this art direction would build the wrong thing.
- **Composition.** "The card over the picture" is delivered on the guest page (phone) and the home hero. On desktop, the guest page (demo-guest-desktop) abandons it for a 50/50 split. It then puts an "After you book" paragraph, with a rule over it, *above* "Book a table", so the explanation outranks the form.
- **The ledger idea** (Key screen 7, "a bone band ruled like a ledger page"): the rules aren't registered to the text.
  - In home-phone the rules cut through "8:00 PM on Saturday is free for 4." near its baseline.
  - The date dividers ("Thursday, 11:04 PM") draw a second rule 30px above a ledger rule, so they double up.
  - The time chips "7:45 PM" and "8:15 PM" knock gaps out of the rules.

  A ledger that doesn't line up reads as a bug, not paper.
- **Imagery** promises "one grade covers every frame … so five photographers' frames read as one night". They don't:
  - The ceviche is flash-lit on black with a cool blue plate and napkin.
  - The terrace is ambient tungsten amber.
  - The kitchen pass is a dim red-brown.
  - The kitchen pass carries the whole owner side on four screens (home band, plan, phone bookings, sign-up), always graded close to black, and on the phone plan cover the lamps' heads are cropped off.
  - The candle photo only appears blurred to nothing on the error page.
- **Motion** matches the spec where the filmstrips can show it:
  - Home: the hero photo settles, the headline rises, then the line, button and card follow, settled by about 600ms.
  - Booked: the card rises and the seal lands by 600ms.
  - Plan: the bars wipe in and the now line sweeps before its pill appears.

  DESIGN.md admits the guest screen "re-renders on every tap" and patches the glide and roll back in from remembered positions. That is allowed, but fragile.

#### Step 3: Hard fails (section 6)

1. **Banned first screen, or 30+ words above the fold on a phone: no.** About 27 words: wordmark, "For restaurants", the 6-word headline, the 13-word line, the 4-word button and "Cevichería Marisol" at the fold. There is no eyebrow and one button. It is, however, the banned skeleton's close cousin (headline, paragraph, pill, then a product screenshot) laid over a photo.
2. **No photography or illustration: no.** Four Pexels photos plus drawn tables and the seal.
3. **Nothing animates on load or on the main interaction: no.** Load entrances are visible in all four filmstrips, and the booked card plus seal landing is visible in motion-demo-booked.
4. **Value section of equal bordered cards: no** in the strict sense. The kitchen band's three ruled columns with bold lead-ins are the same pattern minus borders (see 7).
5. **One accent on cream: no**, narrowly. Lime is the only accent, but the night ground, the photos and the amber status carry real tonal weight. The light-mode paper sections are still cream plus lime.
6. **Stock photos that don't belong together, or a phone crop that shows a sliver: no**, narrowly.
   - The flash-lit, blue-plated ceviche visibly comes from a different shoot than the tungsten terrace.
   - The phone crop of the kitchen pass in the home band puts its only subject (the heat lamp) behind the headline, with 300px of near-black above it.
   - It isn't a sliver, but it fails the spirit of "one shoot, one grade".
7. **A screen I'd call a template: yes.** The home page's restaurant band on desktop is the template value trio: headline over a darkened photo, three equal columns that each open with a bold sentence, and an underlined arrow link. The error page on desktop is the generic photo/headline/paragraph/pill/link stack, with a broken full-bleed on top.
8. **Stock AI habits: yes.**
   - **The section kit**, on home desktop. "Guests book a table without making an account." is a two-column split (object left; headline, paragraph and small print right). It is followed directly by "Guests change plans in the chat.", another two-column split mirrored (headline and paragraph left, object right). The standard says "no two in a row share a structure", and a mirrored split is the same structure.
   - **Tiny spaced capitals**, on the booked screen and the home ticket band. The seal's ring text "HELD FOR YOU · RESERVED · HELD FOR YOU" is set at 8.2px with 1.1px tracking (style.css `.seal-text`) and is illegible at real size. The art direction does name the seal (reference 9), so I note this rather than count it. It is still ornament text no one can read.
   - **Leading-zero numbering**, on the join form: "01 Your room / 02 Your hours / 03 Your tables / 04 House rules" in large lime numerals. The art direction gives a reason ("here the order is real"), and the standard allows numbered steps, so not counted. But the zero padding is the decorative tell, and the parts can be filled in any order.

   Not found:
   - Italic or coloured-word emphasis inside a headline. "Never double-booked." is set wholly in lime, which the art direction names as "the big promise".
   - Two-beat headlines.
   - Eyebrows over headings.
   - Tilted devices.
   - Glow and glass, apart from an ordinary sheet backdrop blur.
   - Em dashes and "seamless"-type words.
   - Filler furniture. Note that dead CSS for `.eyebrow`, `.kicker`, `h1 em` italics and a vertical `.hero-scroll` hint is still in style.css. It doesn't render in these states, but it is the old kit waiting to come back.

#### Step 4: Scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | "The book" is a real idea from the subject, and the phone poster and ticket stub show it. But the first screen is a generic restaurant-photo hero, the product's plan is drawn in a different language from the poster, and DESIGN.md still describes a serif that isn't there. |
| Composition and layout | 3 | The phone home has real rhythm (photo, then paper card, then full-bleed night poster, then paper, then ledger band, then photo band). Desktop falls back to mirrored splits, a three-column trio, a chat band whose paragraph floats alone mid-column, and a guest page with "After you book" above the form. |
| Typography | 3 | Dramatic scale (hero about 130px on desktop, about 60px on phone) and lovely timetable numerals. But: primary buttons come in two type systems (League Gothic "Book Sat 19 Dec, 8:00 PM for 4" on a squared slab vs Inter Tight "Book", "Save 2 bookings", "Add my restaurant" on pills); "Never double-booked." breaks as "double-/booked." on desktop; the seal text is unreadable; and condensed gothic over photo plus a neutral grotesk is today's stock "bold" pairing. |
| Colour and tone | 3 | Night ground, paper and lime, with amber for late, is coherent. But dark mode is nearly identical to light on most screens. "Light" on the demo screens is just a cream header slab sitting on a black narrator strip and a black cover, a visible seam. The plan's dark-green-on-black bars are muddy. |
| Imagery | 3 | Real, night-time and people-free, but it isn't one shoot: flash-lit cool ceviche vs a tungsten terrace vs a near-black red kitchen. The kitchen pass is reused on four screens and graded until the lamps barely read. The candle photo shows only as blur. |
| Motion | 3 | The filmstrips show a correct but generic rise-and-fade stagger on every route. The signature moment is an 80px seal landing in a card corner at 600ms: it isn't the most memorable 600ms in the product, and nothing about it tells the story of the book. |
| Craft and polish | 2 | Visible defects in the shipped screenshots: on join-form desktop the table steppers overlap their labels ("6 for 2" sits under the − button in all four); on broken-link desktop the photo panel ends 160px short of the right edge; the home ledger rules are misregistered and doubled; the home phone product card is guillotined mid-row ("6 :00 :15" half-visible); the plan cover orphans "running late"; the plan lanes show a 6px sliver of Luis's bar at table 5. |
| Distinctiveness | 3 | The vertical poster on the phone is ownable. Remove it and the rest (dark photo hero, giant condensed sans, lime on black, pill buttons, ruled splits) could swap logos with any 2025 hospitality template. On desktop even the poster becomes a Gantt chart. |

#### Step 5: The five changes that would most improve it

1. **Make the book the first screen.**
   - Replace the terrace-photo hero on the home page with the night poster itself, full-bleed from the top on a phone: the twelve upright lanes drawing down the screen on load, the lime 8:10 rule landing last.
   - Set "One book runs the whole night." across the top of the sheet, where the table numbers sit, with the single button pinned at thumb height over the lanes' lower edge.
   - Move the terrace photo down to the restaurant band, where it can breathe.
   - On desktop, keep the lanes horizontal but let them run edge to edge and off the right side like a sheet larger than the screen, not a contained chart.
   - Why: the bold move currently starts a scroll late, and the hero is the most template-like part of the product.
2. **Draw the owner's plan in the poster's language** (demo-plan, demo-plan-detail, demo-phone):
   - Seated parties as solid paper bars with names in League Gothic; parties to come as outlined bars; the late party as solid amber with the held stretch as an amber outline extension. Drop the sage-green fills and the hazard ribbon.
   - On phones, use the poster's upright lanes for "By table" instead of a horizontally clipped chart that shows slivers at the left edge.
   - Why: the concept claims the poster is the product. Right now they are two different drawings, and the bold move reads as marketing art.
3. **Fix the craft defects before anything else ships:**
   - **Join form, desktop:** give the "6 for 2" counts a fixed label column so the −/+ buttons never cover them.
   - **Error page, desktop:** make the photo truly full-bleed and add the full stop to its headline.
   - **Home chat band:** put the ledger on a real baseline grid. Set the transcript's line-height to the rule pitch (for example 40px) so every line sits on a rule, make the date dividers replace a rule rather than add one, and stop the chips from knocking gaps out of the rules.
   - **Desktop typesetting:** set "Never double-booked." with `hyphens: none` and a column wide enough for one or two clean lines.
   - **Buttons:** pick one primary button (one face, one radius) for "Book Sat 19 Dec…", "Book", "Save 2 bookings" and "Add my restaurant".
   - **Plan cover:** let the plan cover's stats line wrap at a "·" boundary, not mid-phrase.
   - **Seal:** cut the seal's ring text or set it at a readable 11px+.
   - **Ticket shadow:** replace the ticket's grey smudge shadow on cream with a tight contact shadow.
4. **Recompose the middle of the desktop home page so no two sections share a structure:**
   - Ticket band: show the ticket alone, centred and at poster scale (the time as large as the poster headline), with one sentence under it.
   - Chat band: make it a full-width ledger page whose transcript runs the whole measure.
   - Restaurant band: replace the three-column trio with the product doing the set-up. Show the sign-up's drawn tables appearing one by one (two-tops, four-tops, six-tops springing in) beside a single statement.
   - Why: the mirrored splits and the ruled trio are the section kit and the template trio, and the bold drawn-table illustration already exists on the join form but is buried there.
5. **Make the photographs one night, and give the signature moment weight:**
   - Replace the flash-lit, blue-plated ceviche with a tungsten-lit dish from the same light as the terrace, or apply one shared duotone grade (warm black to amber) across every photo so the blue goes.
   - Give the owner's side a second kitchen or service frame so the kitchen pass isn't on four screens, and lift its exposure so the heat lamps and tickets read.
   - On phone, set the kitchen photo's focal point so the lamp sits above the headline.
   - For the signature moment, let the booked ticket tear off the book along its dashed perforation, as the stub the concept promises, with the seal landing as the last beat. Today's 80px stamp in a corner doesn't carry it.

Verdict: fail: hard fail 7 (the restaurant band on desktop home, and the error page on desktop), hard fail 8 (the two-column split repeated twice in a row on desktop home); concept and art direction 3, composition and layout 3, typography 3, colour and tone 3, imagery 3, motion 3, craft and polish 2, distinctiveness 3.

### Round 6, 20 Dec 2026 (fresh reviewer, failed; the first round on "The book" rework)

Screenshots from CI on commit 00eb156: League Gothic and Inter Tight with one lime accent, the night drawn as a poster, the ticket as a flat object, no italics or labels over headings. Hard fails 7 and 8 remain; craft fell to 2. The reviewer's words follow as written, headings demoted.

#### Design review: Reserved (apps/2026-12-18-reserved), screenshots from 00eb156a

#### Step 1: First impression (before reading the team's notes)

**What is the idea, in one sentence?** A restaurant's night is one book: guests write into it from their phone, the owner runs service from it, and the product draws that book large in tall condensed type over warm, dark restaurant photography.

**Would I mistake it for a template or another product?** It no longer looks like the fourteen-site template, and that is real progress. It does look like a good Webflow or Squarespace hospitality theme: a tall gothic display face over a dark bokeh photo, a cream pill button, a lime accent. Below the cover, the guest's booking card (`demo-guest`) could pass for Resy's, OpenTable's or a Calendly widget restyled. It has beige chips, date tiles, a three-column time grid, outlined inputs and a black pill. Nothing in it comes from "the book".

**The single weakest screen:** the night poster on the phone home page (`home-phone-*`, around y 1700 to 2400). It is the bold move, and on the main device it is broken:
- It shows only 7 PM to 9 PM, so you see a cropped stretch of a Gantt chart, not "the whole night".
- Bar fragments leak to the left of the sticky table-number column. Clipped names "rs", "fía" and "mil" sit beside tables 7, 9 and 11, and "mil" runs into the "11".
- Most bars are cut off and have no name.
- The lime "8:10 PM" pill sits on top of the "8 PM" tick label.

The one thing meant to be screenshotted is the one thing that looks unfinished.

**What would a designer screenshot and send to a friend?** Two things, nearly:
- **The desktop first screen.** "The whole night, in one book." is set at about 130px in League Gothic over the terrace, and the restaurant's booking card stands upright in the photo's right-hand columns with its foot running off the edge.
- **The dark ticket.** "Sat 19 Dec / 8:00 PM" is set huge with the lime "Held for you · Reserved" seal. The ticket earns its place.

The desktop poster almost joins them, but it is drawn as a dashboard (hairline grid, 20px names, muted sage bars) and not as a poster.

#### Step 2: Does it deliver the team's intent?

| Claim in DESIGN.md | Delivered? |
|---|---|
| **Concept, "The book"** (the guest keeps a stub, the owner works in it, the chat is the margin) | **Partly.** The poster, the owner's lane plan, the phone-bookings lanes and the ticket all speak it. The guest's booking card, the centred "Guests book a table without making an account." section and the butter-yellow chat band don't. The book shows on half the screens, and the half a guest sees most is the generic half. |
| **Composition, "the card over the picture"** | **Yes** on the restaurant cover (phone and desktop) and on the desktop hero. **But** the desktop restaurant page leaves the left column empty under the photo for about 650px (`demo-guest-desktop-light`, y 880 to 1550), because the cover isn't sticky. |
| **The bold move: the night's book as a poster, full width** | **Under-delivered.** On desktop the headline "Saturday at Cevichería Marisol" takes the left 430px and leaves about 700px of empty black beside it. The lanes below are the product UI at screenshot scale, not a poster. On phone it is a broken crop (Step 1). |
| **Type: League Gothic for the book's voice, Inter Tight for reading** | **Yes**, and it is the strongest decision. Display-to-body ratio is about 7x on desktop and about 3.3x on phone. |
| **Colour: night and paper, lime for the now line, seal and promise; dark moments planned** | **Mostly in light mode.** In dark mode the poster band, the guest/ticket section and the page ground all become the same near-black. The planned light/dark rhythm vanishes, and the ticket loses its edge. |
| **Motion table** | **Mostly, with one overrun.** Home hero settles by 600ms ✓. Guest card rises ✓. Seal stamps and rotates in between 600 and 1200ms ✓. On `demo-plan` the bars and the now pill are still arriving at 1200ms and only finish near 2000ms, which is over the standard's 900ms entrance budget. |
| **Imagery: "one shoot, one grade", night and warm** | **Not quite.** The ceviche is a hard-flash product shot on black with cold white glass, a different light from the ambient terrace. The team admits it is "warmed further". The kitchen-pass frame is used on four screens: home restaurant band, plan, phone bookings and the sign-up header. |

The doc is stale in places, which tells me the art direction and the build have drifted apart:
- The brief still promises "a confident serif".
- Reference 8 describes League Gothic as "a display serif with real italics".
- Key screen 1 quotes the old headline "Every table, its own conversation." and "15 words".
- Key screen 7 says the guest section "sits beside the dark ticket on desktop". It is stacked and centred.
- The design system specifies labels at "+0.12 to +0.16em in capitals". The rendered labels are sentence case, so the doc is wrong rather than the screens. A second designer couldn't execute from this page.

#### Step 3: Hard fails (standard section 6)

| # | Hard fail | Applies? | Evidence |
|---|---|---|---|
| 1 | Banned first screen, or 30+ words above the fold on phone | **No (at the limit)** | No eyebrow, no pill pair, no framed phone. Headline plus sentence plus button is 28 words. Counting the nav "For restaurants", the wordmark and the product card's "Cevichería Marisol" it is 33. The sentence should lose half its words. |
| 2 | No photography or illustration | **No** | Four Pexels frames; top-down table drawings on the sign-up. |
| 3 | Nothing animates on load or main interaction, or it rebuilds without a transition | **No** | The filmstrips show hero assembly, card rise, seal stamp, bar wipe and now sweep. DESIGN.md admits the guest screen re-renders on every tap, patched with remembered-position FLIP. I can't verify the glide from stills. |
| 4 | Value section of equal bordered cards | **No** | The three "set up in minutes" items are hairline-ruled columns, not cards. |
| 5 | One accent on cream | **No** | Night bands, photographs and a lit dark ground carry the page. |
| 6 | Stock photos that don't belong together, or a phone sliver | **No, with a caveat** | No sliver. The flash-lit ceviche sits uneasily beside the ambient terrace and kitchen frames, and the phone cover leaves about 150px of dead black above the glass. |
| 7 | A screen I'd call a template or generic | **Yes** | **`demo-guest` (phone and desktop), the restaurant's booking card:** beige rounded chips for party size, beige date tiles, a 3-column grid of beige time tiles with one black fill, outlined inputs, a black pill "Book Sat 19 Dec, 8:00 PM for 4". This is the generic booking widget of every reservations product, with League Gothic on its two headings. **`broken-link` is the stock error card** (photo panel, heading, paragraph, filled button plus text link). |
| 8 | Stock AI design habits (2.5) | **Yes** | See below. |

The habits behind hard fail 8:
- **Two-beat headline, Home first screen (phone and desktop):** "The whole night, / in one book." It has the same noun-phrase, comma, payoff-line cadence as the standard's own banned example "Every table, its own conversation.". It is set so the payoff gets its own line.
- **Near-misses, noted and not counted:**
  - **Headline in the accent:** "Never double-booked." is wholly lime (home poster band). The art direction names lime for "the big promise", so it is allowed, but it leans on the habit.
  - **Small title above the heading:** the sheets put a small heading line directly over a larger restatement of the same fact. `demo-book-sheet` has "Book Cevichería Marisol" over "Saturday 19 Dec, 8:00 PM", and `demo-plan-detail` has "Luis, 5:30 PM" over "Saturday 19 Dec, 5:30 PM". That reads as a label over a heading and repeats information.
  - **Tiny spaced capitals on the seal** ("HELD FOR YOU · RESERVED"): allowed, because the art direction names the wax seal.
  - **The 01 to 04 numerals on the sign-up:** allowed, because the steps are real.
  - **Removed numbering:** the "A restaurant is set up in minutes." list still has an empty 2.6rem numeral gutter where decorative numbers were taken out.
- **Clean:** no em dashes, no "seamless/effortless/elevate/unlock", no tilted device, no gradient text, no filler stat rows.

#### Step 4: Scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | "The book" is a real idea from the subject and is visible in the poster, plan and ticket. The guest booking card, the centred guest section and the yellow chat band carry none of it, and DESIGN.md no longer describes what was built. |
| Composition and layout | 3 | The desktop hero is a true composition (photo, huge type, one object). The rest has problems: the desktop poster headline leaves about 700px of empty black beside it; the ticket section is centred off the grid; the chat transcript is pulled across 1160px with guest lines flush right and replies flush left; the desktop restaurant page has a dead left column; the footer rule starts at 20px while content starts at 60px. |
| Typography | 3 | League Gothic at 100px+ is dramatic and right for the subject. Below the display level it goes flat: 20px gothic names in the lanes look cramped; "Book a table" in gothic at 22px reads as a default card title; `broken-link`'s headline is tracked so tight that "ss" collides. |
| Colour and tone | 3 | Night, bone and lime with planned dark bands in light mode. Dark mode flattens poster, guest section and ground into one black, so the ticket loses its edge. The butter-yellow chat band comes from nowhere in the palette, and the poster's table numerals are a cool lavender that belongs to nothing. |
| Imagery | 3 | Real, warm, people-free and credited. The ceviche's hard flash breaks the one-night grade; one kitchen frame is reused on four screens; the phone cover wastes its top third on black; the terrace hero's upper half is bokeh mush. |
| Motion | 3 | Clean staggered hero (settled by 600ms) and a seal that stamps with a turn, which is the one memorable moment. But the seal is a 64px object in a corner, the plan entrance runs to about 2s against a 900ms budget, and nothing tells the product's story between screens. |
| Craft and polish | 2 | Visible defects (listed after this table). |
| Distinctiveness | 3 | Not the old template, but gothic-over-dark-photo with a lime accent is a common hospitality look. The ownable thing, the poster, is half-built on desktop and broken on phone. |

The craft defects behind the 2:
- The phone poster leaks bars left of the table column.
- The "8:10 PM" pill covers the "8 PM" tick.
- The seal overlaps "table 10" on `demo-booked` phone.
- The steps list has an empty numeral gutter.
- The underlines on "See Saturday night at Marisol" and "Add another booking" run the full content width.
- The seven day pills on `join-form` phone overrun the right margin.
- A lighter box shows behind the sticky Book button on `demo-guest-desktop`.
- The demo strip is set at 96px while content starts at 60px.

#### Step 5: Five changes, in order

1. **Make the poster a poster, phone first.**
   - **Phone:** turn the book on its side. Tables become 12 narrow columns across the 390px width, and time runs down the page from 5 PM to 11 PM, so the whole night fits and scrolling down is the evening passing. The now line becomes a horizontal lime rule that sweeps down to 8:10 PM. Party names are set vertically in League Gothic at 18 to 20px inside their bars, and the hours are large gothic numerals down the left edge.
   - **Desktop:** set "Saturday at Cevichería Marisol" across the top of the lanes, not beside empty black. Double the bar height and set names at 28 to 32px. Put the hours along the top as 48px gothic numerals.
   - **Both:** clip the lane scroller so nothing paints left of the table column, and place the now pill above the tick row instead of on it. Cut the plan's entrance to finish by 900ms.

   Why: this is the bold move, and today it is the weakest screen.
2. **Redraw the guest booking card in the book's language** (`demo-guest`, phone and desktop). Replace the time-tile grid with a strip of the evening's lane: a 5:30 to 9:30 ruler where your chosen slot draws in as a dashed lime bar, the same mark the owner's phone-bookings screen uses for a new booking. Show party size as chairs around the top-down table drawing from the sign-up, filling as you tap. On desktop, make the ceviche cover `position: sticky; height: 100vh` so the left column isn't empty, and remove the lighter box behind the sticky Book button.

   Why: it clears hard fail 7, and the guest finally holds a stub of the book.
3. **Fix the craft list in one pass.**
   - Give the ticket's meta line `padding-right: 96px` on phone so the seal never covers "table 10".
   - Drop `padding-left: 2.6rem` from `.service-steps li`.
   - Make the "See Saturday night at Marisol" and "Add another booking" links `inline-flex`, so their underline is as wide as their words.
   - Size the sign-up's day pills to fit 7 across 330px (40px circles, 6px gap).
   - Align the footer rule and the demo strip to the 60px content edge.
   - Loosen the `broken-link` headline to −0.02em.
   - Replace the "✉" glyph in the lane bars with a drawn icon at the set stroke weight.
4. **Re-light dark mode and fix the stray colours.** Give dark mode three distinct grounds from the espresso ramp: esp-950 for the poster band, esp-900 for the guest/ticket section, and esp-800 for the chat band. Lift the ticket with a 1px bone-at-12% top edge and a lime-tinted inner glow at the seal. In light mode, replace the butter-yellow chat band with bone-200 ruled like a ledger page, which is the book's margin as the concept says. Retune the poster's lavender table numerals to bone-300.
5. **Rewrite the hero and tighten the imagery.**
   - **Hero copy:** one plain statement with no comma pivot, such as "One book for the whole night at your restaurant." Cut the sentence under it to about 10 words, so the phone fold holds about 20 words of copy.
   - **Ceviche:** swap the flash-lit ceviche for a dish lit by ambient warm light on a table, from the terrace or kitchen photographer's set if possible. If no such frame exists, crop the tall cover so the glass sits in the upper third, not under 150px of black.
   - **Owner screens:** give them a second frame from the kitchen-pass set (the ticket rail or the till), so one photo isn't on four screens.
   - **DESIGN.md:** rewrite it to describe what is built.

Verdict: fail: hard fail 7 (the guest booking card on `demo-guest` and the `broken-link` error card are generic), hard fail 8 (two-beat hero headline "The whole night, / in one book."); concept 3, composition 3, typography 3, colour 3, imagery 3, motion 3, craft 2, distinctiveness 3.

### Round 5, 19 Dec 2026 (fresh reviewer, failed; the first round under the ban on stock AI habits and the bold-move rule)

Screenshots from CI on commit 1fbf388: headlines plain, no italic turns, no eyebrows over headings, upright product shots, the chat in the transcript's voice, and the night drawn as a poster on the home page. The stricter checklist found more: hard fails 6, 7 and 8; motion stays at 4, typography fell to 3 for the stock serif pairing. Summary of the reviewer's findings, in its words where quoted (the full text is long; its five changes are listed as given):

- **First impression:** "a polished take on what a generator makes when asked for 'an upscale restaurant booking site'". "The one exception is the lane chart." What a designer would screenshot: "the desktop band 'One book for the whole night.' ... It is the only frame with any nerve." "On a phone, nothing is screenshot-worthy, and the phone is where the product lives."
- **Weakest screen:** demo-phone on a phone: the new dashed booking reads "Jorg" at the edge, entries numbered "01" and "02", the kitchen pass "a 170px strip of red-brown murk".
- **Hard fail 6:** the kitchen pass cropped to a sliver on the phone owner screens; the flash-lit ceviche from another shoot.
- **Hard fail 7:** the desktop guest page ("a white form card beside a photo card ... a generic booking widget") and the desktop sign-up ("the stock multi-step onboarding layout").
- **Hard fail 8:** "Every table, its own conversation." keeps the "X, its own Y" tagline beat; two-beat lines ("Book in seconds. Change plans in the chat.", "Running late? Say so ..."); a brass "When" over the date in both sheets; "Sample:" as a label; day tiles "FRI / 18 / DEC" in tiny spaced capitals; numbering on "After you book", the phone-booking rows and the restaurants band; the section kit three times on desktop; "Cormorant 600 over Inter Tight, with brass on espresso. It is the generator's 'luxury restaurant' kit"; glow on the now line and a pulse that loops forever; a "Viewing only" pill.

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | "Before service" is a mood, not an idea. The hero headline is about conversation, the visual about a terrace, and the poster about the book: three ideas that don't meet. The only ownable picture is the lane chart. |
| Composition and layout | 3 | The phone hero and the desktop poster band are well composed. Below them, the desktop home is the section kit three times; two phone shots stacked in one column; the demo-guest desktop is two floating cards. |
| Typography | 3 | The scale is dramatic but the faces are the stock pairing. Phone headlines wrap raggedly. Cormorant's oldstyle zero reads as a letter. Day tiles in tiny spaced capitals. |
| Colour and tone | 3 | Brass on espresso and bone is the default "premium" palette. In dark mode the whole home page turns espresso, so the night band stops being a moment. The owner's side is identical in both themes. |
| Imagery | 3 | Photos mostly used as dimmed, blurred grounds behind scrims. The flash-lit ceviche is from another shoot. The kitchen pass is a murky sliver on phone screens. |
| Motion | 4 | The now line sweeps with the bars wiping in, the seal stamps and draws, and the hero assembles in under 600ms. Weaker: the poster now line animates `left`; the glow pulses forever. |
| Craft and polish | 3 | Clipped bars and "Jorg" on the phone plan and phone bookings; tabs cut to "Link and setti"; both "Cancel" and "Cancel booking" on demo-booked; time zone "UTC" on a Miami sample; the now line cuts through "Da\|niel Ruiz". |
| Distinctiveness | 3 | The bold move exists and nearly lands on desktop. On a phone it is a thumbnail chart, and every guest-facing screen could carry another restaurant-booking brand's logo. |

Its five changes, in order: (1) strip the copy and label habits product-wide (a hero line that states a live fact; dates as sheet titles; no numbers or question pairs on "After you book"; labelled phone-booking fields; "Fri 18" day tiles; no "Sample:"; no "Viewing only"); (2) make the night poster the signature on the phone too, with names large and never truncated, and move it straight after the hero; (3) recompose the home middle: no duplicate device, the ticket as a large flat object, the chat as full-width type, the restaurants band as a full-bleed kitchen photo, the promises as one statement; (4) replace the default "premium" kit with a type and colour system from this subject (Little Havana signage, the reservation book; an accent from the restaurant's own photo); (5) fix the owner side on a phone and the craft defects (fit or scroll the evening so names show, a taller kitchen crop, actions in view in the detail sheet, one Cancel, lining figures, Miami's time zone, faded edges, names clear of the now line, one low-light shoot).

Verdict: fail: hard fails 6 (sliver crop of the kitchen pass on phone), 7 (desktop guest page and desktop sign-up read as templates) and 8 (two-beat headline and lines, the "When" eyebrows, tiny spaced capitals on day tiles, decorative numbering, the section kit, the default Cormorant pairing, glow). Criteria under 4: concept and art direction, composition and layout, typography, colour and tone, imagery, craft and polish, distinctiveness.

### Round 4, 19 Dec 2026 (fresh reviewer, failed; a round past the recipe's three, at the owner's request)

Screenshots from CI on commit dca23fb, after the round 3 fixes: craft (link styling, edge fades, label style, full-bleed photos), night from the first frame on owner routes, one photo grade with grain, phone bookings as dashed bars in the lanes, the home page's middle alternating bone, night and brass, the desktop ticket spread into booking and chat. Craft rose from 2 to 3; a new hard fail 7 names the home page's middle. The reviewer's words are as written; some of its bullet lists are run together into sentences to fit.

#### Design review: Reserved (2026-12-18), the "Before service" rebuild

#### Step 1: First impression (before reading the team's notes)

**What the idea is, in one sentence:** a restaurant at night in warm, shallow-focus photographs, with the booking shown as a small ink-on-bone card raised over the picture, and a brass seal to say the table is held.

**Would I mistake it for a template or for another product?** Not for an earlier daily site. The night photography, the lane plan and the seal put real distance between them. But I could easily mistake it for a Framer or Squarespace "premium hospitality" theme, or for a Resy marketing page. The pieces are the most common ones in luxury restaurant web design: Cormorant italics over Inter, a warm bokeh photo, a tilted device shot on the right, and brass eyebrows in spaced capitals. The desktop first screen is the SaaS hero (headline and one button on the left, a tilted product shot on the right) with a restaurant photo behind it. Below the hero, the home page runs one formula four times: an eyebrow in spaced brass capitals; a Cormorant headline whose second half turns italic; two or three lines of Inter; a product picture. The sections are "For guests / Pick a time. *That's the booking.*", "One book for the whole night, *and a chat…*", "In the Polkadot app's chats / Plans change. *Just say so.*" and "For restaurants / Tonight, *at a glance.*". It's a well-dressed kit, not a composition.

**Weakest screen: demo-phone (the owner adding phone bookings, on a phone).** This screen exists to show the new bookings landing in the plan as dashed brass bars. On a phone the grid opens on 5 PM to 7 PM, so both new bookings (7:30 and 8:30) fall off the right edge: the dashed bar reads "Jorg"; the others are cut to "Ana", "Sofía Ménde" and "Camila's"; the 12 lanes are almost empty and take about 700px of the screen; the form below is hairline rows numbered with Cormorant oldstyle figures, so "01" reads as "O1". The one thing the screen is for can't be seen. A close second is the desktop home section "Pick a time". It is a soft, resampled, tilted PNG of the ticket whose bottom third is empty bone. The cover photo is cut off at its top, and the left column is half empty.

#### Step 2: The team's intent against what shipped

- **Card over the picture: delivered on the restaurant page.** On the phone guest page the booking card rises 48px over the ceviche cover, and that is the best screen in the product. On desktop it is muddled. The ceviche hero is cut by the band edge, and a second photo (glasses by candlelight) sits right under it in a different light. The left edges don't agree: logo at 44px, sample strip at 96, name at 96, card at 120.
- **"Before service" is not what the pictures say.** The home hero is a terrace with people blurred in the background, not a room waiting for guests. More importantly, the headline's idea, "Every table, *its own conversation*", never becomes a visual idea: on the home page the chat is a beautiful serif transcript on a brass band; in the product (demo-booked) the same chat is grey Inter bubbles in rounded rectangles that could come from any chat kit. The two halves disagree about what the product looks like.
- **Alternating bands: delivered in light mode only.** In dark mode, "Pick a time" and the promises section merge into one unbroken black stretch, and the brass tone band turns a muddy brown.
- **Imagery "in one grade": partly.** The terrace, the candle table and the kitchen pass share tungsten light. The ceviche is a flash-lit studio product shot: hard light, a cool blue plate, black seamless. Warming it in CSS doesn't make it the same night. On the desktop guest page the two shoots touch.
- **Motion: mostly delivered.** The seal stamps and draws its ring and check, and the home and guest pages assemble by 600ms. The plan breaks the team's own budget: bars arrive at about 1200ms and the now pill at about 2000ms, against the standard's 900ms total. The guest's screen re-renders on every tap, and the glide is rebuilt after each render; the standard's rule says to update in place. The glide also animates `width` and `height`, not transform only.
- **Hidden debt.** `style.css` is the old "linen and wine" layer (about lines 1 to 376) with the new art direction layered over it. The old tokens are still referenced, which is how small defaults leak through.

#### Step 3: Hard fails (standard, section 6)

| # | Hard fail | Applies? | Evidence |
|---|---|---|---|
| 1 | Banned first screen, or 30+ words above the fold on a phone | No | The phone home has about 20 words, no eyebrow and no second pill. |
| 2 | No photography or illustration | No | Five Pexels photos, credited, plus a drawn table illustration on the join form. |
| 3 | Nothing animates on load or on the main interaction, or it rebuilds without a transition | No | The home hero assembles, the guest card rises, the seal lands; a glide, label roll and pop run after each re-render. |
| 4 | A value section of equal bordered cards | No | The promises are a numbered list with hairlines; on desktop a 2×2 grid without borders. |
| 5 | One accent on cream, again | No | Night photography, a night band, a brass tone band and the dark owner side give real tonal range. |
| 6 | Stock that doesn't belong together, or a sliver crop on the phone | No (borderline) | Phone crops are tall and readable. The flash-lit ceviche is a different shoot, and it shows on the desktop guest page. |
| 7 | A screen I'd call a template | Yes | The home page middle on desktop and phone: four sections from one kit (brass eyebrow, Cormorant headline with an italic second half, 2 to 3 lines of Inter, a product picture), each in a two-column split whose text column is half empty. |

#### Step 4: Scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | "Before service" is a mood, not an idea about the subject. The headline's idea exists only in the home page's serif transcript; inside the product the chat is generic grey Inter bubbles. The seal and the lane plan are the only ownable ideas. |
| Composition and layout | 3 | The phone home hero and the phone guest page are strong. Desktop sections have large voids. Product shots are tilted in the stock SaaS way. Left edges disagree (44, 96 and 120px). The desktop plan's "By time" list is one 1040px column packed to the left. |
| Typography | 4 | The desktop hero, the ticket's time in large Cormorant, spaced small capitals and Cormorant numerals on the plan are well made. Against it: the italic turn on every headline is a tic; the plan header breaks "· 1 / running late"; "01" reads as "O1" in the phone bookings form; the product screens are mostly flat 13 to 15px Inter. |
| Colour and tone | 3 | There are ramps and night moments, but dark mode is not lit: home sections 2 and 3 fuse into one black, the brass band goes to mud brown, and the owner side is the same in both themes. The sage "seated" green is dull against espresso. |
| Imagery | 3 | Good choices for the terrace, candle table and kitchen pass. The ceviche is studio flash and reads as a different shoot, and on desktop it is cut by the band and stacked against the candle photo. The book sheet, the booked screen below its cover, and the plan below its header carry no imagery. |
| Motion | 4 | Choreographed entrances that settle by 600ms, a photo settle from a blurred placeholder, and a seal that stamps and draws are real and on spec. The plan holds back its data: bars at 1200ms, now pill at 2000ms, past the 900ms budget. |
| Craft and polish | 3 | The step strip clips the active "2 Booked" pill; the owner tabs are cut to "Link and setti"; phone bookings bars are clipped; the home product shots are soft from rotation; the ticket shot has a dead empty foot; the footer rule is inset 20px against 60px content; two CSS layers are stacked; the glide animates width and height. |
| Distinctiveness | 3 | Unlike earlier daily sites, but interchangeable with a Resy marketing page or a Framer restaurant theme. Only the seal and the lane plan are its own. |

#### Step 5: The five changes that would do most for the design, in order

1. **Rebuild the home page middle as compositions, not four copies of the same kit.** "Pick a time": a full-bleed photo with the live booking card raised over its lower edge at 1:1, no eyebrow, the headline over the photo. Promises: one large statement across the full width, then a single horizontal numbered row with the kitchen pass as a full-bleed band behind it. "Plans change": the transcript itself as the section, full width and large, with the paragraph as a caption. At most one eyebrow on the page, and the italic second half only in the hero.
2. **Make "its own conversation" the visual signature inside the product.** Redesign the chat on the booked screen in the language of the home transcript: guest lines in Cormorant italic, right-aligned, no bubble; the restaurant's lines in ink on bone behind a hairline with the brass label; choices as the same pill chips; date dividers as rules. Keep the staggered arrival. Join the ticket and the chat as one torn-stub object, with the seal at the join.
3. **Fix the owner's phone screens so the data is there at once and in view.** Open the lanes with "now" a third of the way in, a 6 to 10 PM window at about 64px an hour, scroll-snap and edge fades; bars in 150 to 600ms, now pill by 500ms. Split the plan header into a large "8:10 PM" plus one nowrap row of metrics. In phone bookings, scroll the grid to each new dashed bar as it is typed; lining figures for the row numbers.
4. **Get the photography to one shoot.** Replace the ceviche with a shot in ambient tungsten light on wood. One photo per screen on desktop. Give the book sheet and the booked screen a photographic moment. Check every crop on desktop.
5. **A craft and dark-mode pass.** Re-tune the dark bands so the rhythm survives; give the owner side a lit variant in the light theme; inset the active step pill and fade the tabs; one column line for logo, sample strip, name and card on desktop; product shots unrotated or rendered at 2x before rotating; delete the dead "linen and wine" layer; update the guest screen in place so the glide is transform-only.

Verdict: fail: hard fail 7 (the home page middle is one eyebrow, italic-turn headline, paragraph and screenshot kit repeated four times); criteria under 4: concept and art direction 3, composition and layout 3, colour and tone 3, imagery 3, craft and polish 3, distinctiveness 3.

### Round 3, 19 Dec 2026 (fresh reviewer, failed; the last round the recipe allows)

Screenshots from CI on commit 7c6f95d, after the round 2 fixes: night-shot ceviche and the kitchen pass, the plan's sticky names, late ribbon and now sweep, the entrance carried across re-renders, the desktop hero with the product in the photograph, the ticket owning the screen, the chat as bubbles, and the sign-up as four chapters. No hard fail applies any more; motion rose to 4.

#### Design review: Reserved (2026-12-18-reserved), 19 Dec 2026

#### Step 1: First impression (before reading the team's notes)

**The idea in one sentence:** a restaurant's night, told through candlelit photography, with the booking shown as a small calm object raised over the picture, and the restaurant's own side as a dark "after nine" room.

**Would I mistake it for a template or another product?** Partly. The home first screen is a good, confident composition. But the restaurant page is close to a straight Resy or Airbnb listing: a photo, the name set over it, a white card that overlaps the photo, a grid of equal time tiles and a sticky ink button. The palette (bone, espresso and brass) with Cormorant and Inter Tight is the default "upscale restaurant" look that a hundred Squarespace and Framer themes ship. Two things are its own: the owner's lane plan (the brass now line, the hatched "late, held" ribbon) and the brass seal on the booking ticket. Everything between those two moments reads as competent stock.

**Weakest screen: "Add phone bookings" (demo-phone).**
- It is a stack of rounded dark boxes with stock select fields.
- The name and phone fields stop about 60px short of the row's right edge, under a floating ×.
- "Add another" is a full-width outlined pill, which is exactly the default secondary the standard bans.
- Above it, the kitchen-pass photo is graded down to a brown band where you can't make anything out.
- An owner at the till uses this screen every night. It looks like a wireframe.

**Worst single defect, close behind: demo-booked.** The product's signature moment (the reservation lands and the seal stamps) is followed directly by "Book another table →", rendered as an unstyled browser button on phone and desktop. It has a grey bevelled 2px border and the browser's default sans, with the text-link underline cutting through it.

#### Step 2: Does it deliver DESIGN.md?

**Delivered:**
- **Home hero.** The terrace photo, about 16 words, and the tilted product card rising over the photo's edge on the phone and standing in the right-hand columns on desktop. This is the best screen in the product.
- **Night band and plan.** The night band on home and the plan's lanes on desktop are genuinely good.
- **Sign-up form.** The chapter numerals, hairline fields and the tables drawn from above are a real idea.
- **Motion on the filmstrips:**
  - home: the headline rises at 150 to 600ms, the button arrives, then the card;
  - booked: the card rises at 150 to 300ms, the seal ring appears at 600ms and the check is drawn by 1200ms;
  - plan: the bars wipe in and the now pill lands by 2000ms.

**Not delivered:**
- **"The photograph is the brand."** The hero terrace is a soft, out-of-focus frame under a heavy scrim. It reads as a blurred background, not a photograph.
- **"One shoot, one grade."** The ceviche is lit by a hard, cool flash on black with a blue plate, which is a different night from the warm candle bokeh.
- **The same dish photo, everywhere.** The one martini-glass ceviche carries the home hero card, the home "For guests" section and the cover of every guest state.
- **The kitchen-pass cover is a sliver on desktop.** On the desktop plan it is cut to about 95px between the sample strip and the name. "LITTLE HAVANA, MIAMI" touches the strip.
- **"Book another table is a link under it."** It is a default button.
- **"Hairline rules instead of borders."** The phone-bookings tab is bordered boxes and bordered fields.
- **"Nothing re-renders without a transition."** The team says plainly that the guest screen still re-renders its whole DOM on every tap, and that the glide, pop and roll are run afterwards from remembered positions (`src/ui/motion.ts`). The standard names Reserved 1.1 as exactly this problem. It is patched, not fixed.
- **Two stylesheets.** `style.css` is the old 1.1 rules (lines 1 to about 370) with the new art-direction layer stacked on top. The default-button leak comes from that layering.

#### Step 3: Hard fails (section 6)

1. **Banned first screen, or 30+ words above the fold on a phone: no.** The phone home fold has about 21 words, including the nav and the card's kicker. There is no eyebrow and one button, and the photo dominates.
2. **No photography or illustration: no.** There are four Pexels photos (five files) and an SVG table illustration in the sign-up.
3. **Nothing animates on load or on the main interaction, or the main interaction rebuilds without a transition: no.**
   - The hero assembles, the booking card lands, the seal stamps and draws, and the plan bars wipe in (filmstrips).
   - Selection glides via a FLIP of the indicator.
   - Caveat: the screen still rebuilds on every tap, and the motion is retrofitted on top.
4. **A value section of equal bordered cards: no.** "One book for the whole night" is a numbered list with hairlines, set two by two on desktop.
5. **One accent on cream: no, narrowly.**
   - The photo hero, the night band and the dark ticket break it.
   - But the light home's middle, from "One book" through the chat card (about 2,000px on the phone), is literally cream plus brass numerals.
6. **Stock that doesn't belong together, or a phone crop that shows a sliver: no on the phone.**
   - The photos are all night-time and broadly compatible, though the grades differ.
   - The desktop plan cover is a sliver (about 95px), which the standard's own logic condemns.
7. **A screen I'd call a template: no, borderline.** The phone-bookings tab and the guest form's time-tile grid are the closest to generic.

#### Step 4: Scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | "Before service" in practice is a card over a photo, the Resy and Airbnb listing pattern. Only the seal and the lane plan express an idea of their own, and the guest form, phone bookings and footer carry none of it. |
| Composition and layout | 3 | Home hero (phone and desktop) and the desktop plan are strong. But the desktop guest page leaves the right column dead under a half-height "After you book" card, desktop booked is a 640px column floating in cream, and the desktop plan cover is a sliver. |
| Typography | 4 | The display type is studio-grade: hero Cormorant at about 100px on desktop against a 16px body, italic second lines, oldstyle numerals in the sign-up. It is let down by an unstyled default-font button on the booked screen, "BY TIME" and "BY TABLE" set as untracked bold caps unlike every other label, and lining-figure times in the plan list beside oldstyle numerals elsewhere. |
| Colour and tone | 3 | Bone, espresso and brass is a safe, stock restaurant palette. The light home's middle is cream plus one brass accent. Dark mode is the same page on near-black with barely stepped surfaces; the night bands are what earn the 3. |
| Imagery | 3 | The hero terrace is soft-focus and muddy under its scrim, and the flash-lit ceviche doesn't share its warm light. One dish photo repeats on five surfaces. The kitchen pass is crushed to brown on phone and a sliver on desktop. |
| Motion | 4 | The hero assembles in a clean stagger, the ticket lands, the seal stamps and its ring and check draw (a real signature moment), and the plan bars wipe in behind a sweeping now line. Restaurant pages start as a milky grey wash (dark content fading in over cream at 0 to 150ms), and the plan's top bar flashes light before turning night. |
| Craft and polish | 2 | Defaults and clipping show on several screens: the unstyled "Book another table" button; weekday letters sitting left of centre in the sign-up's gold day discs; items clipped at screen and card edges with no fade ("2 Booked" at x=0 in the step strip, "Link and setti" in the tabs, the "7" party chip, a lone sliver bar on plan table 5); the stock textarea resize grip; the broken-link card's rounded corners flush against both screen edges, and the sign-up header rounded only at the bottom. |
| Distinctiveness | 3 | Put the restaurant page beside Resy and you could swap logos. The lane plan and the seal are the only parts nobody else has. |

#### Step 5: The five changes that would most improve it, in order

1. **Kill every default and every clip, and remove the 1.1 stylesheet.**
   - Give `button.text-link` `appearance: none; background: none; border: 0; font: inherit; padding: 0`, so "Book another table →" is the underlined link the art direction describes.
   - Centre the labels in the sign-up's weekday discs (`display: grid; place-items: center`).
   - Give the step strip, the owner tabs and the party chips `scroll-padding-inline` plus a 24px edge mask (`mask-image` gradient), so nothing is cut at x=0 or at the card edge.
   - Delete the legacy top half of `style.css` so nothing else leaks.
   - Why: craft is the lowest score, and each of these is visible in a screenshot a stranger sees.
2. **Re-art-direct the photographs as one shoot.**
   - Replace the soft terrace hero with a sharp, low-key frame: tables laid, one candle in focus. Give it a tall companion for the phone.
   - Put every photo through one CSS grade (a warm cast, lifted blacks, fine grain overlay) so the cool flash-lit ceviche sits in the same night.
   - Give the sample restaurant a second and third image (the room, a hand pouring) so the cover, the home card and the "For guests" section stop repeating one cocktail glass.
   - On the desktop plan, give the kitchen-pass cover at least 200px with the name inside it below the sample strip, or drop the photo there and make it a deliberate night band.
   - Why: imagery is the brand by the team's own references, and right now it reads as stock.
3. **Rebuild "Add phone bookings" in the plan's own language.**
   - Each new booking becomes a ghost bar dropped into the lanes on the table it will get ("Goes to table 7" shown as a dashed brass outline on lane 7).
   - The entry fields become one hairline row (time, party, name) like the sign-up chapters.
   - "Add another" becomes a text action with a +, not an outlined pill.
   - Why: it is the weakest screen and the one the owner uses most. Tying it to the lanes spreads the product's one ownable visual instead of leaving it on a single tab.
4. **Fix the first 300ms of every product route.**
   - Set `body.night` (and the dark `--bg`) before first paint on owner routes, so the plan never flashes a light bar.
   - On restaurant pages, run the `page-in` fade on a ground that matches the cover's dominant colour, not cream, so frame 0 isn't a grey veil.
   - Hold the cover's own dominant colour as the placeholder instead of mid-grey.
   - Stop the guest screen from re-rendering on every tap: patch the chips, tiles and Book label in place, so the cover `<img>` and the card never rebuild.
   - Why: the filmstrips show the restaurant page assembling out of a grey wash, which undoes an otherwise good entrance.
5. **Break the cream middle of the home page with a second composed moment.**
   - Replace the stack "Pick a time" → "One book" → "Plans change" (three cream sections in a row, two with a text column beside an empty column on desktop) with an alternation: "Pick a time" stays light; "One book for the whole night" becomes a full-bleed bone-to-espresso split, with the lane plan set flat and full-width as its image and the four promises numbered down its side; the chat card sits on a brass-washed tone band, not on cream.
   - Use the desktop's empty left column under each section heading for the photo of the dish or room that the section is about.
   - Why: this lifts colour, composition and concept together. "Before service" needs more than one picture and one dark band to read as an idea.

Verdict: fail: no hard fail applies; criteria under 4: concept and art direction 3, composition and layout 3, colour and tone 3, imagery 3, craft and polish 2, distinctiveness 3.

### Round 2, 19 Dec 2026 (fresh reviewer, failed)

Screenshots from CI run on commit 5b01807, after the round 1 fixes.

#### Design review: Reserved (2026-12-18-reserved), rebuild of 19 Dec 2026

Reviewer: design director, fresh eyes. I worked from the CI screenshots in `/tmp/review-shots/` (crops in `/tmp/review-crops2/`), the motion filmstrips, `DESIGN.md`, and spot checks of `src/style.css` and `src/screens/restaurant.ts`. I did not open the live site.

#### Step 1: First impression (before reading the team's notes)

**The idea in one sentence:** the restaurant's own night-time photograph fills the top of the page, and a calm ink-on-bone booking card rises over its lower edge; the booking ends as a dark ticket with a brass wax-seal stamp.

**Would I mistake it for a template or another product?** Yes, for Resy's venue page, or a premium Squarespace restaurant theme. Cormorant italics on bone with a brass accent over moody food photography is the house style of a thousand "upscale bistro" templates. It is far better than the fourteen template sites before it: there is photography, a real dark band, a real product surface and a seal. But nothing here is a move I haven't seen on Resy, Tock or Airbnb. The "card over the picture" layout is Airbnb's listing page, and the team's own references say so.

**What works:**
- **Home on the phone.** The terrace at night with "Every table, *its own conversation.*" set large. The roman-to-italic turn is well judged and the copy is short.
- **The reservation ticket.** "Saturday 19 Dec, 8:00 PM" in Cormorant on espresso, with the brass "Held for you · Reserved" seal (`hero-demo-booked.png`). This is the one object in the product with personality.
- **The home chat transcript.** It is typeset like a play script: guest in italic, restaurant in roman, small-caps speaker names. That is an editorial idea.

**The single weakest screen: the restaurant sign-up (`join-form-phone-light.png`, `join-form-desktop-light.png`).**
- It is 2,891px of stacked white cards on cream.
- Seven rows of checkbox plus two native selects, with the time zone defaulting to "UTC" for a Miami restaurant.
- A "tables" preview made of twelve tiny numbered squares that looks like a debug readout.
- A grey disabled "Add my restaurant" button at the end.
- On desktop it is a 680px column of the same cards, with 300px of empty cream on each side.

This is the screen where a restaurant owner decides whether to trust Reserved with their night, and it is a generic settings form. Nothing of "Before service" survives past its photo header.

#### Step 2: Does it deliver what DESIGN.md says?

| Claim | Delivered? |
|---|---|
| **"Before service" concept, photography first** | **Partly.** It holds on home and on the restaurant cover. It disappears on the owner's side (plan, phone bookings) and on the join form, which are bare UI. "The restaurant's side is the room after nine" amounts to a black background, not an art-directed moment. |
| **Ownable move: "the card over the picture"** | **Delivered, but not ownable.** It is literally Airbnb's listing layout, reference #3. |
| **Home first screen: "one dominant element", product card rising over the photo** | **Phone: yes.** **Desktop: no.** The device sits bottom-left, half below the fold, at a slight tilt. It competes with the headline instead of completing it, and the right two-thirds of the screen has no focal point but the photo. The shot is a raster `webp` (`public/hero/book-phone.webp`) whose text is visibly soft at 1x. Its visible part is the demo's instruction strip ("Sample: Thursday, 11:04 PM. Daniel wants a table…") and the step chips, not the product. In dark mode the device is still the light-theme screenshot. |
| **Key screen 2: booking card meets the photograph** | **Yes on the phone** (`hero-demo-guest.png`), and it is the best product screen. **On desktop:** "Cevichería Marisol" in white is set over the pale interior of the white bowl ("Marisol" loses contrast). The left card runs 1,500px while the right "After you book" card stops at 850px, leaving a dead right column. The day strip is cut mid-tile ("FR 2 DE") with no edge fade. |
| **Signature moment: card lands, seal stamps and draws** | **Delivered.** The filmstrip shows the ring text arriving at 600ms and the ring and check drawn by 1200ms. This is the best motion in the product. |
| **Plan: "lanes drawing in from the left", "now line with a slow glow"** | **Not in the evidence.** In `motion-demo-plan-0000ms` and `-0150ms` the bars are already full length; only the whole page fades. The code has `bar-in` on `.restaurant.enter .bar`, but on the phone the timeline opens scrolled to the now line, so any wipe happens out of view or before first paint. |
| **"Hairline rules instead of borders"** | **Not on forms.** The join form and the phone-bookings form use bordered inputs inside bordered or raised cards. |
| **"Imagery: night and low warm light only"** | **Broken by the main restaurant photo.** The ceviche is a high-key, softly lit food shot in a pale bowl. It is not candlelit and does not match the terrace or candle frames (see hard fail 6). |
| **Motion table** | The hero assembly is real and well staged (headline lines at about 300ms, button by 600ms, device last). Selection glide, label roll and press pop are interaction-only, so I can't verify them. There are no route transitions beyond a 14px page fade. The team says the guest screen re-renders on every tap and replays motion from remembered positions. |

#### Step 3: Hard fails (standard, section 6)

1. **Banned first screen, or 30+ words above the fold on a phone: no, by the letter.**
   - Page copy in the phone fold is about 19 words, and the screen leads with a full-bleed photo.
   - Two caveats. The product shot pushes another ~30 legible words of demo instructions into the same fold (`home-phone-light.png`, y≈700–780).
   - The desktop hero is the banned skeleton (uppercase eyebrow, serif headline, one line, a pill plus a second link, a phone-frame screenshot) laid over a photograph.
2. **No photography or illustration: no.** Four Pexels photos, credited.
3. **Nothing animates on load or on the main interaction: no.**
   - The hero assembles, and the reservation card and seal land.
   - The plan's claimed bar draw-in is not visible.
   - The rebuild-on-tap is mitigated by FLIP replay according to `DESIGN.md`; I can't verify that from stills.
4. **A value section of equal bordered cards: no.** "One book for the whole night" is a numbered editorial list with hairline rules.
5. **One accent on cream: no, narrowly.**
   - Brass is the only accent on bone, but there is a planned night band, a dark ticket and a dark owner side.
   - The guest booking screen on its own is exactly cream, ink and brass.
6. **Stock photos that don't belong together, or a sliver crop on the phone: yes, partly.**
   - The ceviche (bright, pale bowl, saturated pink and yellow flowers, studio-soft light) does not sit in the same shoot as the amber terrace and red candle frames.
   - They appear together on the home first screen (dish inside the device over the terrace).
   - The desktop cover crops so tight that the bowl's white interior sits behind the restaurant's name.
   - Phone crops are fine (a tall companion image is used).
7. **A screen I'd call a template: yes.** The restaurant sign-up form (phone and desktop), as described in Step 1.

#### Step 4: Scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | "Before service" reads on the home hero and the restaurant cover. It vanishes on the plan, phone bookings and join form. The ownable move is Airbnb's listing layout by the team's own reference. |
| Composition and layout | 3 | The phone home has good rhythm: photo, product, open list, chat, night band. The desktop hero puts a half-visible tilted device bottom-left. The desktop guest page has a dead right column under a short card. The join form is a card stack. |
| Typography | 4 | Cormorant display at about 100px on desktop with real italics, tight tracking and roman-to-italic turns. The ticket's "Saturday 19 Dec, 8:00 PM" and the plan's Cormorant numerals are studio-grade. Lapses: "(EST)" orphaned on its own line in the book sheet; status pills wrapping to two right-aligned lines. |
| Colour and tone | 3 | Bone, espresso and brass ramps exist and the dark band is planned. But dark mode on home is the same page on near-black with a light-theme product shot pasted in. The plan is forced dark in light mode. Brass on bone is the whole guest palette. |
| Imagery | 3 | Real, credited, well chosen for the terrace. The ceviche breaks the stated night, warm-light grade. The desktop crop puts white type on a white bowl. The owner's side has no imagery at all. |
| Motion | 3 | The hero stagger and the seal stamp-and-draw are genuinely good (filmstrips). The plan's draw-in, the second signature, is not visible. There are no designed route transitions, the chat messages have no motion, and the book sheet to ticket hand-off is a cut. |
| Craft and polish | 2 | Ghost text behind the logo on the plan (`hero-demo-plan.png`, top bar). Guest names clipped by the sticky table column ("Méndez", "amila's group"). "Hannah" set over the late hatch. The "Now" legend item orphaned. A two-line status pill. A brass focus ring bleeding off-screen around the broken-link card. The "2 Booked" step chip cut at the left edge. Grey disabled CTAs. Native selects. UTC default. "In the chat this comes with: Cancel booking." Home chat says the table is held "until 8:30" while the plan says "held to 8:15". |
| Distinctiveness | 3 | Clearly not one of the earlier daily sites. But it could swap logos with a Resy venue page or a Squarespace restaurant theme without anyone noticing. |

#### Step 5: The five changes that would most improve it, in order

1. **Rebuild the owner's plan as the second signature screen and fix its craft** (`src/screens/plan.ts`, the `.bar` and lane styles). This is the restaurant's actual product, and today it is the least finished.
   - Make each bar's label `position: sticky; left: <column width>` inside the bar, so names never slide under the table column. Drop the dark fade that eats them.
   - Draw "running late" as a 6px hatched leading edge plus an amber outline, not hatch under the text.
   - Put the legend on one row with "Now" inline.
   - Make status pills single-line and short ("Late 15 · held 8:15"), aligned to the name's baseline rather than floated to the far right on desktop.
   - Remove the ghost element behind the header.
   - Start `bar-in` after the scroll-to-now settles, so the visible window wipes in left to right. Have the now line sweep from 5 PM to 8:10 PM over 600ms on open.
   - Make "held until" one fact across home and plan.
2. **Replace the home hero product shot and re-compose the desktop first screen.**
   - Use a live-rendered or 2x crop that starts at the ceviche cover and booking card: no "Sample:" strip, no step chips, a dark-theme version for dark mode.
   - On desktop, put it in the right five columns at full height, upright or with a 2–3° tilt, its foot over the photo's edge. Headline and one CTA go left on the dark side of the terrace.
   - Drop the eyebrow and the duplicate "The test restaurant" link. The first screen then has one photograph, one line of type and one object, instead of the banned skeleton over a photo.
3. **Make the imagery one shoot.**
   - Replace `marisol-ceviche` with a low-key, candlelit plated dish on dark ground (ideally from the same photographer or set as `table-candle`).
   - Failing that, grade it in CSS: warm multiply at about 20%, −0.15 exposure via `filter: brightness(.82) sepia(.12)`, and a radial vignette, so the pale bowl falls off.
   - Set `object-position` per breakpoint so the restaurant's name sits on dark ground left and the dish sits right on desktop.
   - Give the owner's side one photograph too (the pass, a till by candlelight) behind the night bar, so "the room after nine" is a picture and not just black.
4. **Turn the sign-up into designed onboarding.**
   - Make it three short steps (Your room → Your hours → Your tables) on the night ground with `table-candle` behind the step title, and a progress rail that fills.
   - Hours: a seven-day strip of toggles with one shared range control (exceptions per day on tap), not seven rows of native selects.
   - Tables: a top-down floor of drawn round and square tables that add and remove with a spring and seat dots.
   - Detect the time zone.
   - The primary CTA is always ink and confident, with inline errors instead of a grey disabled button.
   - This removes the template screen (hard fail 7) and carries the concept to the owner.
5. **Make the booking-to-ticket-to-chat sequence one continuous signature.**
   - Use a View Transition so the book sheet's "Saturday 19 Dec, 8:00 PM" morphs into the ticket's time as the seal lands.
   - Render "Your chat with Cevichería Marisol" as the Polkadot app chat (bubbles, the action as a chip), with messages arriving 120ms apart, instead of plain paragraphs and "In the chat this comes with: Cancel booking."
   - Replace the outlined Change/Message pills with one filled secondary plus text links.
   - Collapse "Book another table" behind a link, so the ticket owns the screen.
   - Merge the "Sample: nothing is saved" header pill and the "Sample:" strip into one slim strip.

Verdict: fail: hard fails 6 (the ceviche photo doesn't belong to the night shoot) and 7 (the restaurant sign-up form is a template screen); criteria under 4: concept and art direction 3, composition and layout 3, colour and tone 3, imagery 3, motion 3, craft and polish 2, distinctiveness 3.

### Round 1, 19 Dec 2026 (fresh reviewer, failed)

#### Design review: Reserved (2026-12-18-reserved), rebuild of 19 Dec 2026

##### Step 1: First impression (before reading the team's notes)

**The idea in one sentence:** a restaurant booking tool dressed as a restaurant's own website. There's a warm photograph at the top, Cormorant in big italic turns, bone paper below, and the booking card raised over the photo's lower edge.

**Would I mistake it for a template, or for another product?** Partly. The guest booking page (`demo-guest`) reads as a competent Resy or Airbnb cousin: the name sits large over the food, and a raised card overlaps the cover. The home page reads as a premium Squarespace restaurant template wrapped around the old daily-site stack:
- the phone hero is still eyebrow, serif headline, sentence, pill button, text link, then a tilted screenshot, now over a photograph;
- the desktop middle sections ("One book for the whole night", "Plans change") are a serif statement on the left beside a hairline grid or a white card on the right, with large empty columns.

**Single weakest screen: the owner's "Saturday night" plan on a phone** (`demo-plan-phone-*`, `hero-demo-plan.png`). This screen is meant to show the restaurant's night at a glance, and it doesn't.
- **Wrong first screen.** At 8:10 PM, mid-service, the first screen is the guest-facing ceviche cover again. On the phone it is a 250px crop of petals with no plate.
- **Defaults and clipping.** A native `<select>` with the browser's chevron. The tabs clip off the right edge ("Link and setti…").
- **Wrong order.** A plain time list comes before the plan. The lanes chart, the screen's whole idea, starts about two screens down.
- **Defects in the chart:**
  - Cormorant's old-style figures 3, 5, 7 and 9 hang into the "2 seats" line beneath them.
  - The 8:10 PM pill covers the "8 PM" axis label.
  - Bar labels are cut mid-word ("amila's group", "Méndez") with no fade.
  - The legend's "Now" drops onto a line of its own with a clipped marker.
  - The 2x capture shows list text bleeding through the translucent header.

The join form (native black checkboxes, browser selects, a stack of white cards and no image) is a close second.

**Other things I noticed before reading the notes:**
- **The home page's product shots are out of date.** The tilted cards in the hero and the night band show an older UI: burgundy selections, a heavier didone display face, pill time chips five across, a list view where the copy promises "lanes". The live product is ink and brass, Cormorant, and a three-column time grid. I confirmed it: `public/hero/*.webp` are leftover captures from the 1.1 "linen and wine" build. The page's most important product image contradicts the product.
- **On the phone, the sticky Book bar covers the Day row on first load** (`demo-guest-phone-*`, `hero-demo-guest.png`). The selected day (Sat 19) isn't visible: grey slivers of tiles peek out above and below the bar.
- **Edges and clipping:**
  - The day strip bleeds past the card's 40px padding, so "Fri 18" is cut on the left.
  - The step chips in the sample bar are scrolled so the active chip ("2 Booked") is cut by the screen edge.
  - In the home night band, the tilted card's content spills past its rounded corner: a "Seated" badge and "Ana" stick out at the bottom right.
- **Desktop dead space:**
  - In the "Plans change" band, the left column is empty for about 450px under three lines of copy.
  - On the desktop guest page, the right column is empty for about 800px under "After you book".
  - On desktop after booking, the reservation, the signature moment, sits in the secondary right column. "Book another table" takes the primary left column.
  - The booked card has both a "Cancel" link and a "Cancel booking" button.
- **Typography slips.** On desktop, "Never double- / booked." is hyphen-broken across lines. In the 2x2 promise grid, body copy starts at different heights in neighbouring columns.
- **The book sheet** (`demo-book-sheet`) is a plain Inter key-value receipt. The bold first value ("Saturday 19 Dec, 8:00 PM (EST)") sits beside regular weights in the other rows. There is no photograph and no sense of an object.
- **The broken-link page** is a text box closed off by a brass rule that ends in mid-air at the bottom edge, with nothing visual on it.

**What works:**
- The desktop home hero headline: Cormorant at about 100px, with the italic turn on "its own conversation."
- The ceviche cover on the guest page.
- The seal ("Held for you · Reserved"). In the booked filmstrip its ring draws and the check lands between 600 and 1200ms, and it is the one ownable detail in the product.
- Dark mode is genuinely lit: espresso surfaces step up, and the photographs keep their grade.

##### Step 2: Do they deliver what DESIGN.md says?

| Claim | Delivered? |
|---|---|
| Concept "Before service": the restaurant at its best moment, waiting | **Half.** It shows on the home hero (a terrace at night) and on the guest cover. It is absent from the owner's plan, the join form, the book sheet and the broken-link page, which are plain forms on bone. |
| "The card over the picture" as the ownable move | **Yes on the guest page, undermined on home.** The home card is an out-of-date picture, not the product. On the owner's plan the photo has no reason to be there. |
| Home first screen "24 words above the fold" | **No.** The eyebrow (4), headline (5) and sentence (16, not the 14 claimed) come to 25. The button (4) and text link (3) bring it to 32, and the nav makes 35. About 30 more words are legible on the tilted card above the 844px fold. |
| Avoid the template (eyebrow, serif headline, paragraph, two pills, screenshot in a frame) | **No.** That is exactly the phone hero's structure, with the paragraph shortened and a photograph behind it. |
| "Not one accent on cream" | **No.** The tokens say "brass is the only accent". Everything below the photographs is bone plus ink plus brass kickers and numerals. |
| Hero assembly 560 to 900ms, 95ms apart | **Over time and in the wrong order.** In `motion-home`, the product card is already up at 150ms, before the eyebrow (300ms) and the headline (about 600ms). The buttons only land by 1200ms. The standard asks for under 900ms in total, with the primary element first. |
| Photo settle, page entrance, seal stamp | **Yes.** The photo settles out of its blur. The seal stamps and draws its ring and check in `motion-demo-booked` (600 to 1200ms). |
| Plan bars draw in from the left | **Unseen on a phone.** The bars sit below the time list, so the filmstrip shows only a cross-fade of the list. |
| Selection glide and Book label roll | **Can't be verified from the stills.** The code is there (`src/ui/motion.ts`). DESIGN.md admits "the guest's screen re-renders on every tap" and replays the motion from remembered positions. That is the pattern the standard calls out by name (Reserved 1.1), patched with a FLIP rather than fixed. |
| Imagery: night, warm, no people, one shoot per restaurant | **Mostly.** The terrace is a generic, soft bokeh restaurant shot. The ceviche is strong but brighter and cooler (white bowl, grey-teal glaze) than the night terrace. The candle table is used only as a dimmed band. |
| Type details: tabular figures, small caps, italic second lines | **Mostly.** Tabular figures and spaced caps are there. The old-style Cormorant figures on the plan collide, and the italic turn becomes a tic (every heading does it). |

##### Step 3: Hard fails (standard section 6)

1. **Banned first screen, or 30+ words above the fold on a phone: yes.** The phone hero is the banned structure (eyebrow, serif headline, sentence, pill plus link, tilted screenshot) over a photo. It carries 32 words of copy excluding the nav, 35 with it, plus about 30 readable words on the screenshot card.
2. **No photography or illustration: no.** There are four Pexels photographs, credited.
3. **Nothing animates on load or on the main interaction: no.** There is an entrance, a photo settle and a seal stamp. Caveat: the guest screen still rebuilds on every tap and replays motion afterwards.
4. **A value section of equal bordered cards: no, narrowly.** It is a numbered list with hairline rules. On desktop it becomes a 2x2 grid of equal blocks, which is close.
5. **One accent on cream: yes.** Below every photograph and night band, the guest form, booked view, plan, join form, sheet and broken-link page are bone and ink with a single brass accent (the tokens say so). The out-of-date home screenshots add a burgundy the system doesn't have.
6. **Stock that doesn't belong together, or a phone crop that's a sliver: no, narrowly.** The terrace and the ceviche aren't one shoot, but they hold together as warm and low-lit. On the owner's plan, the phone cover is a petal fragment.
7. **A screen I'd call a template: yes.** The join form is native checkboxes and selects in stacked white cards with no image. The broken-link page is a text box. The desktop home middle sections read as a generic restaurant template.

##### Step 4: Scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | "Before service" lives on the home hero and the guest cover. The owner's plan, sheet, join form and error page show no trace of it, and on the owner side the ceviche is filler. |
| Composition and layout | 3 | The guest page's card over the cover works. The phone hero is the old stack. Desktop has empty columns (the "Plans change" left column, the guest page's right column). The booked desktop view puts "Book another table" ahead of the reservation. The sticky bar covers the Day row. |
| Typography | 3 | The desktop hero at about 100px Cormorant is good. Old-style figures collide on the plan, "double-/booked" breaks, notes run at 12 to 13px Inter, and the product shots use a different typeface from the site. |
| Colour and tone | 3 | Dark mode is lit, not inverted, and there are photos and one night band. Every working surface is bone plus ink plus one brass accent, and the home screenshots add an off-system burgundy. |
| Imagery | 3 | The ceviche is art-directed and cropped tall for the phone. The terrace is generic soft bokeh. The cover is pasted onto the owner's screen with no purpose, and the home "product photography" is out of date. |
| Motion | 3 | The photo settle and the seal stamp (ring and check drawing between 600 and 1200ms) are real. The home entrance is out of order and runs to about 1.2s. The plan's lane draw happens off-screen on a phone. Selections are replayed after a full re-render. |
| Craft and polish | 2 | Out-of-date hero screenshots; the sticky bar over the Day row; the clipped day strip, step chip and tabs; a badge spilling from the tilted card; native selects and checkboxes; colliding numerals; the orphaned "Now" in the legend; two cancel actions. |
| Distinctiveness | 3 | The seal is ownable. Everything else could swap logos with a Squarespace restaurant theme or a weaker Resy. |

##### Step 5: The five changes that would help most, in order

1. **Replace the home page's product shots with the real, current product.**
   - Delete `public/hero/book-phone.webp` and `plan-desktop.webp`, and capture fresh 2x shots of the current ink-and-brass UI cropped to the moment: the party row with 4 selected, the time grid with 8:00 selected, and the Book bar reading "Book Sat 19 Dec, 8:00 PM for 4".
   - Better still, render a live, non-interactive DOM fragment of the real card so it can never go stale again.
   - Clip its contents to the card's radius so nothing spills.
   - In the night band, show the lanes chart with the brass now line, which the copy ("every table is a lane") promises, not the list.
   - Why: the hero's proof currently contradicts the product's colour, type and layout.
2. **Recompose the phone home hero to 20 words or fewer, and re-choreograph it.**
   - Remove the eyebrow and the "The test restaurant" link, and cut the sentence to 8 words or fewer.
   - Set the headline larger, with the display at 3x body or more on the phone.
   - Keep one bone button, and let the product card enter last.
   - Order: photo settle, then headline line 1 and line 2 at a 60ms stagger, then the button, then the card rising from 40px. Everything lands by 900ms.
   - Why: hard fail 1. The hero should lead with the photograph and one line, not a stack.
3. **Make the owner's "Saturday night" a night screen.**
   - Drop the ceviche cover on the restaurant's side and replace it with a 64px espresso bar showing the name and "8:10 PM · 7 seated · 1 late" in tabular brass.
   - Put the lanes chart first on the phone, full width, with a sticky table column and horizontal scroll that opens at "now".
   - Set table numbers with `font-variant-numeric: lining-nums`, so they don't collide.
   - Move the 8:10 pill so it doesn't hide the "8 PM" axis label, and fade truncated bar labels.
   - Replace the native day `<select>` with a designed ‹ Today, Sat 19 Dec › stepper, and put the time list under it.
   - Render this screen dark in both themes, the "dining room after nine", which also breaks the cream-plus-one-accent pattern.
4. **Fix the guest page's layout and give the booked state its weight.**
   - Hide the sticky Book bar until a time is chosen, or reserve its height so the Day row is never covered.
   - Give the day strip `scroll-padding-inline` and matching inset so the first tile sits on the card's padding.
   - Scroll the step chips so the active one is fully in view.
   - On desktop after booking, put the reservation card, with its seal, in the primary left column at display size. Reduce "Book another table" to a link, and keep one Cancel.
   - Make the book sheet a ticket: the time in Cormorant at `--t-xl`, a perforated edge, and a thumbnail of the cover.
5. **Design the leftover default screens and controls.**
   - Join form: replace the native checkboxes and selects with a Mon to Sun strip of day tiles, using the same sliding ink fill as the guest chips, and paired time steppers.
   - Put the terrace photo behind the join form's header.
   - Give the broken-link page an image (the candle-table photo, dimmed) and remove its stray bottom rule.
   - Why: these are the screens I'd call templates (hard fail 7), and they are where "nothing default" (craft) is lost.

Verdict: fail: hard fails 1 (30+ words and the banned stack on the phone hero), 5 (one accent on cream on every working screen) and 7 (join form and broken-link page read as a template); concept, composition, typography, colour, imagery, motion and distinctiveness score 3 and craft and polish 2, all under 4.

## In-app proof

`proof/app-chat.png`: the owner's capture from the Polkadot app on Android, 18 Dec 2026 at 21:16 Malta time (20:16 UTC), with the worker added under Settings → Debug menu → Product bots. The owner had added their own restaurant, The Pub, and booked it by text in its chat: "table for 1 Monday 7pm" got "The Pub isn't open for bookings on Mon 21 Dec" with its hours; "table for 2 Tuesday 7:30pm" got "7:30 PM Tue 22 Dec is free for 2" with four numbered times; "1" got "Approve it in the Polkadot app", and the booking went through the app's approval.

What that run found, and what was fixed after it:
- The "you're booked" message never arrived. The app refused it because its preview text (`alt`) held blank lines ("alt must not contain control or bidirectional characters", shown in the Reserved room). Every preview is now one plain line (`cleanAlt` in `src/worker/logic.ts`, with a test).
- The owner then said the guest side looked good, but changing the number of people didn't reach the restaurant's bookings chat. The owner had booked their own restaurant, and the contract took any call from the owner's account as the restaurant's, so the party change was refused, and the guest's messages would have been filed as the restaurant's. `change()` now treats the guest as the guest, and `note()` takes which side is writing; a forge test covers it, and the deploy's smoke round now changes the owner's own booking's party on Paseo. The contract was redeployed (new address, empty state) with the owner's yes, and the bot's memory is now kept per contract.
- After both fixes the owner checked again in the app and wrote "looks good to me, no screenshot needed". There is no capture from after the fixes.

## Changes since round 1

- **In the app:** the two fixes above (preview text, and an owner who books their own restaurant), plus version 1.1.0.
## Changes since round 1

- **Restaurant's chat:** each new booking comes with "Message guest" and "Cancel" buttons, a guest's message with "Reply", the help post with "Today's bookings"; after "Message guest" or "Reply", the owner's next words go to that guest (`src/worker/bot.ts`, `src/worker/logic.ts`). Typed commands still work but are no longer the way in.
- **Copy:** the headline is "Table bookings, with a chat for every guest" (one chat per guest and restaurant, as built); the sample bar's lines are plain ("The restaurant is closed, but he can still book."); "late 15" became "15 min late"; "Share and rules" became "Link and settings"; "What the chat sent you" became "Your chat with Cevichería Marisol"; a browser visitor on a restaurant link reads "Booking happens in the Polkadot app. Open this same link there on your phone to book a table at …", and the home page says guests book in the Polkadot app and a web browser can only look around.
- **Chat preview:** the home mock and the booking's chat preview show the options as buttons, not "1. …" with a typed "1"; the preview is no longer a bubble inside the booking card.
- **Tonight's plan:** a colour key under the table view; the now line runs behind the bars so labels aren't cut; on phones the list by time comes first and the table view second; the list is one line per booking, not cards.
- **Booking detail:** "Cancel booking" is a quiet text button under Seated and Message.
- **Book bar:** stays in place on wide screens, so it never sits on the chosen time; on phones the page scrolls the chosen time clear of it.
- **Sample bar:** about half its old height.
- **Hero:** a clean crop of the booking page with nothing sliced; the README no longer links a capture that doesn't exist.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (Marisol, who owns a 40-seat restaurant in Little Havana and takes bookings by WhatsApp, Instagram and phone into a paper book; her guests Daniel and Sofía; 36 dated, sourced quotes from restaurant owners, trade press and diners' reviews).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (WhatsApp Business plus a paper book, OpenTable, Resy, SevenRooms, TheFork, Tablein, Eat App).
3. Original: `site.json` `originality` (shape `place`, nearest `sign-off-dec16`, `settle-tab-dec06`, `arrivals-board-dec12`), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (WhatsApp Business, OpenTable for Restaurants, OpenTable for diners), `public/hero/book-phone.png` and `public/hero/plan-phone.png` from the live site at 500px, the 390px screenshots in the Quality checks run.
5. Chat in the Polkadot app: `proof/app-chat.png`, the owner booking their own restaurant by text in the app (see "In-app proof", including what it found and what was fixed).
6. README and hero screenshots: `README.md` ("Why it's useful", "How it works", "Why Polkadot", "For developers"), `public/hero/book-phone.png`, `public/hero/plan-phone.png`, `public/hero/plan-desktop.png`, the home screen's hero picture, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (round 2: Verdict: build) and "Independent review" above.

## Minimums

- **Useful:** the pitch and scenario in `PRODUCT.md` (Cevichería Marisol, Daniel's table for four on Saturday at 8, Sofía's birthday candle, Hannah running 15 minutes late, two phone bookings at 4 pm). The sample (`src/demo.ts`) plays that Saturday with the same names, tables and times from fixed keys, so it ends the same way every run; the live site's plan shows "11 bookings · 38 guests · 7 seated · 1 running late".
- **Deep:** `algorithm` (fitting parties to tables over time: the smallest free table that fits, best fit in time, and a valid plan for several phone bookings saved together whenever one exists, including one that needs a swap; property-tested in `src/domain/tables.test.ts`), `crypto` (names, phones and messages sealed between the guest's and the restaurant's keys with X25519 and XChaCha20-Poly1305, `src/domain/seal.ts`), `multiparty` (book, change, late, coming, cancel, arrived and no-show between a guest and a restaurant, with deadlines both ways, a deposit that comes back by default if the restaurant marks nothing, and refunds that wait in `owed` if a transfer is refused).
- **Stack-deep:** `contracts`, `assets`, `identity`, `app`; see "Stack depth".
- **Technical:** 47 unit and property tests (`npm test`, passing in Quality checks run 50369092123), with fast-check properties for the table fitting, the time grid across daylight saving, the sealing and the chat parser; 38 Foundry tests including `testFuzz_CashAndTablesStayConsistent` (`contracts/test/Reserved.t.sol`, 38 passed in the same run); adapters with timeouts and an in-memory fake in `src/chain/`. The contract's smoke round ran on Paseo Asset Hub in the "Deploy contract to Paseo" run 50360877284: the Test Kitchen restaurant with 8 tables, a booking for 2, the same table and time refused for a second party, a cancel that frees the table, and a personhood read.
- **Native:** the product chat (`src/worker/`): a home room, a room per restaurant for each guest and a bookings room for each owner; booking by text in English and Spanish ("table for 4 saturday at 8", "mesa para 4 el sábado a las 8") with numbered times, changes ("make it 6"), "late 15", messages both ways, the reminder the day before with "Yes, we're coming" or "Cancel booking", the owner's new-booking, late, cancel and message posts, the day's list from 10 AM, and arrived or no-show from the owner's room, with buttons on each booking to message the guest, cancel, mark seated or no-show. Plus notifications, the username, host storage, the app's theme and links that open a restaurant inside the app. All unproven inside the app (see "In-app proof").
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "Online, phone and walk-in bookings go in one book that won't give a table twice, and nobody charges me per guest for it."
- The flow: every step of a booking is a contract call (`book`, `addBookings`, `change`, `late`, `coming`, `note`, `cancel`, `restaurantCancel`, `arrived`, `noShow`, `claim`). `book` and `addBookings` refuse a party at a table too small (`BadTable`) or a table already held for any part of the stay (`TableTaken`); the page and the chat read `restaurant()`, `bookingsBetween()` and `notes()` back for tonight's plan.
- The removal test: with a spreadsheet or a server in its place, the chat's instant answer and Marisol's phone bookings are two lists that can promise the same table, and someone has to run and pay for the server.

**Assets (CASH)**
- The person's words: "For a table of six I leave $60, and it comes back when we arrive or if we cancel by 5 pm."
- The flow: a restaurant sets a deposit from a party size up; the guest approves CASH and `book` pulls it; `arrived` or a cancel before the cutoff returns it, `noShow` or a late cancel pays the restaurant, and if the restaurant marks nothing within a day the guest takes it back with `claim`. A refused transfer waits in `owed` for `withdraw`.
- The removal test: without it, a deposit is a card hold run by a platform that decides who is a no-show and keeps a cut.

**Identity (People chain personhood)**
- The person's words: "With verified people only on, one person can hold two upcoming bookings here, and a guest I block stays blocked whatever account they use."
- The flow: `book` reads the guest's personhood status and alias (`personOf`); a people-only restaurant refuses unverified guests (`NotAPerson`), counts upcoming bookings per alias (`TooMany`) and checks blocks by alias (`IsBlocked`). Off by default.
- The removal test: without it, a reseller books every Saturday table from fresh accounts and a block lasts until the next account.

**App (the Polkadot app as host)**
- The person's words: "I write 'table for 4 Saturday at 8' in the restaurant's chat at 11 pm and I'm booked before I put my phone down; Marisol sees it in her bookings chat in the morning."
- The flow: the worker in each person's own app reads the book, answers typed requests with numbered times, asks before the transaction that books, changes or cancels, posts each change once, schedules the reminder the day before, and tells the owner about new bookings, late notices, cancels and messages; "Open the restaurant" opens the page at that restaurant.
- The removal test: without it, guests go back to WhatsApp, where nothing answers until the owner looks up from the stove.

## Invariants

| Promise | Test |
|---|---|
| No two parties are ever at one table at the same time | Foundry `test_NoTwoPartiesOverlapAtOneTable`, `test_OverlapIsCaughtAcrossMidnightUtc`, `test_EntriesInOneSaveCannotOverlapEachOther`, `testFuzz_CashAndTablesStayConsistent`; `src/domain/tables.test.ts` "the chosen table always seats the party and is free for the whole stay" |
| A party never gets a table too small, and gets the smallest that fits | Foundry `test_BookRejectsBadRequests`; `src/domain/tables.test.ts` "Daniel's four at 8 on an empty Saturday gets a four-top, not the six", "best fit in time" |
| Several phone bookings save together whenever any plan fits them | `src/domain/tables.test.ts` "saving several entries at once: a valid plan whenever one exists, and only then", "a plan that needs a swap" |
| Every slot offered is a real one in the restaurant's own time | `src/domain/schedule.test.ts` "every slot is on the contract's grid, inside the hours, on the right local day, in order", "daylight saving", "India's half-hour offset" |
| A deposit always ends with the guest or the restaurant, never stuck | Foundry `test_ArrivedReturnsTheDeposit`, `test_CancelBeforeTheCutoffRefunds`, `test_CancelAfterTheCutoffPaysTheRestaurant`, `test_NoShowAfterTheGrace`, `test_GuestTakesTheDepositBackWhenNothingWasMarked`, `test_RefusedRefundWaitsInOwed`, `testFuzz_CashAndTablesStayConsistent` |
| A no-show can't be marked before the grace runs out | Foundry `test_NoShowAfterTheGrace`, `test_LateHoldsTheTable`; `src/worker/bot.test.ts` "the owner marks arrivals and no-shows from the room, not before their time" |
| Only the guest or the restaurant changes a booking | Foundry `test_OnlyTheGuestOrTheRestaurantChanges`, `test_OnlyTheGuestCancelsBeforeTheStart`, `test_OnlyTheOwnerSavesEntries`, `test_RulesOnlyByTheOwnerAndKeepTheGrid` |
| Names, phones and messages are readable only by the guest and the restaurant | `src/domain/seal.test.ts` "Sofía's candle request: Marisol reads it, and so does Sofía later; nobody else can", "a changed byte is refused rather than misread", "seal then open gives back any text, for any pair of keys" |
| A people-only restaurant counts people, not accounts | Foundry `test_VerifiedPeopleOnly`, `test_BlockingStopsTheGuestAndTheirOtherAccount`, `test_NoPrecompileMeansNoVerifiedBookingsButOthersStillWork` |
| Each chat post goes out once, in the guest's language | `src/worker/logic.test.ts` "a new booking is confirmed once, in the guest's words, and a change is posted once", "Spanish rooms get Spanish words, with 24-hour times", "an old booking seen for the first time is remembered without a post" |
| Chat options can't act on a booking they weren't offered for | `src/worker/logic.test.ts` "action ids and room sources round-trip, and junk is refused", "typed replies pick options by number, words, yes/no and time" |
| What a guest types never crashes the parser or loses their words | `src/domain/parse.test.ts` "parse never throws, and a message keeps the guest's words" |
| Money survives the words people type | `src/domain/money.test.ts` "any whole-cent amount survives a round trip through the words" |

## Musts

- Architecture: `src/domain` pure, `src/chain` one adapter per capability with timeouts plus an in-memory fake, `src/ui`, `src/screens`, `src/worker` sharing `src/domain`; TypeScript strict; the chain client loads after first paint. Done.
- Money in `bigint` with CASH's 6 decimals; dollars shown with symbol and grouping. Done (`src/domain/money.ts`).
- Demo mode on the fake, the scenario's names and times, fixed keys, four moments reachable by links. Done.
- Tests: domain unit and property tests, worker tests, Foundry for every function, error and listed attack. Done.
- `quality.json`: nine states including the four sample moments, the booking sheet, a booking's detail, the sign-up form and a broken link. Done; all 36 screenshots (phone and desktop, light and dark) in Quality checks run 50369092123 had no overflow, console error or serious axe issue.
- Interaction: in-page sheets that name the outcome, no `window.confirm`, transform and opacity motion only, reduced motion honoured, 44px targets. Done.
- Transaction UX: the sheet says what the call does, the table, the time, any deposit and when it comes back, and what becomes public; status words through approval and sending ("Waiting for your approval in the Polkadot app…", "Sending to Paseo…"); plain-words errors that say whether anything was sent. Done.
- Space: one column on phones with the Book button pinned at the bottom; tonight's plan scrolls sideways with the table numbers pinned and opens at the time now; on desktop the whole evening fits. Done.
- Accessibility: landmarks, `<dialog>` sheets with focus in and back, labelled controls, tabs with arrow keys, chips with pressed states, each plan bar named by its visible text plus time, party, table and state. Done.
- Contract: no owner or admin, 20 custom errors mapped to words, events for every change, bounded loops, views for other sites listed in `ECOSYSTEM.md`. Done; deployed with a smoke round.
- Product chat: posts each change once, numbered options for every next step, a confirm before each transaction, typed messages answered in English or Spanish, "Open the restaurant" to the page. Done in code; unproven in the app.
- Listing: README row, `ECOSYSTEM.md` row, `docs/ideas.md` row. Done.
- Never Unbounded: DM Serif Display and DM Sans. Done.
- Worker code is ASCII only: `build-worker.mjs` fails the build on any other byte and prints where it is; regexes that hold accented letters use `\u` escapes, because esbuild doesn't escape them.
- **Fixed during the build:** non-ASCII bytes in the worker from regex literals (above); a plan bar whose spoken name didn't match its text (axe label-content-name-mismatch); the plan opening at 5 PM with "now" off the right edge; the Book button below the fold on a phone; the chat preview closing on every 15-second refresh; day checkboxes shrinking on the sign-up form; "Add the restaurant's name" shown as an error before anyone typed; "1 people".

## Polish

Checked live on Paseo (reserved-dec18.paseo.li) through the dot.li browser bar, signed out, in a 500px phone window and a 1280px desktop window, light theme. The Quality checks run adds 390px and desktop shots in light and dark with overflow, console and axe checks.

- **First screen:** "Table bookings, with a chat for every guest", with "Add your restaurant" and "See a sample restaurant", a line for guests ("Use the link the restaurant gave you, or see your bookings"), and a real screenshot of booking at the sample restaurant. The restaurant page leads with the name, hours and rules, then "Book a table" with the Book button pinned in thumb reach.
- **Real content everywhere:** the sample is the PRODUCT.md Saturday (Marisol, Daniel, Sofía, Hannah, Kevin, the Bakers); empty states say what will appear.
- **Numbers and times:** times in the restaurant's own zone with the zone named ("Time (EST)"), "Today, Sat 19 Dec", "held to 8:15 PM", "11 bookings · 38 guests · 7 seated · 1 running late", plural forms, "1 person".
- **Tonight's plan:** one lane per table, seated parties in green, parties to come in pink, a late party's held time hatched in amber, a red line at the time now, table numbers pinned while the evening scrolls sideways, and the same evening as a list by time underneath.
- **Copy:** buttons say what happens ("Book Sat 19 Dec, 8:00 PM for 4", "Save 2 bookings", "Add my restaurant"); the booking form says who can read the name, phone and note; the sign-up says "No monthly fee, no fee per guest".
- **Craft details:** a drawn table-and-chair mark, favicon, title, description and share image; designed focus rings; tabular figures; chevrons on folding rows.
- **Dark mode:** its own palette in `src/tokens.css`; seen only in the CI screenshots.
- **Edges:** a broken link has its own page ("This link is missing part of its number"); Paseo out of reach keeps the last bookings with "Couldn't reach Paseo just now, so this may be out of date"; a paused restaurant says online bookings are paused and to call; full times are greyed out with "No table for 4 left this day. Try another day, or fewer people."; outside the Polkadot app the page reads from Paseo and an action says to sign in first.

## Adversarial

- **Two channels promising one table:** the contract refuses any overlap at a table, whoever books; phone bookings saved together are checked against each other too.
- **Six people at a table for four:** refused by the contract (`BadTable`) and never offered by the page or the chat.
- **A reseller or a bot taking every Saturday table:** a guest can hold at most four upcoming bookings per restaurant; with verified people only on, two per real person, whatever accounts they use.
- **A restaurant keeping a deposit unfairly:** a no-show can only be marked after the start plus the grace (more if the guest said they're late); if the restaurant marks nothing within a day, the guest takes the deposit back; the restaurant's marks are public.
- **A guest cancelling at the last minute to dodge a deposit:** after the cutoff the deposit goes to the restaurant; before it, it comes back.
- **Reading other people's names or messages:** they're sealed to the guest's and the restaurant's keys; the contract stores only ciphertext, and a changed byte is refused.
- **Acting twice or out of order:** each write checks the booking's state and time; chat options carry the booking id and are refused for anything else.
- **A confused person:** the back button and two tabs read the same chain state; a second press is stopped while sending; a slow network keeps the last list with a note that it may be out of date.

## Untested

Run in the app by the owner, on one account that both owns the restaurant and books it: adding a restaurant, booking by text with numbered times and the app's approval (captured in `proof/app-chat.png`), and, after the fixes, the booked message and a party change reaching the bookings chat (the owner's word, no capture).

Not yet run in the app:
- a guest and a restaurant on two different accounts and phones;
- "late 15", messages both ways, the reminder the day before, the owner's buttons and the day's list;
- signing `addBookings`, `late`, `cancel`, `arrived` and `noShow`;
- a CASH deposit end to end (approve, book, arrive, refund), and sealing between two real accounts' keys from `deriveEntropy`;
- the personhood precompile with a real verified person (the smoke round's account reads as unverified);
- notifications, host storage, the username lookup, the theme and opening a restaurant inside the app.

The contract itself is tested on Paseo Asset Hub by the smoke round.

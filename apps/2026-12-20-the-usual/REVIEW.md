# The Usual: review

The builder's evidence, then the independent reviewers' verdicts, newest first. Verdicts are pasted word for word and never edited.

## Independent review

### Round 1, 20 Dec 2026 (fresh reviewer, general-purpose subagent with the final review prompt; judged from the CI screenshots because the cloud computer can't open paseo.li; headings demoted to fit this file, words as written)

(Method: I only read files. To see the tall full-page captures at full size I saved crops to /tmp/rv/. Nothing in the repo was touched.)

#### Step 1: first impression, before reading the builder's notes

**What it's for:** a standing weekly order with a cutoff, a skip and a pickup window for the regulars of a small home bakery. The regular sets "1 country loaf, up to $12 a week" once. It buys itself every Thursday night, and the baker gets one final, paid number to bake to on Saturday.

**Who would use it:** a cottage baker with about 30 to 60 regulars, and those regulars.

**Would I?** As a regular at a porch bakery, yes. "Skip by replying 1" and "never think about it again" is a real improvement on a weekly Google Form plus Venmo. As the baker I'd want it even more: the 57 and the dough plan are the strongest screens.

**First thing that looks worse than the references:** the punch card, which is the signature element. It sits on the home screen and on Mira's screen.
- Too Good To Go, Misfits and Starbucks all lead with rich, real food imagery.
- This card shows seven flat, identical tan discs in rgb(184 152 104). That is the `--ph-colour` placeholder from `photos.gen.json`, not the loaf photograph the code and README promise "through the holes".
- A stranger reads them as empty slots, not punched holes. The "punch" on Thursday changes a dashed ring into another flat disc, and you can barely see it happen.
- This holds in every capture, light and dark, and in the README's own heroes. The README's alt text describes "six punched through to a photograph of a loaf", which is not what the image shows.
- Likely cause: `src/ui/card.ts:121` puts a relative `url("./photos/…")` inside a custom property (`--loaf-s`). That resolves against the bundled stylesheet's path, not the page's.

Other things I noticed in the first pass:
- **Demo bar takes the primary action.** On every sample screen the sticky bar's full-width red button ("Skip ahead to Thursday 8 pm", "Skip ahead to Saturday morning") is the loudest thing in thumb reach. The product's own action is an outline button mid-page ("Skip this week").
- **Sam's join screen has no button to join.** `bakery.ts:89` swaps `joinBar` ("Start my usual") for the demo bar. The one screen that shows how a regular signs up never shows the sign-up action, on phone or desktop.
- **Ines's bake screen has two equal red primaries.** "Out of the oven" and "Skip ahead to Saturday morning" sit about 250px apart.
- **The dough table runs off the phone.** The quality report flags `div.dough-item` at 16 to 392 of 390px, and those captures are 392px wide. The "Salt" column touches the edge.
- **Pickup list before Saturday:** every row has an empty 40px left gutter (a blank `span.tick-done`), so 32 names look indented for no reason. The list is 32 unpaginated rows, about 2,000px of scrolling.
- **Saturday:** the collected row strikes through "Mira at the door" with the red "at the door" inside the strike, so it reads as an error.
- **"Your regulars' link" is broken outside the app.** It shows `https://the-usual-dec20.paseo/#b=1` (`APP_URL`, which only resolves inside the Polkadot app). The pitch has Ines posting it once on Instagram, where it is a dead link in any normal browser.
- **Chat is only described.** "It lives in Chats" / "In Chats" are paragraphs at the bottom of each page. There is no "Continue in Chats" action and no proof.

#### Step 3: gates and owner's points

**Gate 4, phone first: fail.**
- The typography and the row-based lists are disciplined, with no card-in-card, and the home screen's primary is in thumb reach.
- But next to the references the screens are text-heavy documents, and the one visual idea renders as blank tan circles.
- Each demo screen has a second red primary that isn't the product's action, Sam's screen has no join button at all, and the dough table overflows the phone.
- Desktop bakery screens leave the left column empty below the card.

**Gate 5, chat in the app: fail.** There is no `proof/app-chat.*`, and REVIEW.md says "Not yet proven". On the page, the chat is a paragraph at the foot of each screen rather than a step in the flow: no "Continue in Chats", no moment that sends you there.

**Gate 6, explained: pass, with faults.**
- The headline "A standing order for your Saturday loaf." and the README's first sentence pass the ten-second test.
- The three heroes are the real product.
- Faults:
  - The "Thursday 8 pm: bought" hero crops past the card, so it is mostly a spares list and a settings table.
  - The alt text describes a photo that isn't there.
  - There is no chat hero.

**Owner's Fair Shake points:**

| Point | Fixed? | Why |
|---|---|---|
| UI on mobile | Partly | Far better than a squeezed desktop. Still below the references, and with visible defects (blank card holes, overflowing table, competing red buttons, missing join button). |
| Real purpose | Yes | A researched, weekly, specific job. |
| Chat integration | No | Not visible anywhere and not proven. |
| Hero screenshots | Yes | Real product. One is weak and none shows the chat. |
| Why it's useful | Yes | "What changes" on the home page and the README's three lines are plain and convincing. |
| Creativity | Partly | The punch card is a genuine idea, but as rendered it doesn't read as one. |

**Toy tests (RECIPE.md):**
- **Pass:** 1 (the contract enforces weekly caps and pulls money), 2 (baker plus regulars), 3 (contract, assets and statements all do work), 5 (dough plan with fast-check), 6 (weekly cutoff), 7 (not a template).
- **Not shown to pass, judged on evidence:**
  - **4, "the demo is the product":** every core moment I saw (the run, the receipt, out of the oven, pickup) exists only in `#demo`. REVIEW.md "Untested" says the real flow hasn't run in the app.
  - **8, "ignores the app":** the worker, rooms and notifications exist in code, but nothing shows the site behaving differently inside the app.

#### Step 4: scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 4 | The headline, the "What changes" rows and "For the baker, one number. 57" make the who and the why clear in seconds, on the home screen and in the README. |
| Visual craft | 2 | The signature punch card shows flat placeholder discs in every capture, README heroes included. The dough table overflows 390px, the pickup list has an empty gutter, the collected row's strikethrough reads as an error, and the desktop left column is empty. |
| Interaction quality | 3 | The skip bottom sheet ("Not now" / "Skip this week") and the steppers are good. But the demo bar's red button is the primary on every sample screen, Sam's "Start my usual" is never shown, and the bake screen has two equal primaries. |
| Accessibility | 3 | Axe is clean and the pickup ticks have labels. Captions are small and grey ("$736 held for this week" on a photo, the dark-mode amber "Not bought"), the table causes horizontal overflow, and several targets are bare text links ("Add one", "Change"). |
| Performance | 3 | Responsive AVIF/WebP photos and a deferred chain client look sensible. Nothing was measured on a device. |
| Robustness | 3 | Thorough domain, contract and fuzz tests, and a good broken-link screen. But a CSS bug kills the signature visual in every capture, and the regulars' share link is an app-only URL. |
| Depth of Polkadot use | 3 | The design is strong: a capped mandate, the CASH allowance via `approve_transfer` in a batch with `join`, and the statement store for "at the door". None of it is visible to the person: receipts have no link to check them on chain, and nothing has been seen working outside the mirror. |
| App integration | 2 | The worker rooms and notifications are written, but there is no in-app proof. On the page, Chats is only a paragraph, with no hand-off into it. |

#### Step 5: the three changes that would most improve it

1. **Get the chat proof and put Chats in the flow.**
   - Capture the "Small Hours Bakery, your usual" and "bake list" rooms in the Polkadot app, with the receipt, a "1" skip and "Out of the oven", and make one of them a README hero.
   - On the page, replace the "In Chats" paragraphs with a primary "Continue in Chats" action at the moments that matter: after starting a usual, after skipping, after the run.
   - Make the regulars' link the `paseo.li` URL, which opens in a browser and hands off to the app.
2. **Fix the punch card so it is the hero it was designed to be.**
   - Make the loaf photograph actually paint through the holes, for example with absolute URLs or an `<img>` under the SVG mask.
   - Make the Thursday punch readable at a glance.
   - Re-shoot the heroes so "Thursday 8 pm: bought" shows the punched card, and fix the alt text to match.
3. **Stop the sample's controls from replacing the product's actions.**
   - Make the demo bar a small, neutral control (not full-width brand red) that never replaces the screen's own primary, so Sam's screen shows "Start my usual".
   - Give the bake screen one primary.
   - Fit the dough table to 390px (stack by mix, or let only that block scroll), drop the empty tick gutter before Saturday, and fix the collected row's strikethrough.

Verdict: not yet: gate 4 (phone first) fails, gate 5 (no in-app chat proof) fails, toy tests 4 and 8 not shown to pass, and visual craft (2), app integration (2), interaction quality (3), accessibility (3), performance (3), robustness (3) and depth of Polkadot use (3) are under 4.

## Design review

### Round 2, 20 Dec 2026 (fresh reviewer, failed; after the round 1 fixes; judged from the CI screenshots and filmstrips; headings demoted, words as written)

Design review: The Usual (2026-12-20). This judges visual and motion design only, from the files in /home/user/review2/ and DESIGN.md.

#### Step 1: First impression

**The idea in one sentence.** A bakery loyalty punch card turned into the standing order itself: each Saturday the contract buys is a hole punched through to the bread.

**Would I mistake it for a template?** Not the home phone hero. The punch card with photo-filled holes, a stamped "skip" ring and a dashed "Thu 8 pm" slot belongs to this product. Below the card, though, it is the daily-site kit again: a cream ground, serif headings with a hairline rule, outlined pills on every screen, one red filled button and rounded kraft panels. The demo pages (demo-wednesday, demo-punch, demo-thursday, demo-sam-join), the baker console (demo-bake, demo-saturday) and new-bakery could swap logos with an earlier site.

**Weakest screen: demo-saturday on the phone, with demo-bake close behind.** This is the baker's half of the product, and it is 4,600px of flat rows:
- Thirty-two default square checkboxes, a bare grey ✓ and a green "Collected" word.
- The "Dough" tables overflow sideways inside a kraft card. "Salt", "Seeds" and "Olive" are cut off at the right edge on a 390px screen.
- The "57 over crumb" header repeats the home band's composition exactly.
- On desktop (demo-bake-desktop-*), the right column ends about a third of the way down, leaving about 2,000px of empty space beside the pickup list.

**What a designer would screenshot.** Almost nothing. The nearest is the punch card on the home phone hero. But it renders as a beige card with eight bevelled, rimmed discs, not as holes cut through to one loaf. The grey discs on 7 Nov and 5 Dec read as granite, not bread. The promised reveal, "after eight Saturdays you see the whole loaf", is not visible in any screenshot. The bold move exists on paper and half-lands on screen. As it stands, this is safe.

#### Step 2: Does it deliver the team's intent?

Partly.

**What is delivered:**
- The concept, the Young Serif and kraft palette, the one-photographer shoot and the skip stamp are all there.
- The motion table is mostly built:
  - The home filmstrip shows the card fading in with the slots staggering in.
  - The 26 Dec slot punches by 2000ms.
  - The bake count rolls 9 → 37 → 52 → 57.
  - The sheet rises.

**Where it falls short:**
- **The bold move is not legible.** The Art direction says "the photo is only ever seen through the holes… after eight Saturdays you see the whole loaf." In the build, each hole is a 50px disc with a rim and an inner shadow. Each shows a different-coloured macro crop. Nothing reads as one continuous loaf behind one sheet of card.
- **The phone card is not "edge to edge".** It is inset 8px, which also breaks the 16px text margin it sits beside.
- **Sam's first visit (demo-sam-join) shows no card at all.** That is the one screen where the reveal story should begin, with an empty card.
- **Key screens says "each part now has its own object".** In practice every object is a rounded kraft or white panel with the same radius and padding.
- **The brief's own "Not this: cards in cards" is broken.** On every regular's page, Spares this week puts white cards inside a kraft card.
- **Motion personality is "mechanical and short; a punch is quick and final".** The entrance is a generic opacity fade, finished by about 300ms. Nothing in it is mechanical: no die-press, no card sliding into a slot. The punch itself can't be judged frame by frame from the end-state screenshots.
- **Imagery is consistent but thin.** It is three views of one loaf. There are no hands, no counter, no paper bag at the door, no morning light. And the bakery header uses a different photo by time of day, so demo-wednesday and demo-thursday show the same bakery with two unrelated heads.

#### Step 3: Hard fails (section 6)

1. **Banned first screen, or 30+ words above the fold on a phone: yes (narrowly).** It is not the banned pattern. But the 390×844 home viewport shows "A standing order for your Saturday loaf." (7), "Each hole is a Saturday it bought." (7), "Watch a week at Small Hours" (5), "I bake: set up my bakery" (6), then "What changes" (2) and about 15 words of its first item. That is about 42 words of running text, before counting the card's own "Small Hours Bakery / Mira · 1 country loaf · up to $12" (about 10 more). The team's own brief sets ≤30.
2. **No photography or illustration: no.** Three Pexels photos by Evans Joel are used: the punch holes, the bakery head and the crumb band.
3. **Nothing animates on load or on the main interaction: no.** The filmstrips show the entrance stagger (0 to 300ms), the count roll 9→57 on demo-bake and the punch on the 26 Dec slot at 2000ms on home. The skip sheet rises.
4. **Value section of equal bordered cards: no.** Home "What changes" is three hairline-topped text columns, not bordered cards.
5. **One accent on cream: no, narrowly.** The kraft ramp, the char band (home "57" band, the "Your room in Chats" panel) and the photos add range. Even so, demo-wednesday light reads as cream plus oven-red plus tan.
6. **Stock photos that don't belong together, or a phone crop showing a sliver: no.** It is one shoot, and the bakery head and crumb band crops hold at 390px. One caveat: the 50px macro crops inside the holes don't read as bread.
7. **A screen I'd call a template: yes.**
   - new-bakery phone is a stock form. It has "Set up your bakery", a label, a bordered empty input, and a "Price card" table of inputs inside a tan card. The item names are truncated to "Country lo…" and "Another lo…", with a disabled grey pill below.
   - demo-saturday is a default checkbox list.
   - Neither carries any of the art direction.
8. **Stock AI habits from 2.5: yes.**
   - **demo-wednesday, demo-thursday, demo-punch, demo-skip-sheet:** the monospaced line "Sat 26 Dec · Small Hours Bakery" sits above the heading "On for Saturday." / "Bought for Saturday.". The standard names this exact case: "not the brand over a ticket".
   - **demo-wednesday, demo-thursday, demo-punch, demo-skip-sheet, demo-sam-join:** a small grey label "Your room in Chats" sits above the heading "Small Hours Bakery, your usual". That is an eyebrow.
   - **demo-wednesday, demo-punch, demo-thursday, demo-skip-sheet:** a small heading "Your usual" sits above a larger bold display sentence, "1 country loaf every week, never more than $12…". It is an inverted eyebrow; the label is smaller than the line it labels.
   - **Not found:** italic or coloured emphasis, two-beat headlines, decorative numbering, tilted devices, glow or glass, em dashes or banned copy words (none in src/), and filler furniture.

#### Step 4: Scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | The punch card is a real idea that comes from the subject, but it lives in one component. The "see the whole loaf" reveal doesn't read, and the regular's and baker's pages are generic panels and rows. |
| Composition and layout | 2 | The home desktop hero leaves the right half empty, with the caption and button floating at its foot. "What changes" and "How a week goes" stop at about 824px while the band runs to 905px. The demo-bake desktop right column dies a third of the way down. The phone card breaks the 16px margin, and the regular's pages are stacked panels. |
| Typography | 3 | Young Serif has character, and the scale and big numbers are decent. But there are three families (Young Serif, Instrument Sans, Courier Prime) against the two-family rule, and display tracking is −0.01em against the −0.02 to −0.04em the standard asks for. "Until Thursday 8 / pm" breaks onto two lines on home desktop, the "Your usual" heading is smaller than its sentence, and the new-bakery inputs are truncated. |
| Colour and tone | 3 | The OKLCH ramps (flour, kraft, oven) and the char band are good. Dark mode is not lit: the kraft card and the Dough, Menu and Spares panels stay full-brightness tan on near-black and become the loudest things on demo-bake-dark and demo-wednesday-dark. |
| Imagery | 3 | One photographer and one grade, cropped acceptably. But it is one loaf three ways, the hole crops read as stone, and nothing shows the bakery, a person's hands or the pickup moment. |
| Motion | 3 | The entrance stagger, the count roll and the punch exist. The entrance is an opacity fade that is over by about 300ms, with no settle on the photograph and nothing "mechanical". The signature moment is short, not memorable, from the evidence given. |
| Craft and polish | 2 | Dough tables are clipped on the phone, new-bakery item fields are truncated, and the pickup list uses default square checkboxes. Spares is a card inside a card, there are outlined pills on every screen ("Skip ahead…", "Skip this week", "Add one", "Top up"), and the desktop sticky bar on new-bakery sits over the "When" fields. |
| Distinctiveness | 3 | The home card is ownable. Every other screen could swap logos with an earlier cream, serif and red daily site. The bold move doesn't land. |

#### Step 5: The five changes that would most improve it

1. **Make the bold move legible, then make it the hero.**
   - Draw the card as one sheet of kraft over one continuous loaf-top photograph. Position the photo in the card's coordinates, not per hole, so punched holes show adjacent parts of the same loaf.
   - Make the holes true cut-outs: drop the rims, bevels and inner shadow, and show a hard paper edge only.
   - Enlarge them to a 4×2 grid of about 76px slots that nearly fills the card.
   - Run the card full-bleed on the phone and across about 7 of 12 columns on desktop, with the headline overlapping its top edge.
   - Give demo-sam-join an empty card that punches its first hole when "Start my usual" is pressed.
   - Make the punch mechanical: the card dips 2px, the disc drops with a 40ms hold, and the hole reveals bread.

   This is the one idea the product owns, and today it reads as eight beige buttons.

2. **Rebuild the regular's page (demo-wednesday, demo-thursday, demo-punch) without the kit.**
   - Delete "Sat 26 Dec · Small Hours Bakery" above the ticket and fold the date into the line under the heading.
   - Delete the "Your room in Chats" label and make the heading itself say "Your room in Chats: Small Hours Bakery".
   - Drop the small "Your usual" heading and let the display sentence stand alone.
   - Turn Spares into a kraft shelf of ruled rows (name, "2 left", price, a small "+"), with sold-out items struck through, instead of white cards inside a card.
   - Replace the outlined pills with one secondary style: an underlined oven-red text button or a filled kraft-2 chip.

   This clears hard fail 8 and the card-in-card that the team's own brief bans.

3. **Design the baker console (demo-bake, demo-saturday) as a bake sheet, not a list.**
   - On the phone, set Dough as stacked per-mix rows ("Mix 1 · 16 loaves" with flour, water, levain and salt on two lines) so nothing overflows.
   - Replace the 32 checkboxes with a typed pickup roll. Each name gets a large tap target, and on tick an oven-red stamp ring (the skip stamp's sibling) lands with a short scale-in. Group the names by order so the baker bags by kind.
   - On desktop, make the right column sticky ("To bake", Dough, Menu) beside the scrolling roll, so the 2,000px void is gone.
   - Give the header a different composition from the home band, for example the count set against a dough-weight bar, so "57 over crumb" isn't used twice.

4. **Turn new-bakery from a form into the card being printed.**
   - Show a live kraft price card or menu board on the left (on top on the phone) that typesets the bakery's name in Young Serif as it is typed, and the items in Courier as they are added.
   - Let the inputs edit that object directly.
   - Fix the truncated item fields: full-width name on its own line, then price and spares.
   - Keep the desktop sticky bar from covering the "When" fields.

   Today it is the most template-like screen in the product.

5. **Fix the fold, the desktop grid and dark mode.**
   - Add about 120px of space under the home phone hero so "What changes" starts below 844px, which gets it under 30 words.
   - On home desktop, put the caption and button under the card on the card's grid instead of floating in an empty right half. Align "What changes" and "How a week goes" to the same 12-column measure as the band, and stop "Thursday 8 pm" breaking.
   - In dark mode, relight the kraft: card and panels at roughly kraft-4 or kraft-5 lightness with light print, and the photo in the holes kept at its grade, so the card glows softly instead of blazing tan on char.

Verdict: fail: hard fails 1 (about 42 words above the fold on home phone), 7 (new-bakery and demo-saturday read as templates) and 8 (the "Sat 26 Dec · Small Hours Bakery" ticket eyebrow, the "Your room in Chats" eyebrow and the inverted "Your usual" label); criteria under 4: concept and art direction 3, composition and layout 2, typography 3, colour and tone 3, imagery 3, motion 3, craft and polish 2, distinctiveness 3.

### Round 1, 20 Dec 2026 (fresh reviewer, failed; judged from the CI screenshots and filmstrips because the cloud computer can't open paseo.li; headings demoted, words as written)

I only read files. Nothing was edited, written or installed.

#### Step 1: first impression, before reading the team's notes

**The idea in one sentence:** the product is a bakery punch card, and each hole is a Saturday that your standing order has already bought.

**Would I mistake it for a template?** The card itself, no. Everything around it, yes.
- Below the card, the regular's page is a well-set settings screen: a serif heading, a heavy rule, then label/value rows. That repeats four times (Spares this week, Your usual, Receipts, In Chats).
- The baker's band uses the "enormous number over a dark photo" move that dozens of landing pages use.
- The new-bakery screen is a stock form.

**Weakest screen: the regular's bakery page** (demo-wednesday, demo-thursday, demo-punch). It is the product's core screen and the place the idea should land, and it doesn't:
- **The holes are flat tan discs.** All eight "punched" holes paint as a flat `rgb(184 152 104)`, which is the photo's placeholder colour. No bread shows through on any screen, light or dark, or at 2000ms in the filmstrips. A "bought" week looks like a beige button, not a hole.
- **The bakery's name appears twice.** "Small Hours Bakery" is set as the h1 and then printed again on the card right under it.
- **Below the card it is a stack:** four identical heading-rule-rows sections and no photograph.
- **On desktop** (demo-wednesday-desktop-dark), the left column holds the card and status line, then roughly 900px of nothing while the right column runs on.

**What would a designer screenshot?** Nothing as it stands.
- The card with the red "skip" stamp and the dashed "Thu 8 pm" hole comes closest, and in a sketch it would be charming. Rendered as tan dots on tan paper, nobody sends it.
- The "57" over the dark crumb is the next best, but the team took it from a reference (Bread Ahead) and it is a common move.

Safe is a fail (section 2.6).

#### Step 2: does it deliver the team's intent?

**What it delivers:**
- The punch card as the brand object, in the regular's flow.
- Courier Prime for "what the contract wrote": the receipts and the card's dates are a good, subject-born detail.
- The skip stamp, taken from the Midori reference.
- The "57" baker band, taken from Bread Ahead.
- A sentence-form "When" field on new-bakery ("Pickup on Saturday from 9 am for 2 hours").

**What it does not deliver:**
- **The bold move is not on screen.** It was meant to be: "the photo is only ever seen through the holes the contract has punched". The photo never paints.
  - `loafUnder()` in `src/ui/card.ts:118-123` passes a relative `url("./photos/…")` through a CSS custom property, `--loaf-s` / `--loaf-l`, into `.punch-photo` in `src/style.css:76`.
  - Likely cause: in Chromium, a relative `url()` inside a custom property resolves against the stylesheet that uses `var()`, which after the build is under `/assets/`, so the image 404s. This needs checking in a browser.
  - Whatever the cause, every piece of evidence shows the placeholder colour.
- **"On the phone the card is the hero, edge to edge."** On the phone it is inset 8px, about 240px tall, sits off the 16px text grid, and sits under a duplicate h1 and a pickup line.
- **The angled loaf photo was meant "for the bakery page's head on desktop".** It was never built: `src/screens/bakery.ts` uses no photo. The angled loaf appears only on the broken-link page.
- **Tartine was cited for "the bread supplies all the colour".** The bread is absent from every guest screen, so what is left is cream plus red.
- **The brief's "Not this: … a framed phone".** The home baker band contains the bake screen shrunk into a rounded white frame. It is not tilted, but it is exactly the "whole phone screenshot in a frame" that section 5 calls the template look. It also repeats the "57" printed beside it.
- **Motion runs below the standard.** The slot stagger is 30ms (the standard says 40 to 80ms). "Count settle" never shows on load: the 57 is already final at 150ms in motion-demo-bake. The punch can't be judged from end-state stills.

#### Step 3: hard fails (section 6)

1. **Banned first screen, or 30+ words above the fold on a phone: yes.**
   - It is not the exact banned pattern. But the phone fold on home-phone-light has 38 words before counting the card or the nav: the headline (7), "Mira's usual buys itself every Thursday at 8 pm, inside her limit. Each hole is a Saturday it bought." (19), "Watch a week at Small Hours" (6) and "I bake: set up my bakery" (6).
2. **No photography or illustration: no.** The dark crumb photo is on home and bake, and the angled loaf is on broken-link. But the regular's whole flow shows none (see the holes).
3. **Nothing animates, or the main interaction rebuilds without a transition: no, with a caveat.**
   - The entrance plays (motion-home: the headline fades and rises, the card fades, then the slots), and the skip sheet rises.
   - Caveat: the bakery page rebuilds its whole DOM with `replace(this.main, …)` in `src/screens/bakery.ts:86`. Only the card (through `lastDrawn`) and the status `roll()` animate; spare counts, allowance and receipts jump.
4. **Value section of equal bordered cards: no.** "What changes" on desktop is three equal columns with a top hairline and a bold lead sentence. It is the unbordered cousin of the template.
5. **One accent on cream: yes.**
   - demo-wednesday, thursday, punch, skip-sheet, sam-join and new-bakery are flour-white plus oven-red, with the kraft card as the only other tone.
   - Dark mode is the same idea inverted, with the red retuned to salmon.
   - Only home and bake escape, through the crumb band.
6. **Stock that doesn't belong together, or a phone crop showing a sliver: no.** All three photos are from one photographer, and there is no sliver crop. But the angled loaf on broken-link-desktop is soft and oversaturated (orange crust, blue flour) beside the graded dark crumb. It reads as a phone snapshot, not one shoot.
7. **A screen I'd call a template: yes.**
   - new-bakery (phone and desktop): bordered inputs, a three-field grid, a pale disabled pink pill.
   - The regular's bakery page below the card, and the bake console below the band ("Menu", "Your regulars' link", the dough tables): the same heading-rule-rows kit.
8. **Stock AI habits from section 2.5: yes.**
   - Home, baker band: "For the baker, one number." This is the two-beat headline (a phrase, a comma, a punchline fragment).
   - Home, "How a week goes": small red Courier labels "Once", "Until Thursday 8 pm", "Thursday 8 pm" and "Saturday 9 to 11" set above each paragraph. These are coloured mini-labels over text, the eyebrow habit.
   - All demo states: the mono "Wednesday 23 Dec, 6 pm" / "Thursday 24 Dec, 8:01 pm" label sits above the persona tabs in the demo bar.
   - The section kit:
     - On the bakery page, "Spares this week", "Your usual", "Receipts" and "In Chats" are four sections in a row with one structure: serif heading, heavy rule, rows.
     - The bake page does the same with "To bake", "Pickup list", "Dough", "Menu" and "Your regulars' link".
   - Filler furniture: a pill badge, "Sample" (and "Viewing only"), beside the wordmark in the header of every demo screen and new-bakery.

#### Step 4: scores

| Design criterion | Score | Evidence |
|---|---|---|
| Concept and art direction | 3 | The punch card is a real idea from the subject and appears on every guest screen. But the bold move (bread through the holes) never renders, and the baker side is a different, generic idea (big number over photo). |
| Composition and layout | 2 | Home on the phone is a stack: headline, object, paragraph, button, link. On desktop, the hero CTA floats mid-right, the dark band is a rounded inset (no full-bleed moment), and the measures change section to section. The bakery page desktop has about 900px of empty left column. The bake phone overflows by 2px: the screenshot is 392 wide and the dough table's "Salt" column is cut at the edge. |
| Typography | 3 | Young Serif display at a good scale (about 3x body on the phone), and the Courier receipts are a smart detail. Below the fold the hierarchy flattens into identical h2-plus-rule blocks, and Courier Prime at 13px on the card reads like a fallback monospace. |
| Colour and tone | 2 | Cream plus oven-red, with the kraft card as the only other tone on guest screens. Dark mode is an inversion: the card is the same kraft, the accent becomes salmon. The focus ring is an off-palette blue, `--focus: oklch(0.5 0.16 250)`. |
| Imagery | 2 | No photograph on the regular's whole flow. The hero photo under the card never paints. The angled loaf is wasted on the error page and looks soft. The home band frames a screenshot of a photo inside the photo. |
| Motion | 3 | A tidy load entrance (headline rise, card, slot fade at a 30ms stagger) and a sheet that rises. Nothing memorable shows in the filmstrips: the 57 doesn't count, and the bakery page rebuilds its DOM so the rows jump. The signature punch is unverified and never seen on first load. |
| Craft and polish | 3 | Clean rows and consistent spacing. Defects: the duplicate bakery name on the card page, 2px horizontal overflow and a clipped table on bake, an empty left gutter in the pickup list before any tick, off-palette blue focus, a washed-out disabled primary on new-bakery, and the placeholder colour showing where a photo should be. |
| Distinctiveness | 2 | Without the bread in the holes, the card is a tan rectangle with tan dots. Everything else could swap logos with any recent daily site. |

#### Step 5: the five changes that would most improve it, in order

1. **Make the bold move render, then make the holes look like holes.**
   - Fix `loafUnder()`: set `background-image` directly on the element with an absolute or `import.meta.url`-resolved path, or use a real `<picture>` under an SVG mask, so the loaf paints.
   - Draw a bought hole as a true die-cut: crust visible, a 1px inner shadow, and a slightly ragged paper-fibre edge.
   - Draw an unbought week as a printed ring on solid kraft, so that by the eighth Saturday the whole loaf is visible.
   - On the phone, make the card truly full-bleed: 390px wide, about 300px tall.
   - Delete the h1 "Small Hours Bakery" above it on the bakery page. The card already prints the name, and the pickup line can move under it.
2. **Recompose the regular's bakery page instead of the heading-rule-rows kit.**
   - The week's status ("On for Saturday" / "Bought for Saturday", with Skip) becomes a receipt strip that prints out of the card's bottom edge: Courier, a perforated top, the skip action on the strip.
   - Spares becomes a horizontal shelf of loaf thumbnails from the same shoot, each with "2 left · $12" and an Add control.
   - "Your usual" collapses into one sentence on the card's reverse, reached by a flip, not a table.
   - Receipts stays as a tear-off roll.
   - On desktop, make the card sticky and large (about 560px) in the left column, so the column isn't dead.
3. **Give the guest flow tone and time of day, and retire cream-plus-red.**
   - Wednesday is flour-white.
   - At the Thursday 8 pm cutoff, the page head turns char with the crumb photo graded dark, the same night world as the baker's band.
   - Saturday morning returns to light with the angled loaf as the page head (the use photos.json promised).
   - Use the honey and leaf ramps already in tokens.css for states, keep red for the primary action only, and redraw the focus ring in kraft-5 or oven-3.
   - Light the dark mode: raise the card's lightness against the char, and keep the photo's grade.
4. **Cut and refocus the home page.**
   - Get above-the-fold copy to 30 words or fewer: keep the headline and replace the 19-word paragraph with "Each hole is a Saturday it bought."
   - Make the card the dominant element, full-bleed on the phone.
   - Replace "How a week goes" (four columns under red mono labels) with the card itself stepping through Wednesday, Thursday and Saturday as you scroll: the hole punches, the strip prints.
   - Make the baker band edge-to-edge on desktop.
   - Delete the framed screenshot that repeats "57", and use that space to show the Saturday pickup list as a real paper ticket.
   - Rewrite "For the baker, one number." plainly, e.g. "Ines bakes 57 this Saturday."
5. **Motion and craft finish.**
   - On a first visit, play the punch once on load: the last hole drops its disc at about 800ms, so the signature moment is seen without the demo.
   - Count the 57 up from the previous week's figure on bake and in the band.
   - Swap `replace(this.main, …)` on the bakery page for keyed in-place updates, so spare counts roll and new receipt lines print instead of jumping.
   - Fix the bake page's 2px overflow: stack the dough tables, or let them scroll inside their own box.
   - Restyle new-bakery as a blank kraft price card the baker types into (Courier lines, the sentence-form "When" fields), not bordered inputs. Its disabled "Open my bakery" should read as a dimmed button, not a pink smear.

Verdict: fail: hard fails 1 (38 words above the fold on phone home), 5 (one accent on cream across the guest flow), 7 (new-bakery and the bakery page below the card read as templates) and 8 ("For the baker, one number.", mini red labels in "How a week goes", the repeated section kit, the "Sample" pill); criteria under 4: concept and art direction 3, composition and layout 2, typography 3, colour and tone 2, imagery 2, motion 3, craft and polish 3, distinctiveness 2.

## In-app proof

Not yet proven. A builder on the cloud computer can't open the Polkadot app, so gate 5 is reported as failing until the owner opens the site in the app, goes to its rooms in Chats and sends a screenshot or recording (`proof/app-chat.*`). On a nightly build the worker can be added under Settings → Debug menu → Product bots → Add product, with `https://worker.the-usual-dec20.paseo/worker.js`.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (Ines, a home microbakery in Somerville with a Saturday bread club on a standing list, a form and monthly Venmo; her regulars Mira, Theo, June and Leo; 30 dated, sourced complaints in `docs/research/the-usual.md`).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (the standing list with monthly Venmo, Google Forms, Hotplate, Local Line, Harvie, Bakesy).
3. Original: `site.json` `originality` (shape `agent`, the first site of that shape; nearest `reserved-dec18`, `sign-off-dec16`, `habit-pact-dec09`), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (Too Good To Go, Misfits Market, Starbucks), the hero shots in `public/hero/`, and the 390px screenshots in the Quality checks run.
5. Chat in the Polkadot app: not yet proven (see "In-app proof").
6. README and hero screenshots: `README.md`, `public/hero/`, the home page's bake list screenshot, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (round 3: Verdict: build) and "Independent review" above.
8. Designed like a studio made it: `DESIGN.md` from "Design brief" to "Imagery", and "Design review" above.

## Minimums

- **Useful:** the pitch and scenario in `PRODUCT.md` (Small Hours Bakery, the week of Saturday 26 December: Mira's usual, Theo's spare olive loaf, June away for Christmas, Sam's two spare loaves, Leo's allowance run out, Kofi who never came). The sample (`src/demo.ts`) plays that week with the same names and amounts from a fixed script, so the run always ends at 57 items and $736.
- **Deep:** `agent` (a usual is a mandate with limits: the loaves, a weekly cap and an allowance; the contract acts for the regular each week inside them and stores a result per week, the receipt), `multiparty` (skip and spares until the cutoff, the run, baked, handed over, collect or refund, with deadlines both ways), `algorithm` (the dough plan: baker's percentages scaled to the list with loss, the fewest mixes under the mixer's capacity, balanced, and the oven loads; property-tested in `src/domain/dough.test.ts`), `realtime` ("I'm at the door" over the statement store, with polling as the fallback).
- **Stack-deep:** `contracts`, `assets`, `statements`, `app`; see "Stack depth".
- **Technical:** domain, chain-mirror and worker tests with fast-check properties (`npm test` in Quality checks); 44 Foundry tests including `testFuzz_neverAboveCap` (`contracts/test/TheUsual.t.sol`); adapters with timeouts and an in-memory mirror of the contract in `src/chain/fake.ts`; a smoke week on Paseo in the "Deploy contract to Paseo" run.
- **Native:** the product chat (`src/worker/`): a status room, a room per bakery for each regular (this week, skip by number or word, spares in words like "spare 1 rye", the receipt, not bought and why, out of the oven, "I'm at the door", money back) and a bake list room for each baker (orders closed with the count, reply 1 to buy every usual, the final list with the dough, out of the oven, collect, who's at the door). Plus notifications for receipts and the cutoff, the username, host storage, the app's theme and links that open the page inside the app.
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "My loaf is bought every Thursday at 8 unless I skip it, and never for more than $12."
- The flow: `join` records the usual and its weekly cap; `skip` works until the cutoff; `buyUsuals` (anyone may run it, after the cutoff) charges each due usual inside its cap and stores `Bought`, `OverCap` or `CouldNotPay` per week; `buySpares`, `markBaked`, `handOver`, `collect` and `refund` finish the week. The page and the chat read `weekLines`, `spareLines`, `getWeek` and `results` back.
- The removal test: with a spreadsheet in its place, the baker is back to charging cards or chasing Venmo, and the regular has only the baker's word for what was bought.

**Assets (CASH)**
- The person's words: "I allowed $96 once, and it pays $12 a week until it runs out or I stop it."
- The flow: starting a usual sends `Assets.approve_transfer` for the allowance in the same signature as `join` (`Utility.batch_all`); each run pulls one week through the asset's ERC20 address; the page reads `Assets.Approvals` and `Assets.Account` for what's left. Money waits in the contract until a baked pickup is over.
- The removal test: without it, someone holds a card on file and can charge it whenever they like.

**Statements (the statement store)**
- The person's words: "I tap I'm at the door and Ines sees my name at the top of her list."
- The flow: the regular's page and room publish `here` on `the-usual/v1/porch/<bakery>/<week>`; the baker's page and room subscribe and lift that name to the top of the pickup list.
- The removal test: without it, the regular texts or knocks, and the list doesn't move.

**App (the Polkadot app as host)**
- The person's words: "The receipt comes to my bakery's room in Chats on Thursday night, and I skip a week by replying 1."
- The flow: the worker in each person's own app reads their usuals and bakeries, posts each change once with numbered options, asks for the approval in the app before a skip, a spare, the run or a collect, and opens the page inside the app when it can't.
- The removal test: without it, the week goes back to a group chat and a form.

## Invariants

| Promise | Test |
|---|---|
| A usual is never charged above its weekly cap | Foundry `testFuzz_neverAboveCap`, `test_largestOrder`; `src/chain/fake.test.ts` "a usual over its cap, or past its allowance, isn't charged" |
| A week is charged at most once per usual | Foundry tests of a second run; `src/chain/fake.test.ts` "a usual buys once at the cutoff"; the smoke week on Paseo |
| Nothing is bought before the cutoff, and a skip can't change after it | Foundry; `src/chain/fake.test.ts` "a skip holds until the cutoff and only for a week the usual is due" |
| Money is never made or lost: what left the regulars is held, paid out or refunded | `src/chain/fake.test.ts` (fast-check) "money is never made or lost"; Foundry scenario test |
| The baker collects only after a baked pickup; an unbaked or cancelled week goes back | Foundry; `src/chain/fake.test.ts` "the baker collects only after a baked pickup" |
| The dough plan never overfills the mixer and always makes enough | `src/domain/dough.test.ts` (fast-check) |
| Each chat line goes out once, and a number means what the room last showed | `src/worker/logic.test.ts`, `src/worker/bot.test.ts` |

## Musts

- Architecture: `src/domain` pure, `src/chain` one adapter per capability with timeouts plus an in-memory mirror, `src/ui`, `src/screens`, `src/worker` sharing `src/domain`; TypeScript strict; the chain client loads after first paint and nothing signs on the home page.
- Money in `bigint` with CASH's 6 decimals, shown in dollars, with the exact CASH figure on the review sheet.
- Demo mode on the mirror with the scenario's names and amounts, four moments and three points of view reachable by links.
- Contract: no owner or admin, custom errors mapped to words, events for every change, bounded loops (60 usuals a run), views for other sites listed in `ECOSYSTEM.md`.
- Never Unbounded: Young Serif, Instrument Sans and Courier Prime.

## Polish

To be written after the live review.

## Adversarial

- **A baker raising prices to drain allowances:** a usual is never charged above its weekly cap; over it, the week isn't bought and the regular is told.
- **Running the week twice:** a second run charges nothing (results are stored per usual and week).
- **Running it early:** refused before the cutoff (`TooEarly`).
- **A baker who never bakes:** if the week isn't marked baked by the end of pickup, every regular takes their money back; the baker can't collect.
- **A regular with no money left:** the week isn't bought, they're told, and they come off the list.
- **Overselling spares:** refused above the week's spares (`SoldOut`).

## Untested

Not yet run in the Polkadot app: the rooms in Chats, the approval prompts, notifications, the statement store between two phones, and a usual's allowance approved from a real account. The contract itself is tested on Paseo Asset Hub by the smoke week.

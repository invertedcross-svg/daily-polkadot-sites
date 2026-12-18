# Open Books: review

The builder's evidence for each bar, then the independent reviewer's verdicts. The builder does not score the site; the scores are the reviewer's.

## Independent review

### Round 3, Thu 17 Dec 2026 (fresh reviewer, the last round allowed, on the live build from 1aed37e with the source at e7aaf2f; headings demoted to fit this file, words as written)

#### Open Books: final review (17 Dec 2026, round 3)

What I looked at: the six screenshots in `/mnt/project-files/open-books-review/` (phone at 500×900 inside dot.li, light scheme only; desktop at 1280×900), the README with its three hero images, then PRODUCT.md, REVIEW.md, DESIGN.md, `docs/review-prompt.md` and RECIPE.md's toy tests. I checked some claims against `src/` and `contracts/`.

What I could not check:
- **The live site.** It is blocked from my network, so the screenshots are my only view of it.
- **Dark mode.** I saw no dark screenshots, so nothing below covers it.
- **The in-app proof.** `proof/` is an empty folder.
- **The newest build.** The screenshots seem to be of build 1.0.4. The source is 1.0.5, which adds the sentence "Curators also get it in the fund's room in Chats" to each waiting request. That sentence appears in no screenshot.

##### Step 1: first impression (before reading the builder's notes)

**What it's for:** a public ledger for a program that Polkadot OpenGov paid for. The budget lines are fixed before the vote. Someone who did the work asks for money from one line, two of three curators sign, and anyone can watch the lines go down.

**Who would use it:**
- the curators of a small OpenGov-funded program;
- the people those curators pay;
- the voters who want to check on them.

**Would I use it?** As a curator, yes: it replaces a multisig tool, a Telegram thread of "can you sign?" and a spreadsheet. As a voter I'd open it before a renewal vote. Anyone outside Polkadot governance will never meet it, which is fine because it isn't for them.

**The first thing that looks worse than the reference apps** is the **"Ask to be paid" sheet** (`ask-sheet-phone.png`):
- **The line picker is a column of five bordered boxes,** each about 57px tall, each with its own full-width progress bar. That is five cards inside a sheet.
- **"What it's for" is a required field, and it is below the fold.** Its text box is cut in half behind the pinned Ask bar, so the field you still have to fill is the one you can't see.
- **The "held" preview looks broken.** On the selected Workshops row, the amount being asked shows as a dashed rectangle drawn over the bar. On the fund screen the same idea is an amber hatch.
- **The comparison:** Monzo's "Pay" and YNAB's "Assign" each put one amount, one compact picker and one field on a single screen. This sheet reads as a long web form.

Other things that look wrong straight away:
- **Sample fund on a phone (`sample-fund-phone.png`): two primary "Sign" buttons are on screen at once.** The request card has a filled green "Sign" and a "Say no", and the sticky bar has a filled green "Sign Kemi's $400" and "Ask to be paid". That is four actions and two identical primaries in one view.
- **The request card repeats itself:**
  - "0 of 2 signed, 2 more to pay" says one fact twice.
  - "2 of 3 curators sign" repeats the rule printed three lines above it.
  - The link text is literally "What it's for (link)".
- **The header still says "Open the fund" on the sample fund page,** and on desktop too. You are already looking at a fund, and the button really goes to a different one, the Paseo fund. `src/app.ts` hides it on `#fund` routes but not on `#demo`.
- **Home (`home-phone.png`):**
  - It has three calls to action for two places: "Open the fund" in the header, "Open the Paseo fund" and "See a sample fund".
  - The hero is a screenshot of the phone inside the phone. Its text is about 10px, it repeats the header with its own "Open the fund" pill, and the fold cuts it off mid-card.
  - The main button sits at about y=510 of 900, mid-screen, with no sticky bar.
- **The real Paseo fund (`paseo-fund-phone.png`):**
  - The first screen is mostly disclaimers: three "(test account)" chips taking two rows, a four-line paragraph that ends "signing doesn't require a verified person", and an amber box saying the fund holds $0.50.
  - Nothing is waiting, and nothing on screen shows a payout happening.
  - It reads as a test harness, not a fund.
- **Desktop sample (`sample-fund-desktop.png`):** the request card's "Sign" button is half hidden under the sticky bottom bar. Faint budget-sheet content also shows through the bar. To the right of the fund's title and rule, about 500px is empty.

##### Step 3: gates, the owner's points and the toy tests

**Gate 4, phone first: fail.** It is clearly better than round 2, but it still doesn't sit comfortably next to YNAB, Monzo or Splitwise.

What is better:
- On Ana's fund screen, the waiting request now comes before the budget.
- The sample bar is no longer pinned.
- The sticky action bar is in thumb reach.

What still fails:
- **Two primary actions on one screen:** the card's "Sign" and the bar's "Sign Kemi's $400" (see Step 1).
- **The ask sheet is still a column of bordered cards in a sheet,** and its required field is off screen.
- **Budget lines are still heavy blocks:** about 80px each (name, figure, bar, then a row of figures under it), all inside one big rounded card. YNAB's category rows are about half that height.
- **The home hero is decoration that is too small to read.**
- **On the real fund, the first screen is disclaimers rather than the product.**
- **The `.tag` "curator pay" label is 0.72rem (about 11.5px).** That is under the 14px floor the builder says was applied.

**Gate 5, chat in the app: fail.**
- No capture exists; `proof/` is empty, and the README says "A capture from inside the Polkadot app is still to come."
- REVIEW.md's "Untested" section lists the worker, room registration, signing from the room and the app's approval prompt as never run in the app.
- `src/worker/main.ts` tries several "shapes" of `registerRoom`, which suggests the builder is guessing at the host API.
- Even in code, the room covers only half the core flow. Curators can sign or say no there, but the person asking (Kemi) cannot ask from the chat; asking needs the page.
- On the page, the chat is a sentence ("Curators also get it in the fund's room in Chats"), not a way to get there.

**Gate 6, explained: pass, narrowly.**
- The home screen's "For programs paid by Polkadot OpenGov / Public money, on an open budget sheet" and its three bullets tell a Polkadot person what this is in ten seconds.
- The README's "Why it's useful" is concrete and sourced.
- The heroes are real captures of the live sample.

Weaknesses:
- The main phone hero (`public/hero/fund-phone.png`) is a mid-scroll crop. Its first line is "2 of 3 curators sign each payout…", there is no fund name or title, and the header shows the confusing "Open the fund".
- No hero shows the chat. Yet the README's headline line says "two different real people sign every payout from the Polkadot app's Chats".
- "Curators", "CASH" and "Paseo" go unexplained for a stranger.

**The owner's points on Fair Shake:**

| Her point | Fixed? | Why |
|---|---|---|
| UI on mobile | Not yet | It is no longer a squeezed desktop layout, but it has duplicate primaries, a ask sheet built like a long form, heavy line blocks and a home hero that is a phone in a phone. |
| Real purpose | Fixed | Curators paying themselves, reports months late and nobody able to check spending against the budget. The forum quotes are dated and specific, and the contract enforces the rules rather than describing them. |
| Chat integration | Not fixed | Nothing shows the room. The page can't take anyone there, and payees can't use it at all. |
| Hero screenshots | Partly | They are real, but none shows the chat or a real payout, and the lead phone image has no title on screen. |
| Why it's useful | Fixed | The README and the home bullets make the case plainly. |
| Creativity | Mostly fixed | It is a new shape (civic). The budget sheet with a held slice, and personhood used to stop someone signing their own pay from a second account, are real ideas. The interface itself is still a conventional list-and-form web page. |

**Toy tests that fail:**
- **4, the demo is the product: fail.** On the real Paseo fund:
  - the curators are Alice, Bob and Charlie, dev accounts that no visitor holds, so a stranger can ask but nobody real can sign;
  - personhood is off for the fund;
  - no referendum names the fund;
  - it holds $0.50;
  - its two settled payouts came from the deploy's smoke script;
  - signing through the Polkadot app has never been tried.

  The only place to see "two people sign and the line goes down" is `#demo`.
- **8, it ignores the app: fail on evidence.** The room, reminders, host storage and `navigateTo` are written, but nothing shows any of them working inside the app. From the screenshots, the browser tab and the app can't be told apart.
- **3, the Polkadot part is a token: passes in code, but is at risk on the live site.**
  - In code it is real: the contract calls the personhood precompile on `ask` and `sign`, with `SelfSign`, `SameHuman` and `NotAPerson`; `governance.ts` decodes referenda, preimages and treasury spends.
  - Live, personhood is switched off, and the governance read finds nothing ("No referendum names this fund yet"). A visitor sees both only as text.

**Toy tests that pass:**
- 1: the contract holds CASH and enforces line limits, holds, expiry and self-payment.
- 2: the core moment needs a payee and two curators.
- 5: there is a fuzz test and fast-check properties that no line is ever overspent.
- 6: requests arrive weekly, with a reminder three days before one expires.
- 7: it has its own type and palette, and desktop is a real two-column layout.

##### Step 4: scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 3 | The home headline and README are clear. But the sample fund's header says "Open the fund" while you're in one, the lead hero has no title on screen, and the real fund's first screen is mostly "(test account)" chips and disclaimers. |
| Visual craft | 3 | The look is distinct and calm: Newsreader with Plex, bottle green, an amber hatch. But it uses two different visuals for held money (a hatch on the fund screen, a dashed box in the sheet), heavy 80px line blocks inside a big card, five boxed rows in the ask sheet, and a phone-in-a-phone hero cut off by the fold. |
| Interaction quality | 3 | The sticky bar's primary is role-aware, and sheets name the outcome. But two "Sign" primaries show at once, the ask sheet's required field is hidden behind its pinned button, and there is no path from the page into the chat where the README says signing happens. |
| Accessibility | 3 | It uses `<dialog>` sheets, tabs that work with arrow keys, labelled bars and a 14px text floor. But the `.tag` is about 11.5px, I couldn't see dark mode, and the axe pass is claimed in CI but not shown to me. |
| Performance | 3 | There is no framework and the chain client loads after first paint, but nothing was measured. Two web fonts load on first view. |
| Robustness | 3 | It keeps stale figures with the time they were read, has a broken-link page, and chat options can't act on a stale request. It has 20 Foundry tests and a smoke round on Paseo. But every path through the real app (signer, room, notifications, a real verified person) is untested, and the worker guesses at the host API's shape. |
| Depth of Polkadot use | 3 | The code is deep: a contract holding CASH, personhood deciding who may sign, and referenda and treasury spends read and matched to the fund. Live, personhood is off, no referendum exists and $0.50 is held, so none of it can be seen working. |
| App integration | 2 | A room per fund, numbered options, reminders and host storage are written, but none has been seen in the app. Payees can't use the room, and the page only mentions Chats in a sentence. |

##### Step 5: the three changes that would help most, in order

1. **Prove the room and make it the main path.**
   - Open the test fund's room in the Polkadot app. Show a request arriving with what's left on its line, two people replying 1, and the app's approval prompt. Save it as `proof/app-chat.*`.
   - Lead the README and the home screen with that capture, instead of the phone-in-a-phone.
   - Let a payee ask from the room as well, for example "ask 400 workshops Lagos workshop".
   - If `navigateTo` can't open a room, say in the toast exactly where the room is in Chats.

   Until this exists, gate 5, toy test 8 and app integration cannot pass.

2. **Make the Paseo fund a real fund.**
   - Use curators who are real people verified in the app, with personhood switched on.
   - Put enough CASH in it to pay a realistic request.
   - With the owner's yes, submit a Paseo referendum whose treasury spend names the fund, so the governance panel reads something real.
   - Run one real request through to "paid", signed in the app.

   Then the real fund, not `#demo`, can show the core moment, which clears toy test 4 and lifts depth and robustness.

3. **Finish the phone screens to reference-app standard.**
   - **Fund screen:** keep one primary per screen. When the sticky bar carries "Sign Kemi's $400", make the card's Sign and Say no quiet, or drop them. Cut the repeated rule line and "(link)". Turn budget lines into YNAB-density rows of about 48px: name, bold figure left, thin bar, with paid and approved shown on tap.
   - **Ask sheet:** make the line picker a plain radio list with no bars, except on the chosen line. Move "What it's for" above it, or collapse the list after a pick, so the required field is visible.
   - **Held money:** use one visual for it everywhere.
   - **Home:** keep one call to action. Replace the nested-phone hero with a legible crop of a request and its line.
   - **Header:** remove "Open the fund" from the sample, or rename it to "Open the real fund".
   - **Desktop:** pad above the sticky bar so it never covers a card's buttons.

Verdict: not yet: gate 4 (phone first) and gate 5 (no in-app chat proof) fail; toy tests 4 (the demo is the product) and 8 (ignores the app, unproven) fail; every score is under 4 (product clarity 3, visual craft 3, interaction quality 3, accessibility 3, performance 3, robustness 3, depth of Polkadot use 3, app integration 2).

After round 3, the last round allowed, the builder changed: when the sticky bar carries a curator's "Sign Kemi's $400", the same request's Sign button on the card is quiet, so there is one primary on screen; the card's link reads "Read what it's for"; "Open the fund" is gone from the header on the sample too; the "curator pay" tag is 14px; in the ask sheet "What it's for" now comes before the line picker, so the required field is on the first screen. Not changed, because each needs the owner: the in-app capture of the room; real verified curators, more CASH and a Paseo referendum for the test fund. Not attempted today: asking from the room, denser budget rows and a new home hero. After the review, with the owner's yes, referendum #3 on Paseo proposes a Treasury spend of 2,000 test CASH to the test fund and is noted on it, so the governance panel reads a real referendum; and because Referenda on Asset Hub counts relay chain blocks, the page now compares a referendum with the fund by time, not by block number.

### Round 2, Thu 17 Dec 2026 (fresh reviewer, on the live build from 3f385ce; headings demoted to fit this file, words as written)

#### Open Books: final review (17 Dec 2026)

Reviewed from the phone screenshots taken today (500px, light, inside the dot.li frame), the two desktop screenshots, the app README and its three hero images, then PRODUCT.md, the builder's sections of REVIEW.md, the owner's words in docs/review-prompt.md and RECIPE.md's toy tests. I checked several claims against `src/` and `contracts/`. Dark-theme screenshots exist only in the CI run and I could not see them, so nothing below covers dark mode. `proof/` is empty.

##### Step 1: first impression (before reading the builder's notes)

**What it's for:** a public spending ledger for a program that Polkadot OpenGov paid for. Someone who did the work asks for money from one budget line. Two of three curators sign, and anyone can watch each line go down. **Who would use it:** the curators of an OpenGov-funded program (a few dozen groups), the people they pay, and the voters who want to check on them. **Would I use it?** As a curator, yes. It replaces a multisig tool, a Telegram nag thread and a spreadsheet. As a voter I'd open it once a month. As someone outside Polkadot I'd never meet it, which is fine because that's not who it's for.

**The first thing that looks worse than the reference apps** is the top of the sample fund on a phone (`sample-fund-phone.png`). About 220px at the top stays pinned to the screen: the header with "Open the fund", then an amber "Sample fund" panel with a native `<select>` ("Viewing as Ana (curator)") and four unlabelled numbered circles. The curator chips are cut off under it (the "You" chip has lost its top edge), and the fund's name is not on screen at all. Add the sticky action bar and the host's bar, and about 40% of the phone is chrome. Ana has a request to sign, but what Kemi asked for is nowhere on this screen. The button says "Sign Kemi's $400" with nothing nearby saying what the $400 is for. Monzo or YNAB would put "1 payout waiting for you" as the first row.

Smaller things I saw straight away:
- **Home (`home-phone.png`):** there are three calls to action for two places: "Open the fund" in the header, then "Open the Paseo fund" and "See a sample fund". The hero image is a phone inside the phone. Its top third is the amber demo panel again, it shows a browser scrollbar inside the picture, and the picture is cut off by the fold.
- **Ask sheet (`ask-sheet-phone.png`):** the line picker is a column of five bordered cards, each repeating the full bar, inside a sheet. "What it's for" and the Ask button are below all five cards. The sheet's main button is off screen and not sticky (`.sheet-actions` in `src/style.css` scrolls with the content).
- **Real fund on Paseo (`paseo-fund-phone.png`):**
  - The big serif headline says "$1,998.50 left of $2,000". The amber note under it says the fund holds $0.50. The number a stranger reads first is not the money that exists.
  - The curators are "Alice (test account)", "Bob (test account)" and "Charlie (test account)". That reads as a test harness, not a fund.
  - "Open the fund" still sits in the header even though you are already in a fund.

##### Step 3: gates, the owner's points and the toy tests

**Gate 4, phone first: fail.**
- The main action is in thumb reach, which is good: a sticky bar with "Sign Kemi's $400" or "Ask to be paid", and bottom sheets for each step.
- The phone screens still don't look at home next to YNAB, Monzo or Splitwise:
  - **The pinned demo panel** takes a fifth of the screen, and its numbered circles 1–4 mean nothing to a stranger.
  - **The waiting request sits below the whole budget sheet.** Each budget line is a block about 95px tall, so on a phone the request is far down the page.
  - **The ask sheet** is a column of heavy line cards inside a sheet, with its submit button out of view.
  - **The home hero** is a picture of the demo controls.
  - **Small text:** key facts ("$0 paid of $18,000", the legend, each curator's mark, "2 of 3 curators sign") are set at `--t-xs`, about 12.5–13.4px.
  - **Small targets:** the moment circles and the viewer select are 40px, under 44px.

**Gate 5, chat in the app: fail.**
- There is no capture from inside the Polkadot app.
- The room exists only as code (`src/worker/bot.ts`, `logic.ts`). REVIEW.md's "Untested" section says the worker, signing from the page or the room, and the app's approval prompt have never run in the app.
- On the page itself, Chats is mentioned in the copy but never reached: there's no "Continue in Chats" at the moment someone asks or signs.

**Gate 6, explained: pass, narrowly.**
- The home screen says what it is in one line ("Public money, on an open budget sheet"). It gives three reasons a person would feel and two clear actions. A stranger who knows Polkadot gets it in ten seconds.
- The README follows the order RECIPE.md asks for, and its hero images are real screenshots of the live sample.
- Weaknesses: all three heroes show the sample with its demo panel, and none shows the chat, which the README calls the place where curators sign. Jargon ("curators", "OpenGov", "CASH", "Paseo") slows anyone from outside Polkadot.

**The owner's points on Fair Shake:**
- **UI on mobile: not fixed.** It's no longer a squeezed desktop layout, and it has a sticky action bar and bottom sheets. But the chrome, the stacked blocks and the buried request still put it clearly below the reference apps.
- **Real purpose: fixed.** The problem is real and sourced: curators paying themselves just before a bounty closes, and reports months late, with dated forum quotes. The guarantee is enforced by the contract, not just described.
- **Chat integration: not fixed.** Nothing shows the chat, and the page doesn't send people to it.
- **Hero screenshots: fixed.** There are three real ones in the README and one on the home screen. None shows the chat or the real fund.
- **Why it's useful: fixed.** The README's "Why it's useful" and the home page's three bullets are plain and convincing.
- **Creativity: mostly fixed.** This is a new shape (civic), and the budget sheet with a hatched "held" slice is a good signature interaction. Using personhood to stop someone signing their own pay from a second account is a real idea. The rest is a well-made multisig with a budget, not a new kind of experience.

**Toy tests that fail:**
- **4, the demo is the product: fail.** On the live Paseo fund:
  - the curators are dev accounts no visitor holds;
  - personhood is switched off ("signing doesn't require a verified person");
  - no referendum names the fund;
  - it holds $0.50;
  - signing through the Polkadot app has never been tried.

  The two settled payouts were made by the deploy's smoke script. Today the only place a stranger can see "two real people sign, the line drains" is the sample.
- **8, it ignores the app: fail on evidence.** The code has a room, reminders, host storage and `navigateTo`, but nothing shows any of it working inside the app. Until a capture exists, a visitor can't tell the browser tab and the app apart.
- **3, the Polkadot part is a token: passes in code, but close to failing live.** The contract really does call the personhood precompile on `ask` and `sign` (`contracts/OpenBooks.sol`), and `src/chain/governance.ts` really decodes referenda and treasury spends. On the live fund, though, personhood is off and governance shows only "No referendum names this fund yet", so today the person sees both as text.
- **Tests 1, 2, 5, 6 and 7 pass.**
  - 1: the contract holds the money and enforces line limits, holds, expiry and self-payment rules.
  - 2: it needs a payee and two curators.
  - 5: a fuzz test plus fast-check properties check that no line is overspent.
  - 6: requests come weekly, with a 3-day reminder.
  - 7: it has its own type and palette, and desktop is a real two-column layout, not the phone stretched.

##### Step 4: scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 3 | The home screen and README say plainly what it is and why. But the real fund's headline "$1,998.50 left" sits beside "holds $0.50", the sample's circles 1–4 are unexplained, and "Open the fund" sits in the header while you're already in one. |
| Visual craft | 3 | It has a distinct editorial look (Newsreader with Plex, a hatched held slice, a calm palette). But on a phone about 40% is pinned chrome, the curator chips are clipped under the demo panel, the hero image has a scrollbar inside it, and line rows are heavy blocks rather than rows. |
| Interaction quality | 3 | The sign sheet names the outcome ("this pays it"), and the dashed slice in the ask sheet previews what's left. But the ask sheet's button is below five line cards, the request to sign isn't on Ana's first screen, and the sample is driven by a native select and unlabelled circles. |
| Accessibility | 3 | It uses `<dialog>` sheets, tabs that work with arrow keys, labelled controls and a text label on each bar. But a lot of key text is around 13px, the moment links and viewer select are 40px, and dark mode is unseen by me. CI's axe pass is claimed, and I didn't see it. |
| Performance | 3 | No framework, and the chain client loads after first paint. Nothing was measured that I could see, and two web fonts load on first view. |
| Robustness | 3 | It keeps stale figures with a "these figures are from HH:MM" note, has a broken-link page, and chat options can't act on a stale request. The contract has 20 Foundry tests and a smoke round on Paseo. But every path through the real app (signer, room, notifications, personhood with a real verified person) is untested. |
| Depth of Polkadot use | 3 | In code it's deep: a contract holding CASH, the personhood precompile deciding who may sign, and OpenGov and treasury spends read and matched to the fund. On the live fund personhood is off, no referendum exists, and $0.50 is held, so none of it can be seen working. |
| App integration | 2 | A worker with a room per fund, reminders and host storage are written. None of it has been seen inside the Polkadot app, and the page never sends anyone to Chats. |

##### Step 5: the three changes that would help most, in order

1. **Prove the chat, and make it the main path.**
   - Open the test fund's room in the Polkadot app, ask for money as one person, and sign from the room as two others, through the app's approval prompt.
   - Capture it as `proof/app-chat.*` and make it the first hero image in the README and on the home screen.
   - On the page, after "Ask" and on every waiting request, add a "Continue in Chats" step that opens the room.
   - Until this exists, gate 5, toy test 8 and app integration can't pass.
2. **Rebuild the phone fund screen around the next move.**
   - Shrink the sample panel to a one-line pill ("Sample · viewing as Ana ▾") that opens a sheet with the role switcher and the four moments, named, not numbered. Don't pin it to the screen.
   - Put a "Waiting for you" row at the top: Kemi, $400, Workshops, what it's for, 0 of 2 signed. Put the budget under it.
   - Make budget lines dense rows: name, what's left, a thin bar, and "paid of approved" at 14px or more.
   - In the ask sheet, make the line picker compact radio rows and pin the Ask button to the bottom of the sheet.
   - Drop "Open the fund" from the header on fund pages, and replace the home hero with a clean crop of the product: no demo panel, no scrollbar.
3. **Make the Paseo fund real enough to show the product without the sample.**
   - Use curators who are real people verified in the app, not Alice, Bob and Charlie, with personhood switched on.
   - Fund it with enough CASH to pay a realistic request, and, with the owner's yes, have a Paseo referendum name it so the governance panel shows something.
   - Make the headline figure what the fund can actually pay, not "left of approved", whenever the two differ.

Verdict: not yet: gate 4 (phone first) and gate 5 (no in-app proof) fail; toy tests 4 and 8 fail; every score is under 4 (product clarity 3, visual craft 3, interaction quality 3, accessibility 3, performance 3, robustness 3, depth of Polkadot use 3, app integration 2).

After round 2 the builder changed: on a phone, a curator with a request waiting now sees it right under the fund's name, above the budget sheet; the sample bar is no longer pinned and its four moments are named pills ("Kemi asks", "Ana signs", "Tomasz signs and pays", "What voters see") that scroll sideways, with a 44px role picker; budget lines are denser, with 12px bars; small text is 14px or more; in the ask sheet the line picker is compact rows and the Ask button stays pinned at the bottom of the sheet; "Open the fund" is gone from the header on fund pages; when the fund holds less than its lines have left, the headline is what it can pay now ("$0.50 can be paid now", with "$1,998.50 of $2,000 not yet spent" under it); a waiting request and the toast after asking say the curators also get it in the fund's room in Chats; the home hero and the README heroes are new crops of the live site with no sample panel and no scrollbar. Not changed: there is no button that opens the room, because the app's host API offers no link to a room that the builder could find; the Paseo fund still has test-account curators, $0.50 in it and no referendum, because funding it more and submitting a referendum wait for the owner's yes; the in-app capture is still to come.

### Round 1, Thu 17 Dec 2026 (fresh reviewer, on the live build from 0f34777; headings demoted to fit this file, words as written)

#### Open Books: final review (17 Dec 2026)

I opened the live site in the 500px dot.li phone frame. I used the sample fund through moments 1 and 2 as Kemi and as Ana. I opened the ask sheet and the sign sheet, typed an amount over the line's limit and sent the form empty. I also opened the real Paseo fund and pressed Ask while signed out. Everything I did on the live site was in the sample, or ended at the sign-in prompt. I edited no files.

##### Step 1: first impression (before reading the builder's notes)

**What it's for and who would use it.** It is a ledger for a pot of money that Polkadot OpenGov voted for. Voters fixed the budget lines before the vote. Someone who did the work asks for money from one line, and two of three curators sign before it pays. Anyone can see each line go down as money is paid. The users are curators of small OpenGov-funded programs, the people they pay, and voters checking up on them. The home headline, "Public money, on an open budget sheet", and the README's "Why it's useful" make the purpose clear within ten seconds to anyone who knows what OpenGov is.

**Would I use it?** As a voter I would open the page for a fund I voted for. As a curator I'd want the chat room, which is the part I can't see.

**The first thing that looks worse than YNAB, Monzo or Splitwise: the fund screen on a phone is a stack of text, and the action the person came for isn't on it.**
- On the sample fund, the first screen is:
  - the sample banner (about a quarter of the height);
  - an H1 that wraps to two lines;
  - a description;
  - curator chips;
  - a grey sentence of rules;
  - the top of a "Referendum #2318" card of four paragraphs.
- The budget sheet, which is the signature interaction, starts below the fold.
- At moment 2 ("Ana is about to sign"), Ana's **Sign** button is about three screens down, under the budget sheet. The sticky bar offers her "Ask to be paid" and "Add CASH" instead.
- YNAB opens on the categories and Monzo on the balance. This page opens on preamble.

##### Step 3: gates, the owner's points and the toy tests

**Gate 4, phone first: fail.**
- **The main action isn't in thumb reach for the person who needs it.** The sticky bar ignores the viewer's role: for a curator with a request waiting, it still leads with "Ask to be paid".
- **The fund screen is a column of heavy cards.** In order: the referendum card (a bordered card of four paragraphs), the budget-sheet card, the requests and the "How this fund works" prose.
- **The ask sheet ("Ask to be paid") is five full-width cards before you reach the amount field.** On a 900px-tall phone, "How much" is the last line visible, so you can't see the amount you're typing next to the line it comes from. The README hero has the same problem: its caption says "$400 typed", but the amount box isn't in the picture.
- **The ruled-paper background is decoration that carries no information.** The rules run behind every paragraph and the H1, so the page looks busy.
- **The sample screen is visibly broken in places:**
  - On phone, when you scroll, a sliver of the card underneath shows below the sticky sample banner (the "<(" fragment in `sample-fund-phone.png`). That fragment is also inside the home page's hero image.
  - On desktop, the banner cuts off a green card edge at y≈155.
- It is clearly better than Fair Shake, but it would not sit comfortably next to Monzo.

**Gate 5, chat in the app: fail.**
- There is no `proof/app-chat.*`. REVIEW.md says "Not yet proven… Nobody has yet opened it inside the Polkadot app."
- The README's main claim, "Ana replies 1 to sign", has no screenshot behind it.

**Gate 6, explained: pass, narrowly.**
- The README's opening line, the five "Why it's useful" bullets with sourced forum quotes, and the home screen headline explain the product fast.
- The hero screenshots are of the real live site, but all of them show the sample fund.
- Weaknesses:
  - None of them shows the chat, although the README leads with it.
  - The ask-sheet hero leaves out the amount it says was typed.
  - The home screen's hero image is a phone frame holding the cropped, scrolled sample screen, glitch included.

**The owner's Fair Shake verdict, point by point:**

| Her point | Fixed? | Why |
|---|---|---|
| UI on mobile | **Partly** | It has a distinct look (Newsreader, bottle green and amber), but the layout is prose-first, actions sit below the fold, and the sheets are made of heavy cards. |
| Real purpose | **Yes** | A real, researched problem, backed by dated forum quotes and an audit. |
| Chat integration | **No** | The code exists but there is no proof; her exact complaint ("I don't see integration with the polkadot app chat") still holds. |
| Hero screenshots | **Partly** | They exist and are real, but none shows the chat, and one caption is wrong. |
| Why it's useful | **Yes** | The README's "Why it's useful" is strong. |
| Creativity | **Yes** | A civic shape, a real OpenGov read and a budget-sheet interaction are new for this series. |

**Toy tests that fail:**
- **4, "The demo is the product": fail.**
  - Every core moment is visible only in the sample: a budget funded by a referendum, a request waiting for signatures, a signature, a payout.
  - The real Paseo fund shows:
    - "No referendum names this fund yet";
    - "Waiting (0)";
    - **"In the fund now $0.50"** against "Budget sheet **$1,998.50 left** of $2,000".
  - Any real request over 50 cents would be accepted and held, and then the last signature would fail with `NotFunded`. Nothing on the page warns about this.
  - Signing from the page or the app is listed as untested.
  - The pitch review's second condition, a real Paseo referendum naming the fund, wasn't met.
- **8, "It ignores the app": fail, on the evidence available.**
  - Outside the app it behaves the same as inside, as far as anyone has seen.
  - The room, notifications, host storage and `navigateTo` are all listed under "Untested".
- **3, "The Polkadot part is a token": borderline, not failed.**
  - The contract truly enforces the lines and the signatures, and the smoke round ran on Paseo.
  - But:
    - the personhood check has never run with a verified person;
    - the test fund is set to not need one;
    - the governance read only ever reports "nothing found" on real data.
- Tests 1, 2, 5, 6 and 7 pass.

**Bugs I found on the live site:**
1. **Ask sheet, over the limit:** with $5,000 typed on Workshops ($4,800 left), the Workshops row reads **"$0 over the line"** in red. The help text below says "That's $200 more than Workshops has left". The cause is `src/ui/budget.ts:40`, which clamps `after` to 0 before printing it next to "over the line". The bar's screen-reader label says "$0 left".
2. **Ask isn't disabled when over the limit,** although DESIGN.md says it is. Pressing it shows only the first error ("Say what the money is for"). That error appears in a red box styled like a failed send, the button turns into **"Try again"** even though nothing was tried, and the label stays "Try again" while sending.
3. **The send button's accessible name doesn't match its label:** screen readers hear "Demo: no signature needed…", while the button shows "Try again" or "Sign". This fails WCAG 2.5.3.
4. **After Kemi asks, the screen doesn't follow the request:**
   - The page jumps to the top, and her new request is three screens down.
   - The sample banner still says "Kemi is about to ask…".
   - The stepper still shows moment 1.
   - The "Signed" toast follows you onto the next page.
5. **The signed-out Ask message points the wrong way:** it says "Use 'Sign in with Polkadot' at the top right". In the dot.li phone frame that button is at the bottom right.
6. **Labels:**
   - The stepper links are named only "1" to "4", so nothing says what each moment is.
   - Ana's curator chip shows the avatar letter "Y" (from "You").
   - The sign sheet says "Workshops, which has $4,400 left besides open requests", which reads as if open requests weren't already taken out.

##### Step 4: scores

| Criterion | Score | Evidence |
|---|---|---|
| Product clarity | 3 | The home headline and README are clear. On the real fund, the first screen is disclaimers and "(test account)" chips. The budget headline "$1,998.50 left" sits above "$0.50 in the fund", which misleads the voters the product exists for. |
| Visual craft | 3 | The type and palette are distinct and the budget bars read well. Against that: ruled-paper noise behind body text, stacked bordered cards, a slice of a card showing under the sticky banner on phone and desktop, and that glitch inside the home hero image. |
| Interaction quality | 2 | "$0 over the line"; Ask enabled when invalid; one error at a time shown as a failed send; "Try again" before anything was tried; the jump to the top after asking; the stale stepper; a curator's Sign three screens down while the sticky bar offers Ask; the amount field below five cards. |
| Accessibility | 3 | Good: each bar has a sentence label, real `<dialog>` sheets and tabs that work with the arrow keys. Bad: a button's spoken name differs from its visible text, stepper links named "1" to "4", and the "Y" avatar. |
| Performance | 3 | After the host's download, the shell paints fast and the fund loads in about 1 to 2 seconds behind a plain spinner and text. Nothing measured beyond that. |
| Robustness | 3 | There are stale-data and broken-link states, and the contract has fuzz tests. But the page lets people ask against money the fund doesn't hold, and every in-app flow is untested. |
| Depth of Polkadot use | 3 | The contract enforces real rules and has run on Paseo, and there is real OpenGov decoding. Personhood has never run with a verified person, and no real referendum names the fund. |
| App integration | 1 | No proof at all; room, notifications, storage and `navigateTo` are all "Untested". |

##### Step 5: the three changes that would help most, in order

1. **Prove the chat in the Polkadot app, and make it the first image.**
   - Capture the test fund's room in Chats: a request posted with what's left on its line, "1 Sign" replied, the confirmation, and the payout message.
   - Save it as `proof/app-chat.png`, and make it the first hero image in the README and on the home screen.
   - Until this exists, gate 5, toy test 8 and the app-integration score fail.
2. **Make the real Paseo fund honest and alive, so the product isn't only the demo.**
   - Top up the fund to cover its $2,000 of lines.
   - Otherwise:
     - lead the budget sheet with "Funded $0.50 of $2,000";
     - have the ask sheet warn when the fund can't pay the amount.
   - Submit the Paseo referendum naming the fund, as the pitch review asked.
   - Run one real request through two real signatures, so the Paseo fund shows a waiting request and a paid one.
3. **Rebuild the phone fund screen around what each person came to do.**
   - **Sticky bar:** make it depend on the viewer's role. A curator should see "Sign Kemi's $400 (1 of 2)"; a payee should see Ask.
   - **Fund screen:** put the budget sheet on the first screen. Shrink the referendum card and the rules to one-line status rows that open on tap. Remove the ruled lines behind body text.
   - **Ask sheet:**
     - put the amount first, with a compact line picker;
     - show every validation reason inline and keep Ask disabled until the form is valid;
     - fix "$0 over the line" and the "Try again" label.
   - **After asking:** scroll to the new request and move the stepper to the next moment.

Verdict: not yet: gate 4 (phone first), gate 5 (no in-app chat proof), toy tests 4 (demo is the product) and 8 (ignores the app, unproven), and scores of 2 for interaction quality and 1 for app integration.

After round 1 the builder changed: the budget sheet now comes straight after the fund's name, with the referendum below the requests; a curator with a request to sign gets "Sign Kemi's $400" in the sticky bar; the budget sheet says when the fund holds less than the lines have left; the ask sheet puts the amount first, keeps Ask off until the form is valid, shows the reasons inline and warns when the fund can't pay; "$0 over the line" now shows the real overage; a form error no longer turns the button into "Try again" or changes its spoken name; after asking or signing in the sample the page goes to the request and the banner says what you did; the stepper links say what each moment is; the avatar letter comes from the name; the ruled lines behind the text are gone.

## In-app proof

Proven on the owner's Android phone on 18 Dec 2026 at 17:23 (Malta time), with the worker added by hand under Settings → Debug menu → Product bots (`https://worker.open-books-dec17.paseo/worker.js`), running build 12-17 18:54 (version 1.0.8):
- `proof/app-chat.png`: the fund's own room, "Open Books test fund", in Chats. It shows the owner's $10 request from Guides with what's left on the line after it ("$589 of $600 left after this"), the reason, and "It's waiting for 3 more signatures. I'll tell you when it's paid." Three, because the person asking isn't verified, so every curator signs.
- `proof/app-chat-bot.png`: the Open Books room with the welcome, the "Bot updated (build 12-17 18:54)" line and the status line "signed in", one fund, one fund room open.

So room registration, posting into a fund's room and the product account inside the worker work in the app. Still unproven in the app: a curator's view of a request, picking a numbered option or typing an answer, signing from the room, and the paid message.

## Gates

(Results come from the newest independent review; this section lists where each gate's evidence lives.)

1. Real person, real problem: `PRODUCT.md` "Pitch", "Job stories" and "Complaint mining" (curators of small OpenGov-funded programs and the voters who approved them; 13 dated, sourced quotes from forum.polkadot.network).
2. Beats the obvious alternative: `PRODUCT.md` "Beats the obvious alternative" and "Alternatives" (bounties signed in Polkadot.js, Mimir and Signet multisigs, Telegram plus a spreadsheet, Subsquare and Polkassembly reports, Treasury Guardian).
3. Original: `site.json` `originality` (shape `civic`, nearest `show-of-hands-dec08`, `sign-off-dec16`, `settle-tab-dec06`), `PRODUCT.md` "Originality", the `docs/ideas.md` row.
4. Phone first: `DESIGN.md` "Phone references" (YNAB, Monzo, Splitwise), `public/hero/fund-phone.png` and `public/hero/ask-phone.png` from the live site at 500px, the 390px screenshots in the Quality checks run.
5. Chat in the Polkadot app: `proof/app-chat.png` and `proof/app-chat-bot.png`, from the owner's Android phone on 18 Dec 2026 (see "In-app proof").
6. README and hero screenshots: `README.md` ("Why it's useful", "How it works", "Why Polkadot", "For developers"), `public/hero/fund-phone.png`, `public/hero/ask-phone.png`, `public/hero/fund-desktop.png`, the home screen's hero, the repo README row.
7. Independently reviewed: "Pitch review" in `PRODUCT.md` (fourth review: Verdict: build) and "Independent review" above.

## Minimums

- **Useful:** the pitch and scenario in `PRODUCT.md` (Ana in Lisbon, Tomasz in Kraków and Joy in Manila curate a $60,000 education fund; Kemi in Lagos runs workshops, Rafael in São Paulo translates). The demo (`src/demo.ts`) plays that fund with the same names, lines and amounts from fixed keys, so it ends the same way every run; the live site's sample shows "$54,900 left of $60,000" and Workshops going from $4,800 to $4,400 after Kemi's $400.
- **Deep:** `multiparty` (asks held on a line, signatures from different curators, refusals that close a request once it can't pass, 30-day expiry and withdrawal, enforced in `contracts/OpenBooks.sol` with 18 custom errors), `identity` (the personhood precompile sets how many signatures a request needs and stops one person signing twice through two seats or signing their own payout from another account), `algorithm` (hold accounting that keeps paid plus held under approved on every line; a fuzz test and a fast-check property check it).
- **Stack-deep:** `contracts`, `identity`, `governance`, `app`; see "Stack depth".
- **Technical:** 26 unit and property tests (`npm test`, passing in Quality checks run 50109340469), with fast-check properties in `src/domain/fund.test.ts` and `src/domain/money.test.ts`; 20 Foundry tests including `testFuzz_LinesNeverOverspend` (`contracts/test/OpenBooks.t.sol`); adapters with timeouts and an in-memory fake in `src/chain/`. The contract's smoke round ran on Paseo Asset Hub in the deploy workflow: a top-up, Dave's request needing all three curators, Bob's curator pay needing the other two, and the refusals `AlreadyVoted`, `CuratorPayWrongLine` and `SelfSign`.
- **Native:** the product chat (`src/worker/`, `getChatManager` and `registerRoom`), one room per fund where curators get each new request with what's left on the line and sign or say no by number, and the person who asked hears when it's paid; plus notifications three days before a request runs out unsigned, the username (`getUserId`), host storage of the funds a person follows, the app's theme and `navigateTo` for "Open the fund". The rooms and a request's post are proven inside the app (see "In-app proof"); the rest is not yet.
- **Polished:** see "Polish".

## Stack depth

**Contracts (Asset Hub, pallet-revive)**
- The person's words: "The lines voters approved are fixed in the fund. Nobody can pay out more than a line has left, and the last signature pays Kemi straight from the fund."
- The flow: every step of a payout is a contract call (`topUp`, `ask`, `sign`, `refuse`, `withdraw`, `expire`, `noteReferendum`). `ask` holds the amount on the line at once; the signature that reaches the number transfers the CASH. The page and the chat read `info()`, `lines()`, `curators()` and `requestsFrom()` back.
- The removal test: with a server or a plain multisig in its place, nothing ties a payout to a budget line, so a fund can spend Workshops money on Events, and the report is whatever the curators write months later. The lines, holds and history are the report.

**Identity (People chain personhood)**
- The person's words: "Two different real people sign every payout, and a curator can't sign their own pay, even from another account."
- The flow: on `ask` the contract reads the payee's personhood status and alias; a verified payee needs the threshold, an unverified one needs every curator. On `sign` it refuses the payee's alias (`SelfSign`) and a second seat with the same alias (`SameHuman`), and a people-only fund refuses unverified signers (`NotAPerson`). The page reads the same status to say how many curators will sign before anyone asks.
- The removal test: without it, a curator with two seats, or a payee who is also a curator's second account, passes a 2-of-3 alone.

**Governance (OpenGov on Asset Hub)**
- The person's words: "Before I vote I can see the lines the referendum pays for, and afterwards I can see the treasury spend arrived."
- The flow: the page reads `Referenda.ReferendumInfoFor`, the proposal's preimage and `Treasury.Spends`, finds a spend to the fund's account (also inside batches), says whether the proposal came after the lines were fixed, and shows the vote tally and the spend's state next to the budget sheet (`src/chain/governance.ts`).
- The removal test: without it, a voter has to trust the proposal's text that the lines on the page are the lines the money is for.

**App (the Polkadot app as host)**
- The person's words: "When Kemi asks, a message lands in my Chats with what's left on the line, and I sign it there."
- The flow: the worker reads the fund every few seconds, posts each new request once to each curator's room with numbered options, asks before the signature that pays, tells the person who asked when it's paid, and schedules a reminder three days before a request runs out unsigned; "Open the fund" opens the page at that fund.
- The removal test: without it, curators go back to a Telegram group to be told to sign, which is the habit the product replaces.

## Invariants

| Promise | Test |
|---|---|
| A line never pays out or holds more than voters approved | `src/domain/fund.test.ts` "random asks, signatures and refusals never overspend a line or the fund" (fast-check); Foundry `testFuzz_LinesNeverOverspend`, `test_CantAskForMoreThanIsLeftOnTheLine` |
| Two different people sign every payout | `src/domain/fund.test.ts` "a request moves from asked to paid with two different people", "a second account of a curator can't pass with one signature"; Foundry `test_TwoDifferentPeoplePayAVerifiedPayee`, `test_OneHumanCantSignTwiceWithTwoSeats` |
| Nobody signs their own payout, from any account | Foundry `test_CuratorsSecondAccountIsStillTheCurator`, `test_UnverifiedSecondAccountNeedsTheOtherCurators`; the smoke round's `SelfSign` |
| An unverified payee needs every curator | Foundry `test_UnverifiedPayeeNeedsEveryCurator`, `test_MissingPrecompileCountsAsUnverified`; `src/worker/logic.test.ts` "a refusal is confirmed first, and an unverified asker needs every curator" |
| Curators are paid only from the curator pay line, with every other curator signing | Foundry `test_CuratorIsPaidOnlyFromTheCuratorsLine`; the smoke round's `CuratorPayWrongLine` |
| A request either pays in full or not at all | Foundry `test_LastSignatureWaitsForMoney`, `test_FailedPayoutUndoesEverything` |
| A held amount always comes back to the line if the request doesn't pay | Foundry `test_WithdrawAndExpireReleaseTheLine`, `test_RefusalClosesOnlyWhenItCantPass` |
| The page's rules match the contract's | `src/domain/fund.test.ts` "signatures needed follow the contract's rule", "an ask is checked like the contract checks it" |
| The budget bars add up to the whole line | `src/domain/fund.test.ts` "the bars add up to the whole line" |
| A spend counts for the fund only if it pays the fund's account | `src/chain/governance.test.ts` "treasury spends are matched by beneficiary", "spendAmount looks inside batches", "a proposal submitted before the fund existed is marked so" |
| Chat options can't act on a request they weren't offered for | `src/worker/logic.test.ts` "option ids carry the request and its marks, and junk is refused", "typed numbers and words pick the options that were offered" |
| Money survives the words people type | `src/domain/money.test.ts` "any whole-cent amount survives a round trip through the words" |

## Musts

- Architecture: `src/domain` pure, `src/chain` one adapter per capability with timeouts plus an in-memory fake, `src/ui`, `src/screens`, `src/worker` sharing `src/domain`; TypeScript strict; the chain client loads after first paint. Done.
- Money in `bigint` with CASH's 6 decimals; dollars shown with symbol and grouping. Done (`src/domain/money.ts`).
- Demo mode on the fake, the scenario's names and amounts, fixed keys, four stages reachable by links. Done.
- Tests: domain unit and property tests, governance decoding tests, worker tests, Foundry for every function, error and listed attack. Done.
- `quality.json`: eight states including the demo stages, the ask and sign sheets and a broken link. Done; all 32 screenshots (phone and desktop, light and dark) had no overflow, console error or serious axe issue.
- Interaction: in-page sheets that name the outcome, no `window.confirm`, transform and opacity motion only, reduced motion honoured, 44px targets. Done.
- Transaction UX: review sheets with what the call does, the line, the amount, what becomes public and that it can't be undone; status words through approval, sending and confirming; plain-words errors that say whether anything was sent. Done.
- Space: one column on phones, with the request waiting for you first and a sticky action bar that carries the curator's Sign; the sample bar scrolls away with the page; on desktop the budget sheet beside the requests. Done.
- Accessibility: landmarks, `<dialog>` sheets with focus in and back, labelled controls, tabs with arrow keys, each bar with a text label. Done.
- Contract: no owner or admin, custom errors mapped to words, events for every change, bounded loops, views for other sites listed in `ECOSYSTEM.md`. Done; deployed with a smoke round.
- Product chat: posts each change once, numbered options for every next step, a confirm before the signature that pays, typed messages answered, "Open the fund" to the page. Done in code; unproven in the app.
- Listing: README row, `ECOSYSTEM.md` row, `docs/ideas.md` row. Done.
- Never Unbounded: Newsreader and IBM Plex Sans. Done.
- **Fixed during the build:** "Stack too deep" in the contract (split into helpers, recorded as a known fact in RECIPE.md); a font version that doesn't exist; a missing lockfile; a rounding gap in the bars; a notification permission sheet the worker caused on every visit to the site (recorded in RECIPE.md); how-it-works steps that wrapped one word per line; form sheets that opened at their bottom; "in 1 minute" for a request made a moment ago.

## Polish

Checked live on Paseo (open-books-dec17.paseo.li) through the dot.li browser bar, signed out, in a 500px phone window and a 1280px desktop window, light theme. The Quality checks run adds 390px and desktop shots in light and dark with overflow, console and axe checks.

- **First screen:** "Public money, on an open budget sheet" with "Open the Paseo fund" and "See a sample fund" on a phone, and a clean crop of the sample fund as the hero. On the fund page a curator with a request waiting sees it straight after the fund's name, with "Sign Kemi's $400" in the sticky bar; everyone else gets the budget sheet next (checked live on 1.0.4 at 500px and 1280px).
- **Real content everywhere:** the sample is the PRODUCT.md fund (Ana, Tomasz, Joy, Kemi, Rafael; Lagos workshops, translations); empty states say what will appear ("Nothing is waiting for a signature.", "No referendum names this fund yet").
- **Numbers:** dollars with grouping ("$54,900 left of $60,000"), relative times ("Closes in 30 days if unsigned", "just now"), plural forms ("2 of 3 curators sign", "Waiting (1)").
- **Motion:** the dashed slice appears as an amount is typed in the ask sheet (amount first, then the line; Ask stays off until the request is complete), and the bars change width over 260ms after a payout; reduced motion is honoured in CSS. Not checked frame by frame.
- **Craft details:** a drawn ledger icon and favicon, title and description, designed focus rings, the amber hatch for held money, tabular figures.
- **Copy:** buttons say what happens ("Ask to be paid", "Sign Kemi's $400", "Say no"); the real fund says "The fund holds $0.50 right now. New payouts can total $0.50 until money arrives from OpenGov or a top-up."; the sheet says how many curators will sign and why; marks read "Bob: can't sign (it's theirs)".
- **Dark mode:** its own palette in `src/tokens.css`; seen only in the CI screenshots.
- **Edges:** a broken fund link has its own page; Paseo out of reach keeps the last figures with "Couldn't reach Paseo just now. These figures are from HH:MM." and Try again; the test fund with no referendum says so; outside the Polkadot app the page reads from Paseo and an action says to use "Sign in with Polkadot" first.

## Adversarial

- **A curator paying themselves:** their pay can come only from the Curators line and needs every other curator; their own signature is refused by account and by personhood alias.
- **One person with two seats or two accounts:** two signatures with the same alias fail (`SameHuman`); an unverified payee needs every curator.
- **Spending past the vote:** each ask is checked against what's left after open holds; the lines can't be changed after deployment.
- **Holding a line hostage with asks nobody signs:** a request closes after 30 days and anyone can expire it; the payee can withdraw; refusals close it once it can't pass.
- **Paying with money the fund doesn't have:** the last signature fails with `NotFunded` and the request stays open.
- **A false referendum claim:** `noteReferendum` only records a number; the page checks on Asset Hub that the referendum's spend pays this fund and was proposed after the lines were fixed.
- **Acting twice or out of order:** each write checks the request is open and in time, and a seat votes once; chat options carry the request id and its marks, so an old option is refused.
- **A confused person:** the back button and two tabs read the same chain state; a refresh mid-sign shows the true state on return; a second press is stopped while sending; a slow network keeps the last figures with the time they were read.

## Untested

Everything that needs the real Polkadot app has only run against the fake and the tests:
- in the app's chat, beyond what "In-app proof" shows: a curator's view of a request, numbered options, typed answers, the paid message and a restart;
- signing `ask`, `sign`, `refuse`, `withdraw` and `topUp` from the page and from the room, and the app's approval prompt;
- the personhood precompile with a real verified person (the test fund's curators are Paseo dev accounts, which count as unverified);
- notifications three days before a request runs out;
- host storage of followed funds, the username lookup, the theme and `navigateTo`;
- a referendum being decided and its treasury spend paying the test fund. With the owner's yes, referendum #3 on Paseo Asset Hub (small spender track, submitted 17 Dec 2026) proposes a Treasury spend of 2,000 test CASH to the fund, and a curator noted it on the fund; it has no decision deposit, so it won't be voted on or pay out. An earlier try the same evening, #2, went in with a garbled proposal that names nothing and will time out.

The contract itself is tested on Paseo Asset Hub by the deploy's smoke round.

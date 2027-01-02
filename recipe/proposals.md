# Proposals

Changes to the recipe, the menus or the checks that a build's retro asks for. A builder adds entries here and never edits the recipe itself: the owner reads this file, makes the change or declines it, and moves the entry to "Decided" with one line saying which.

An entry, newest first (`recipe/8-retro.md`, step 2):

```
## <date> <product>: <one-line problem>
- File: the recipe, menu or script that should change
- Change: the exact edit, in one or two lines
- Kind: script (a check can catch this) | menu (an entry was wrong or thin) | stage (a step is missing or unclear)
```

Propose a check before a rule, and a deletion before an addition. The recipe this one replaced was 98 KB of rules, and the builds still repeated each other.

## Open

## 2026-12-22 Clocked On: the empty screen is the first screen inside the app, and no reviewer judges it as one
- File: `recipe/3-first-screen.md`, `recipe/prompts/first-screen-critic.md`, `tools/recipe/check.mjs`
- Change: build the `empty` state in stage 3 beside the sample, give the first-screen critic both screenshots, and have the first-screen exit check ask for a state named `empty`.
- Kind: stage

## 2026-12-22 Clocked On: the chat prints its numbered menu after every message
- File: `starter/src/worker/bot.ts`
- Change: send the numbered list only with the first message of a conversation and after "help"; other messages carry the buttons alone. Needs one capture from a phone to confirm the app draws the buttons.
- Kind: script

## 2026-12-22 Clocked On: "offer the chat in the main flow" cannot open the chat
- File: `recipe/4-build.md`, `recipe/ref/known-facts.md`
- Change: say that no call opens the product's room yet, so the offer names where the room is ("Clocked On, in your chats"). Remove the sentence when a capture from a phone shows a call that works.
- Kind: stage

## 2026-12-22 Clocked On: tell L18 has no answer for a screen with nothing left to show
- File: `design/tells.md`
- Change: an error or expired-link screen at desktop width is excused from L18 when it holds one message and one button; name that in the row, and have `tells.mjs` skip a state with under 25 words.
- Kind: script

## Decided

Each entry below was made on the branch `claude/recipe-v2` during the build, by the supervisor of the run. The owner accepts or declines them in the pull request.

## 2026-12-22 Clocked On: desktop screens were the phone column
- File: `tools/quality/tells.mjs`
- Change: tell L18 blocks a desktop screen whose content spans under 60% of the width.
- Kind: script. Done.

## 2026-12-22 Clocked On: controls jumped and came back during the core moment
- File: `tools/quality/check.mjs`, `tools/quality/tells.mjs`
- Change: the motion pass records where every control sits in each frame; tell M13 blocks one that moves and returns.
- Kind: script. Done.

## 2026-12-22 Clocked On: the browser's date and time fields
- File: `tools/quality/tells.mjs`
- Change: tell K19 blocks `input type=date` and `type=time`.
- Kind: script. Done.

## 2026-12-22 Clocked On: a hole in the middle of a phone screen
- File: `tools/quality/tells.mjs`
- Change: tell L19 blocks a gap of over 30% of the phone's height between content and what follows.
- Kind: script. Done.

## 2026-12-22 Clocked On: finish stayed at 3 while each critic named three new faults
- File: `recipe/6-critique.md`, `recipe/prompts/finish.md`, `tools/recipe/check.mjs`
- Change: a finish pass before the design critic and again before its round three: a fresh agent that gives no scores and lists every loose detail. The exit check asks for `reviews/finish.md`.
- Kind: stage. Done.

## 2026-12-22 Clocked On: a control that was off looked on, and labels were squeezed
- File: `tools/quality/probe.mjs`, `tools/quality/tells.mjs`
- Change: tell K20 blocks a disabled control drawn like an enabled one; tell K21 blocks a label with under 8 px to its button's edge.
- Kind: script. Done.

## 2026-12-22 Clocked On: a total claimed "owed" before both sides of the sum were known
- File: `design/copy.md`
- Change: rule 9 gains a paragraph: a total names what was counted, and "owed" or "missing" needs both sides.
- Kind: stage. Done. No script can tell a conclusion from a count.

## 2026-12-22 Clocked On: nobody read the chat as a conversation before a phone was in hand
- File: `starter/src/worker/transcript.ts`, `recipe/4-build.md`, `tools/recipe/check.mjs`
- Change: the worker plays its scenario through the real bot into `.quality/chat-transcript.md`; the build check asks for it and the product reviewer reads it.
- Kind: script. Done.

## 2026-12-22 Clocked On: thirteen faults sat between the listed states
- File: `recipe/6-critique.md`
- Change: step 2 walks every flow, not every state: each control, the back button, a refresh during a send, fields out of order.
- Kind: stage. Done. A script that presses every control in every state is the better answer and is not written.

## 2026-12-22 Clocked On: the check tools misled the builder
- File: `tools/quality/check.mjs`, `tools/quality/local.mjs`, `tools/quality/copy.mjs`
- Change: the pointer is parked before a screenshot; `local.mjs` fails when a design check is blocked and takes a lock; `--only` runs three checks on its states; the landing state is the first in `quality.json` with no hash and no clicks.
- Kind: script. Done.

## 2026-12-23 Fifty Across: a desktop list opened with its first rows hidden
- File: `tools/quality/probe.mjs`, `tools/quality/check.mjs`
- Change: at rest, report every element that scrolls inside itself and has `scrollTop` over 0 or a row cut by its edge, with the state and size.
- Kind: script

## 2026-12-23 Fifty Across: "instant" motion left the core moment with nothing to see
- File: `design/` motion entry "instant"
- Change: add "The core moment still takes 0.5 to 1 second: parts change one after another, each at once. The filmstrip has to show at least one frame in between."
- Kind: menu

## 2026-12-23 Fifty Across: the main button floated between two windows on a desktop
- File: `tools/quality/tells.mjs`
- Change: count a main button on a desktop that shares no edge (within 2 px) with any panel and has over 40 px of ground on both sides.
- Kind: script

## 2026-12-23 Fifty Across: a finished screen kept the tool for the unfinished one
- File: `recipe/prompts/finish.md`
- Change: add to the list "Leftovers: a bar, field or button that has no job in this state."
- Kind: stage

## 2026-12-23 Fifty Across: a one-word key did not say what it does
- File: `tools/quality/copy.mjs`
- Change: note every button whose whole label is a bare verb (Show, Open, Send, Use) and whose accessible name is longer: the longer name is the missing word.
- Kind: script

## 2026-12-23 Fifty Across: the pay window did not say what the buyer keeps
- File: `design/copy.md`
- Change: a window that asks for money says, in two sentences at most, what is theirs afterwards and what can't be undone.
- Kind: stage

## 2026-12-23 Fifty Across: the chat's sample gave a wrong answer and nobody in the story noticed
- File: `recipe/4-build.md`
- Change: where the transcript step is described, add "One of the person's messages is a mistake, and the story shows how it is put right."
- Kind: stage

## 2026-12-23 Fifty Across: a shared link opened only inside the app
- File: `starter/src/site.ts`
- Change: `itemLink` starts from `WEB_URL`, and its test with it. A link to send has to open in any browser.
- Kind: script

## 2026-12-23 Fifty Across: 69 loose details in the first finish list
- File: `recipe/4-build.md`
- Change: at the end of the stage, lay the phone shots of all states on one sheet and check three things by eye: gaps between buttons, inner edges of windows, and labels that change between screens. Those three made up most of the list.
- Kind: stage

## 2026-12-24 Last Bunch: a price read as a time of day
- File: `design/type/rules.md`
- Change: a price set in large type keeps its currency sign at the same scale as the cents, above all when a clock is on the same screen.
- Kind: menu

## 2026-12-24 Last Bunch: an unusual rule was not understood from the first screen
- File: `recipe/3-first-screen.md`
- Change: when the product has a rule people have not met before, the sentence beside the main button answers "why not wait?" or "what if I'm wrong?", in ten words at most.
- Kind: stage

## 2026-12-24 Last Bunch: no screen said where to go
- File: `recipe/4-build.md`
- Change: before the contract is written, list who, what, where and when for the scenario, and name the field and the screen that carries each. An empty cell is a missing field.
- Kind: stage

## 2026-12-24 Last Bunch: one party could keep the goods and the money
- File: `recipe/4-build.md`
- Change: for every way out of a deal that one side takes alone, write down what that side gains by lying, and what the contract can see that speaks against it.
- Kind: stage

## 2026-12-24 Last Bunch: the screen after a send was wrong twice
- File: `starter/src/`
- Change: the router waits for `history.back()` to land before it goes on, sets `history.scrollRestoration` to manual, and starts each new screen at its top. `src/start.ts` of this build has all three.
- Kind: script

## 2026-12-24 Last Bunch: no picture was taken of the state after a send
- File: `tools/recipe/check.mjs`
- Change: at stage 4, for every state in `quality.json` whose last click opens a sheet with a send in it, ask for a second state that also presses the send.
- Kind: script

## 2026-12-24 Last Bunch: the sample's story broke once the clock had run on
- File: `recipe/4-build.md`
- Change: a sample that plays a story is started once right away and once after two minutes of waiting, and both end the same way. Put it in a test.
- Kind: stage

## 2026-12-24 Last Bunch: the home screen was an ornament
- File: `design/tells.md`
- Change: add a row marked critic: "The largest thing on a list screen is a count or a title, and the first item is under it."
- Kind: menu

## 2026-12-24 Last Bunch: a canvas counts as empty space
- File: `tools/quality/tells.mjs`
- Change: L18 counts a visible `canvas` or `svg` over 200 px wide as content, by the box of its painted pixels.
- Kind: script

## 2026-12-24 Last Bunch: 67 loose details in the first finish list
- File: `recipe/4-build.md`
- Change: at the end of the stage, compare the same part across all states: the tray, the button's place and the sentence order each flipped between two screens, and each filled several rows.
- Kind: stage

## 2026-12-26 Any Requests: the layout inside the app is in no picture
- File: `tools/quality/check.mjs`
- Change: take the first hero state once more at both sizes with `document.documentElement.dataset.place = "app"`, and report any text under other text. On a wide screen the title covered the first song there, and every picture was clean.
- Kind: script

## 2026-12-26 Any Requests: the sample told the wrong time
- File: `starter/src/demo/`
- Change: the sample sets the time zone its story happens in, and a test reads its times from another zone. The pictures are taken in the story's zone, so they never show it.
- Kind: script

## 2026-12-26 Any Requests: one action twice on a screen
- File: `tools/quality/copy.mjs`
- Change: flag two controls with the same words on one screen ("Another song" as a button and as a link).
- Kind: script

## 2026-12-26 Any Requests: a preview was read as a fact
- File: `design/tells.md`
- Change: add a row marked critic: "A place, sum or state that would come true after the tap is drawn like the ones that are true now." Do instead: outline it, say the sum in it, fill it when it happens.
- Kind: menu

## 2026-12-26 Any Requests: review sheets in another voice
- File: `recipe/5-copy.md`
- Change: in step 5, give the plain words for the four facts every sheet repeats: "Fee: The app pays it", "Goes to: Your account, in test money", "Everyone can see: ...", "Where it waits: In a contract, not with <name>". The reader listed "CASH", "Network fee" and "free allowance" on seven sheets.
- Kind: stage

## 2026-12-26 Any Requests: one sheet named two costs
- File: `tools/quality/copy.mjs`
- Change: flag two rows of one sheet with the same label.
- Kind: script

## 2026-12-21 Nine Left: a rule that changes over time was tested in one order only
- File: `recipe/4-build.md`
- Change: in the contract step, add: "For every rule with two dates in it, test both orders (bought before, bought after) and what a second, shorter change does." The reader found a pack that a shorter time away would have locked.
- Kind: stage

## 2026-12-21 Nine Left: a number without its noun
- File: `recipe/3-first-screen.md`
- Change: before the critic, write down the first two lines of the screen as a stranger would read them aloud. If the largest text is a count, the noun has to be in it or in the line right under it. Two rounds went to this.
- Kind: stage

## 2026-12-21 Nine Left: the wide window inside the app is in no picture
- File: `tools/quality/check.mjs`
- Change: the picture with `data-place="app"` proposed on 26 December needs the wide size too, with a box drawn where the host's bar floats (about x 370 to 910, y 10 to 58 at 1280 px). Report any text under it.
- Kind: script

## 2026-12-21 Nine Left: twice the text size breaks late
- File: `starter/src/ui/`
- Change: the starter's rows, button bars and steppers wrap (`flex-wrap`, `min(3rem, 13vw)` for fixed columns), so a new product starts without the overflow that 24 screens had here.
- Kind: script

## 2026-12-21 Nine Left: the same part in two places
- File: `tools/quality/`
- Change: a script that lists, for each named part (`[data-key=act]`, `.top`, the first heading), its top and left on every state at one size, and flags a part with more than two positions. The finish pass found 71 rows by eye, and about half were this.
- Kind: script

## 2026-12-25 Going Dutch: the ground in the plan was not the ground on the screen
- File: `tools/design/draw.mjs`
- Change: `verify` reads `first_screen` for a block that covers more than 60 percent of 390 by 844 ("from 128 to about 700 px") in another color than the ground, and says so before anything is built.
- Kind: script

## 2026-12-25 Going Dutch: one font file, five weights
- File: `tools/fonts/fetch.mjs`
- Change: `--check` lists the weights the app's CSS uses for a Fontshare face and refuses when `weights` in `direction.json` lacks one.
- Kind: script

## 2026-12-25 Going Dutch: a page that redraws for ever
- File: `tools/quality/check.mjs`
- Change: after each state settles, count DOM changes for one second and report more than 20 as an error. Give each state a limit of 60 seconds, so a page that never rests fails with its name instead of holding the run.
- Kind: script

## 2026-12-25 Going Dutch: the first screen didn't name the thing
- File: `recipe/3-first-screen.md`
- Change: add to the self-check: "Name the kind of thing a person walks away with, in the first two lines: a file, a seat, a song. The picture doesn't count as saying it."
- Kind: stage

## 2026-12-25 Going Dutch: a sample state that isn't the state
- File: `tools/quality/check.mjs`
- Change: report two states whose pictures are the same byte for byte.
- Kind: script

## 2026-12-25 Going Dutch: the first deploy stops on test coins
- File: `.github/workflows/deploy.yml`
- Change: before deploying, read the name signer's test PAS and run the step of `dev-funds.yml` when it is under 17.
- Kind: script

## 2026-12-25 Going Dutch: a promise that outlasts the files
- File: `recipe/1-pitch.md`, `recipe/ref/known-facts.md`
- Change: a product with `bulletin` in its stack says in PRODUCT.md who stores the files again, when, and what a person sees before they go. Three product reviews asked for it. `known-facts.md` now says how to read the day (done).
- Kind: stage

## 2026-12-29 Comes Back: who holds the money
- File: `recipe/3-first-screen.md`
- Change: add to the self-check: "When money is locked, the first screen says who holds it."
- Kind: stage

## 2026-12-29 Comes Back: a deadline without a meaning
- File: `recipe/4-build.md`
- Change: next to every time on a screen, say what can no longer be done after it.
- Kind: stage

## 2026-12-29 Comes Back: "why?" in the chat
- File: `recipe/4-build.md`, the template's `transcript.ts`
- Change: the played chat always holds one "why?" and one "what is this?" from each person, and the answers name the thing asked about.
- Kind: script

## 2026-12-29 Comes Back: the chat had no beginning
- File: `recipe/1-pitch.md`
- Change: under `app`, PRODUCT.md lists which of start, join, act and end the chat can do. A missing one needs a reason.
- Kind: stage

## 2026-12-29 Comes Back: the big moment over too soon
- File: `tools/quality/check.mjs`
- Change: for a `motion` state, report when more than 80% of the changed pixels have changed within the first 400 ms, or while a dialog is still open.
- Kind: script

## 2026-12-29 Comes Back: one fact three times
- File: `tools/quality/copy.mjs`
- Change: report a day, a time or a sum that stands more than twice on one phone screen, data included.
- Kind: script

## 2026-12-29 Comes Back: short of test coins again
- File: `.github/workflows/deploy.yml`
- Change: the same as Going Dutch's entry of 2026-12-25: read the signer's balance first and top it up. It has now stopped two builds.
- Kind: script

## 2026-12-28 One Each: one color, two meanings
- File: `recipe/2-direction.md`
- Change: `direction.json` names what the accent means, once. A second use in the scene needs a color of its own.
- Kind: stage

## 2026-12-28 One Each: figures behind figures
- File: `recipe/3-first-screen.md`
- Change: for a scene with a count in it, the self-check counts the figures on the phone screenshot and compares it with the number on screen.
- Kind: stage

## 2026-12-28 One Each: an idea that passed and was not wanted
- File: `recipe/1-pitch.md`
- Change: before a drawing, name three businesses of different kinds and one person at home who would each use it this week. When one of the four needs a different product, pitch again.
- Kind: stage

## 2026-12-28 One Each: whose it is
- File: `recipe/4-build.md`
- Change: everything the maker of a thing can set is visible on the first screen as it will be seen, their name included.
- Kind: stage

## 2026-12-28 One Each: the app's words for its checks
- File: `recipe/ref/known-facts.md`
- Change: add plain words for the two personhood levels, tested on a reader: "one per person" for the first. The second has no good short name yet.
- Kind: menu

## 2026-12-28 One Each: a comma that counts as a screen element
- File: `tools/quality/sameness.mjs`
- Change: leave text of under 4 characters out of the first-screen order.
- Kind: script

## 2026-12-28 One Each: a picture that broke the promise
- File: `recipe/prompts/product-review.md`
- Change: the product reviewer gets the frames of the core moment too, and says for each promise whether the picture keeps it.
- Kind: stage

## 2026-12-30 Comes Back and One Each: art that passed and wasn't good enough
- File: `recipe/3-first-screen.md`, a new `recipe/prompts/artwork-critic.md`
- Change: before any words go on, a fresh critic sees only the artwork, side by side with two or three finished pieces by named artists in the same medium, and says which one it would pay for and what gives ours away. The critics today compare a build with our own earlier builds, so a whole run of weak pictures passes. Both sites had 4 or 5 for imagery, and the owner turned the visuals down.
- Kind: stage

## 2026-12-30 Comes Back and One Each: pictures made before the page runs
- File: `design/mediums.md`
- Change: add `rendered`: models built and lit in Blender (`bpy` from PyPI runs here without a screen) and shipped as pictures. Live 3D and shaders written by hand reached simple shapes and a flat sea. The same hours in Blender gave sculpted people and a beach.
- Kind: menu

## 2026-12-30 Comes Back: a sea nobody saw
- File: `tools/quality/local.mjs` and the CI shots
- Change: one more set of first-screen shots with WebGL turned off, shown to the critics. In a browser where the shader didn't run, only two flat colors were left, and every check still passed.
- Kind: script
## 2027-01-01 Best Offer: buttons rebuilt under the finger
- File: `tools/quality/check.mjs`
- Change: after a state settles, hold each button for two seconds and report it when the element is replaced though its words stay the same. A tap that starts on the old one is lost. No picture shows it; the live preview did.
- Kind: script

## 2027-01-01 Best Offer: a name sized to fit has no allowed size
- File: `tools/quality/type.mjs`, `recipe/2-direction.md`
- Change: let `direction.json` name one fitted style, `"fit": { "selector": ".name", "min": 44, "max": 141 }`, and check its range instead of counting each size as stray. Long names must shrink, and the check blocked every build that did it.
- Kind: script

## 2027-01-01 Best Offer: a screenshot run takes nine minutes, half of it for nothing
- File: `tools/quality/check.mjs`, `.github/workflows/quality.yml`
- Change: skip the dark pass when `direction.json` says `"schemes": "one"`, and cancel a run when a newer commit arrives on the same branch.
- Kind: script

## 2027-01-01 Best Offer: the first-screen word count reads sample data as the product's words
- File: `tools/quality/copy.mjs`
- Change: take `dt` off the first-screen count, as the count for the whole screen already does.
- Kind: script

## 2027-01-01 Best Offer: art checked only with our own best pictures
- File: `recipe/3-first-screen.md`
- Change: a product that shows a picture its user brings has a state with an ordinary one, cluttered and badly cropped, and the art reviewer judges that state on its own.
- Kind: stage

## 2027-01-01 Best Offer: artwork judged before any screen
- File: `recipe/2-direction.md`
- Change: before code, draw the first screen and the key moment as flat pictures and have a fresh art director place them beside three strong works by named artists. Three rounds took the cut-outs from 2 to 4 of 5, at a tenth of the cost of changing screens.
- Kind: stage

## 2027-01-01 Best Offer: the failure the product exists for was free to cause
- File: `recipe/prompts/pitch-review.md`, `recipe/4-build.md`
- Change: ask the pitch reviewer, and then the contract's tests, one more question: "How would someone do the very thing this product is meant to stop, and what does it cost them?" A winner could back out for nothing until the second product review, and it took a new contract to fix.
- Kind: stage

## 2027-01-01 Best Offer: a write that fails for everyone who is signed in
- File: `starter/src/chain/host.ts`, `starter/src/state/app.ts`, `tools/recipe/check.mjs`
- Change: take `Session.account()` from this app into the starter (it waits up to two minutes for the person's answer, where the starter stops at eight seconds and then says "sign in"). Add a build check: each write in `src/state` has a test whose signer and file store refuse until the account was asked for. The sample is always signed in, so it hides this.
- Kind: script

## 2027-01-01 Best Offer: a first write fails before the free credit has landed
- File: `starter/src/chain/paseo.ts`, `starter/src/chain/host.ts`
- Change: take `credit.ts`, `paid()` and the one-at-a-time `allow()` from this app. The starter checks a call before it asks for credit, so every new account's first write fails, and it can ask for two allowances at once, which some Android builds answer with silence.
- Kind: script

## 2027-01-01 Best Offer: photos sent with the wrong account
- File: the `files.ts` of Sign Off, Clocked On, Fifty Across and Going Dutch
- Change: take `put()` from this app. Each of them signs the upload with the person's account, which holds no allowance for files.
- Kind: script
- Done on 2 Jan 2027, as the owner asked: the notes (`recipe/ref/signed-in.md`), the starter, and the four apps that store files. It covers this entry and the two above. The build check now wants the right upload, where it used to want the wrong one. The seven apps with the sign-in and fee mistakes and no files are fixed too: Open Books, Reserved, Pens Down, The Usual, Nine Left, Last Bunch and Any Requests. Still open: a check that each write has a late-account test.

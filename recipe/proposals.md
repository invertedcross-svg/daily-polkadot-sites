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

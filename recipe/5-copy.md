# Stage 5: copy

Time: 45 minutes. You write every word the product says, once, in one voice, and cut until each screen is inside its budget. Until now the screens carried labels. This is where they get their words.

Read `design/copy.md` first. It is one page.

## Steps

1. **List the words.** Run `node tools/quality/copy.mjs apps/<dir> apps/<dir>/.quality`. The report counts each screen's own words, sample data left out, against the budgets in `design/budgets.json`. `.quality/lint/copy.json` lists the longest strings.

2. **Reread the five voice lines** in `direction.json`. Every string you write should sound like the same person said it.

3. **Go screen by screen, in the order a person meets them.** For each:
   - Delete every word. Put back only the ones without which a person would tap the wrong thing or not know what happened.
   - A label names the thing. A button says what will happen, verb first, with the amount or object when there is one ("Pay $12", "Seal answers").
   - Where a control still needs a sentence, change the control: a better label, a visible example, a default that is already right.
   - Numbers, names and times instead of adjectives.

4. **Write the chat.** The worker's messages follow the same voice and the 300-word budget for the whole chat.

5. **Write the hard strings**: every error says what happened and what to do next, in 16 words or fewer. Every empty state says what will appear here and offers the first action. The review step before signing says what will happen, what it costs and whether it can be undone.

6. **Push, fetch, check.** `copy.md` and the copy rules in `tells.md` must both be clear. Each finding names its fix.

7. **Fresh reader.** Start a new agent with `recipe/prompts/reader.md` and the phone screenshots of every state, in order, and nothing else. Save its reply unedited as `reviews/reader.md`. Cut every word it lists as not needed. Fix every place where it guessed wrong about what a control does, by changing the control or its label, not by adding a sentence.

## Exit check

`node tools/recipe/check.mjs apps/<dir> copy`

It runs `copy` and the copy rules of `tells` with blocking on, and looks for the reader's reply in `reviews/reader.md`, ending in its `Unneeded:` line.

# Stage 5: copy

Time: 45 minutes. You write every word the product says, once, in one voice, and cut until each screen is inside its budget. Until now the screens carried labels. This is where they get their words.

Read `design/copy.md` first. It is one page.

## Steps

1. **List the words.** Run `node tools/quality/copy.mjs apps/<dir> apps/<dir>/.quality`. The report counts each screen's own words, sample data left out, against the budgets in `design/budgets.json`. `.quality/lint/copy.json` lists the longest strings, `.quality/lint/chat.md` every line the chat says, and `.quality/lint/unseen.md` the page's lines that no state shows (errors, sheets). Those two lists are the only place those words can be read: read them.

2. **Reread the five voice lines** in `direction.json`. Every string you write should sound like the same person said it.

3. **Go screen by screen, in the order a person meets them.** For each:
   - Delete every word. Put back only the ones without which a person would tap the wrong thing or not know what happened. A build already inside every budget still gets this pass: the budget is a ceiling, and the fresh reader of step 7 counts what is left.
   - A label names the thing. A button says what will happen, verb first, with the amount or object when there is one ("Pay $12", "Seal answers").
   - Where a control still needs a sentence, change the control: a better label, a visible example, a default that is already right.
   - Numbers, names and times instead of adjectives.

4. **Write the chat.** The worker's messages follow the same voice and the 300-word budget for the whole chat. Read `.quality/chat-transcript.md`, the conversation as it plays, and `lint/chat.md` for the lines the sample never reaches.

5. **Write the hard strings**: every error says what happened and what to do next, in 16 words or fewer. Every empty state says what will appear here and offers the first action. The state a new person opens on inside the app also carries, in one line, the reason to use this at all (for a log, that nobody can change its times later). The review step before signing says what will happen, what it costs and whether it can be undone: write those facts as short labeled rows ("Who sees it: anyone with the link"), which pass where sentences under a field read as helper text. A screen made for a second person (the one who gets the link) says in one plain sentence why they can believe it and how they can check: they did not choose this product and owe it no trust. When a sheet or an error in `lint/unseen.md` matters, add a state for it in `quality.json` so step 7's reader sees it.

6. **Push, fetch, check** (on a laptop, `local.mjs`: `recipe/ref/environment.md`). `copy.md` and the copy rules in `tells.md` must both be clear. Each finding names its fix. Notes never block: leave one when the label is right. The exit check still fails here, on the missing `reviews/reader.md`: that is step 7.

7. **Fresh reader.** Start a new agent with `recipe/prompts/reader.md` and the phone screenshots of every state, in order, and nothing else. Save its reply unedited as `reviews/reader.md`. Cut every word it lists as not needed. Fix every place where it guessed wrong about what a control does, by changing the control or its label, not by adding a sentence. When its last line names more than three screens, your new labels are guesses too: take fresh screenshots, start one more new reader the same way and save its reply as `reviews/reader-2.md`. Fix what it still gets wrong. There is no third reader: stage 6 judges what is left. When a reader lists as unneeded a word that an earlier reviewer asked for, the job that word did must still be done, by position, weight or a mark: say in `LOG.md` how.

## Exit check

`node tools/recipe/check.mjs apps/<dir> copy`

It runs `copy` and the copy rules of `tells` with blocking on, and looks for the reader's reply in `reviews/reader.md`, ending in its `Unneeded:` line, and for `reviews/reader-2.md` when the first reader was unsure on more than three screens.

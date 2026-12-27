# Stage 1: pitch

Time: 60 to 90 minutes. No code. You leave with one product worth building, chosen by a fresh reviewer from three, and a plan for the stack.

Before you start, read `recipe/prompts/owner.md` (what the owner said about earlier products) and the two tables in `recipe/ref/stack.md`, "Stack areas" and "Depth": a pitch has to name the part of the stack that makes it win.

## Steps

1. **Find three problems, in three different categories.** Rotate through: money, home, social, games, work, community, learning, making things, health, travel, local life, events, selling. Skip the category of each of the last two builds (the last column of the table in `docs/ideas.md`). For each problem, read what people say where they complain and copy 5 complaints in their own words with links.
   - Sources that open for a script: the tool's own support forum, Apple's review feed (`https://itunes.apple.com/us/rss/customerreviews/id=<app id>/sortBy=mostRecent/json`), Hacker News, Stack Exchange, Change.org, news articles that quote people. Many forums refuse scripts: when one does, try another instead of quoting a search result.
   - Open the page and find the quote in its text. A search summary is not a quote. Copy it exactly.
   - Two complaints may come from one page. A quote inside an article counts when the article names its source. Prefer the last five years. A feed's pages change as new reviews arrive, so give the review's id beside its link.
   - Keep the three sets in a scratch file until step 6 creates the folder, then save them as `apps/<dir>/complaints.md`.

2. **Write three pitches**, each at most 120 words counting the labels and the quote, each in a different shape from `docs/ideas.md` (prefer untried shapes; a retired shape is out):
   - Who sets it up: everyone it is for, as three quite different people or businesses, and the moment the problem hits. A pitch that fits one person or one business is out: find the general version, then compare it again with the ordinary tools, because the general version often has more rivals.
   - Today: what they do now, and where it fails, with one quoted complaint.
   - Product: what they do in their first minute here, in one sentence a person who has never heard of Polkadot understands.
   - Why this wins: the thing it does that a group chat, a spreadsheet or a normal web app cannot, and which part of the Polkadot stack makes that possible.
   - Return: the moment next week that brings them back.

3. **Have a fresh reviewer choose.** Start a new agent with `recipe/prompts/pitch-review.md`, the three pitches, `docs/ideas.md` and `recipe/prompts/owner.md`, nothing else. Keep its reply unedited. Build the one it ranks first with the verdict `build`, under the name the pitch used. If none gets `build`, go back to step 1 with its reasons. Two rounds at most, then take its best-ranked pitch and note the weakness in `LOG.md`. When step 6 creates the folder, save the replies as `reviews/pitch.md` and, for a second round, `reviews/pitch-2.md`.

4. **Plan the stack** for the chosen pitch. Open `recipe/ref/stack.md`. Pick at least four stack areas used deeply (one chain area, the app area, two of them on the same core flow) and at least two items from the depth menu. For each area write three lines: what the person can do because of it, which step of the core flow uses it, and what breaks or can be cheated if it is replaced by a server. You may add a feature to give an area real work only when one of the complaints asks for it. Then write what a stranger can still see on a public chain once the product hides what it can (the account, the time of each write, the size of each entry), because for some products that is the secret.

5. **Write the scenario.** One week with the product: three or more named people, what each does on which day, with real-sounding names, amounts and places. It is one example of many, and it covers at least two of the kinds of people or business the pitch names. Every name, amount, date and rule in it is something a new user can set. The sample the product opens on (stage 3) plays this scenario with the same names and numbers.

6. **Create the app.** Copy `starter/` to `apps/<YYYY-MM-DD>-<slug>/` and delete the copy's `README.md`: the guide stays at `starter/README.md`, and the app's own README is written in stage 7. Fill in `site.json`, including `category`, `originality` and `bar` (the stack areas, depth items and capabilities from step 4), and `polkadot-app-deploy.config.ts` (`recipe/ref/deploy.md` has the naming rules and the ids). Put the label in `name` in `package.json` and `package-lock.json`, and the product's name in the title in `index.html`. Make a placeholder icon with `python3 tools/make-icon.py apps/<dir>/icon.png "<hex color>"`, and replace it in stage 3 with one in the product's look, linked from `index.html`. Start `LOG.md` with the orient line and the pitch line. Add the product's row to `docs/ideas.md`, with its category; leave "Signature interaction" as "stage 2" until the direction is fused. Add the shape's row to the Shapes table as "Used once (<product>)" if it is not there, and take it out of "Shapes not tried yet" if it came from that list.

7. **Write `PRODUCT.md`**, at most 1,200 words (the check counts words, leaving out links and code blocks), with exactly these headings:

   | Heading | Holds |
   |---|---|
   | `## Person` | Everyone it is for, three different kinds by name, what each sets up, and the moment |
   | `## Problem` | What goes wrong, how often, 5 or more quoted complaints with links |
   | `## Today` | Two to four things people do now, and where each fails on the same task |
   | `## Why this wins` | The first minute here against the first minute there, and why it needs Polkadot |
   | `## Shape` | The shape, the three nearest earlier products, how this differs |
   | `## Scenario` | Step 5 |
   | `## Scope` | The core action. Three to six features, each traced to a complaint. What it will not do. How each weakness the pitch reviewer named is handled, one line each. What a stranger can still see on the chain. How long each thing the person relies on lasts (`recipe/ref/known-facts.md`: Bulletin keeps content about two weeks, and the test network can be reset): when the product is worth less once that is gone, the core flow hands the person a copy they keep, and no screen promises longer. The one number or fact that should be the largest thing on screen |
   | `## Stack` | Step 4, plus for each capability: package and call, permission needed, and what the product does without it |

   Research you did not use stays out. Nobody reads a longer file.

## Exit check

`node tools/recipe/check.mjs apps/<dir> pitch`

It checks: the eight headings; the word cap; 5 or more complaint links; `site.json` names a shape from `docs/ideas.md` that is not retired, three nearest products, four or more stack areas with a chain area and `app`, two or more depth items; `reviews/pitch.md` holds a `Verdict: build` line for this product; the `docs/ideas.md` row exists.

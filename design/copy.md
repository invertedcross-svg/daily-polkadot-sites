# Copy

How the products talk. Read this in stage 2, before you write the five voice lines, and again in stage 5. The limits are in `budgets.json` and `tools/quality/copy.mjs` counts them.

Earlier builds reached 460 words on a first screen and 4,100 across the interface. The cause was a recipe that asked for explanation. This one asks for none: the working product on the first screen is the explanation.

## Budgets

| What | Limit |
|---|---|
| The product's own words in the first phone viewport | 30 |
| The product's own words on any one screen | 140 |
| Height of a screen that is not mostly the person's data | 2.5 phone screens |
| Heading | 7 words |
| Button or link | 3 words; 4 when it names a thing |
| Sentence | 18 words |
| Sentences in one block of text | 2 |
| Blocks of text longer than one line, per screen | 4 |
| All of the product's own words, counted from source | 900 |
| Everything the chat worker says | 300 |
| App `README.md` | 350 |

"The product's own words" leaves out anything inside an element marked `data-content`: what people typed and the sample's rows.

## Rules

1. **Label, do not explain.** A screen that needs a paragraph has a layout problem. Fix the control, its label or its default, then delete the paragraph.
2. **Show an example instead of describing one.** The sample on the first screen does the work a tagline used to do.
3. **A heading names the thing or the action.** "Tonight's round", "Split the rent". No full stop, no clause after a comma, no promise.
4. **A button says what happens, verb first.** Put the amount or the object in it when there is one: "Pay $12", "Seal answers", "Send to Mira". "Continue", "Submit" and "Get started" say nothing.
5. **Numbers, names and times, not adjectives.** "Closes Friday 6 pm", not "closing soon". "3 of 5 have paid", not "almost there".
6. **One voice.** The five voice lines in `direction.json` belong to a person: a quiz host, a baker, a shift manager. Every string sounds like them.
7. **Say hard things plainly.** An error says what happened and what to do next in 16 words or fewer. No apology, no "Oops", no "Something went wrong".
8. **Chain words live on the review step only.** Before anything is signed, say in plain words what will happen, what it costs and whether it can be undone. "Paseo", "contract", "account" and "testnet" appear there and nowhere else. Where a chain term must appear, explain it in the same sentence: "Paseo, a public test network". The one other place is a screen made for a second person, where "how to check this yourself" may name the account and the contract, closed until asked for. A screen made for a second person, who has to check a claim, may name the account and the network once, behind a "how to check" control. A risk the person runs anywhere else (the test network can be reset, so their log can vanish) is said where it bites, in plain words with no chain word: "This is a test. Your log can be wiped: save a copy."
9. **Tell the truth about what people get.** A sample says it is a sample. Test money is called test money. When the product could not do something, it says so and says why. A button promises only what it does: "Ask Devon" sends to Devon. When the person has to carry a link there themselves, the button says "Copy a link for Devon". Two fresh readers in a row expected a message to be sent (22 Dec 2026).
   A total names what was counted. "Owed", "saved", "earned" and "missing" are conclusions: use one only where the product holds both sides of the sum. A log of lunches worked shows "7 h of lunches worked"; "3 h 30 missing" belongs to the screen that has checked a pay stub against it.
10. **Write once.** A line that appears on three screens is furniture. Say it where it matters.

## Style

American English. Sentence case everywhere, including buttons and headings. No em dashes: use a period, a comma or a colon. Curly quotes and apostrophes. Contractions are fine. No exclamation mark unless the voice lines have one. Numerals for all numbers. A real currency format with its symbol.

## Cut on sight

These are what a model adds when it has room. Each has a better place or no place.

| Cut | Do instead |
|---|---|
| A line under a heading that says the heading again | Nothing |
| Helper text under a field that repeats its label | A placeholder that is a real example |
| "How it works" in three steps | The sample, working |
| A tagline, a promise, a list of benefits | The app README |
| Small print under a button | Put the fact in the button or on the review step |
| A footer sign-off or a note about how the page was built | Nothing |
| "Nothing is saved until..." on every screen | Once, on the review step |
| Status words with no state behind them ("Live", "Secure", "Verified") | The real state, when there is one |

## The test

Read a screen's words aloud, in order, with the layout hidden. If it sounds like a person telling someone what is in front of them, it is done. If it sounds like a brochure, cut again.

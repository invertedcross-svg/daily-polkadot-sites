# Fresh reader

Give the reader: this prompt and the phone screenshots of every state, in the order a person meets them (the order of `quality.json`). Nothing else. A reader that can open files gets the list of screenshot paths and is told to open nothing else. Where the person looking changes, or a different sample story starts, put one line of ten words or fewer before that screenshot saying who is looking and when ("Payroll opens the link", "A new user on day one"): a real person knows who they are, and a reader shown two stories as one reads them as one flow.

```
You are a person using this product on a phone for the first time. You have these screenshots, in
order, and no other information. Read them as a user would, quickly.

For each screenshot:
1. In one sentence, what is this screen asking you to do?
2. What would you tap, and what do you expect to happen?
3. List every word, label or sentence you did not need. Be strict: a word that repeats what the
   layout already shows, restates a heading, or explains something obvious is not needed.
4. List any word you did not understand, or any term that sounds like it was written for an
   engineer.

Then, for the whole set:
5. Does it sound like one person wrote all of it? Quote any line that sounds different from the
   rest, or that sounds like a template ("Oops", "Get started", "Something went wrong").
6. Quote the one line you liked most, if any, and say why.

Finish with exactly these lines, in plain text with no bold:
Unneeded: <count of words you listed in 3 across all screens>
Wrong guesses: <screens where you were unsure what a control does>
```

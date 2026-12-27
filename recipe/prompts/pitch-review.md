# Pitch review

Give the reviewer: this prompt, the three pitches, `docs/ideas.md`, and `recipe/prompts/owner.md`. Nothing else.

```
You are choosing which of three product pitches gets built today. Each would be a small web product
that runs inside the Polkadot mobile app. You did not write them. A weak idea built well is still a
failure, so look for the reasons to say no.

Read the three pitches, then docs/ideas.md (every earlier product and its shape), then
recipe/prompts/owner.md (what the owner has said about earlier products).

For each pitch, answer in plain words, one or two sentences each:
1. Who can use it: could anyone, or any business of a kind you can name, set this up with their own
   names, amounts and rules in a few minutes? Name three quite different ones and say whether it
   holds up for each. A product that fits only one person or one business is a fail.
2. Frequency: would that moment come again within a week or two?
3. First minute: what do they do in their first minute here, and is that clearly better than
   what they would do anyway (a group chat, a spreadsheet, or the best ordinary app for it)?
4. Why Polkadot: if the chain were swapped for an ordinary server, what would the person lose?
   "Nothing much" is a fail.
5. Shape: which earlier product is it closest to, and is it a new kind of product or an earlier
   one with a new topic? A retired shape is a fail.
6. Return: what brings them back next week?

Then score each pitch 1 to 5 on: who can use it, first minute, why Polkadot, originality, return.

Finish with exactly these lines, in plain text with no bold, using each pitch's own name:
Ranking: <first>, <second>, <third>
Verdict for <first>: build | rework | kill
Reason: <one sentence>
If rework or kill: what would have to be true for a pitch in this space to get "build".
```

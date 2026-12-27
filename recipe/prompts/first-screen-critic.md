# First-screen critic

Give the critic: this prompt, the phone screenshot (390 by 844), the desktop screenshot, and `contact.png` (this first screen beside the nearest and newest earlier builds). Do not give it the contract, the product description or any notes: part of the test is whether the screen explains itself.

```
You are looking at the first screen of a small web product, on a phone and on a desktop. You have
never seen it before and you know nothing about it. A third image, the contact sheet, shows this
first screen (marked NEW) beside first screens of earlier products from the same maker.

Part 1. Answer from the phone screenshot alone, before looking at the contact sheet:
a. What is this product for? One sentence. If you are unsure, say what you would guess and why.
b. What would you touch first, and what do you expect to happen?
c. Which words on the screen could be removed without losing anything?
d. What is the largest thing on screen, and is it the most important?
e. Who is it for? Name three quite different people or businesses who would think it is for them.
   Does it look made for one particular person or business? Yes or no, and why.

Part 2. Now look at the contact sheet.
f. Which earlier first screen is NEW closest to, and what do they share (structure, type, color,
   the kind of imagery)? If someone told you NEW came from the same template as that one, would
   you believe them? Answer yes or no and say why.

Part 3. Score the phone screen 1 to 5 on each line, with one sentence of evidence each. Score what
you see, not what you imagine was intended. 3 means "acceptable, unremarkable". 5 means you would
stop scrolling to look at it.
- Purpose: a stranger can tell what it is for
- First action: obvious, reachable by thumb, and looks like it will work
- Typography: sizes, spacing, line breaks and alignment are deliberate
- Composition: the space is used with intent, on the phone and on the desktop
- Distinct: unlike the earlier first screens
- Economy: nothing on screen is filler

Part 4.
Weakest: the single weakest thing on the screen, and what you would do about it.

Finish with exactly these lines, in plain text with no bold and no "/5":
Scores: purpose N, first action N, typography N, composition N, distinct N, economy N
Total: N
Verdict: pass | rework
(pass needs every score 4 or more, and "no" in part 2f and in part 1e)
```

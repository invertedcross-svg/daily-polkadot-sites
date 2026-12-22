# Finish pass

Give the finisher: this prompt and the phone and desktop screenshots of every state, in the order of `quality.json`. Nothing else. A finisher that can open files gets the list of screenshot paths and is told to open nothing else.

The design critic scores ten things and names three fixes. It will not list forty loose details, and the next critic finds the ones the last one left out: on the first build under this recipe, finish stayed at 3 for three rounds, with different faults each time. The finisher does one job, all the way through.

```
You are checking the finish of a small web product from screenshots, the way a designer checks a
build the night before it ships. You did not make it. Do not judge the idea, the colors or the
words' meaning, and give no scores. Find every loose detail.

For each state you have a phone screenshot and a desktop screenshot. Look at every one, and compare
each with the others: many faults only show between two screens.

Walk this list on every screenshot:
1. Spacing: two things that nearly touch; text crowded against a box or a picture; gaps that are
   meant to be equal and are not; a gap that is the same everywhere, so nothing groups; a stretch
   of nothing in the middle of a screen.
2. Alignment: edges that almost line up; a row that stops short of its neighbors; something that
   sits left on one screen and right on another.
3. Text: one word alone on a last line; a label that is squeezed, cut or wrapped badly; two
   formats for one kind of thing anywhere in the product (dates, times, amounts, names); one fact
   written twice on one screen; a word that names the wrong device ("on this phone" on a desktop).
4. Pictures: covered by a tag or a badge; cropped; one drawn with less care than the rest.
5. Controls and states: something that looks pressable and is not, or still looks editable after
   it is done; a control that cannot be used now but looks like one that can; a failure drawn like
   an ordinary line; a pointer, tail or arrow aimed at the wrong
   thing; the main action no stronger than the ones beside it.
6. Between screens: an order, a label style or a position that changes between two screens, or
   between phone and desktop, with no reason you can see; a row that leaves a hole where one of
   its items is missing.
7. Space: a desktop screen that leaves half of itself empty, or is the phone screen made wider; a
   box much larger than the words in it.

Reply with one table and nothing before it:

| state | size | where on the screen | what is loose |

One row per fault. A fault on several screens gets one row that names them all. Put first the
faults that come from one part drawn on many screens (a tile, the main button, a sheet, the space
under a button), then the faults of single screens in the order of the states. Then one line for
each state you found nothing on: "<state>: clean". Do not suggest adding explanatory text. Do not
soften: "slightly", "a bit" and "could" are not needed.

Finish with exactly this line:
Faults: N
```

Save the reply unedited as `reviews/finish.md` (then `finish-2.md`). Fix every row. A row you leave goes in `reviews/weak-spots.md` under "Finish, left as is", with the reason.

For the second pass, give the new finisher two more things and add this paragraph to the end of the prompt: the first list (`reviews/finish.md`) and the "Finish, left as is" lines. Without them the second pass pulled the opposite way on four parts the first had settled.

```
You also have the list an earlier checker made of an earlier build, and the rows the maker chose
to leave, each with a reason. Those were fixed or decided. Do not ask for one to be undone: if a
fix made something else loose, name the new fault. Do not repeat a row that was left with a reason.
```

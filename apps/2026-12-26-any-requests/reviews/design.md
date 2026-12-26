# Design review: "Any requests?"

## Part 1

**a. What it is for (answered from the first screen alone).** A guest in a bar or lounge puts a few dollars on a song to move it up the live performer's request line, and gets the money back if it isn't played by 11 pm.

**b. Design idea.** The queue is a bus line drawn in the manner of hand-painted bus signs. Songs are stops on a red route, the current song hangs on a garlanded ribbon at the head of it, and the thing that matters (price, place, "Now") is painted as fat, shaded sign lettering.

**c. Closest earlier screen.** Last Bunch. Both put a giant dimensional price in the middle of the screen, a full-width block button under it, and quiet underlined links at the foot. Everything else differs: ground, lettering, drawing, the route and the list. Would I believe they came from one template? **No.**

**d. Critic rows found**

- **W26, same fact repeated.** "Not played by 11 pm? Money back." is on start. The same promise is a row in put-sheet ("If not by 11 pm / All of it is yours again") and a paragraph in how. The sheet is where it changes a decision, so that one earns its place; the set as a whole is repetitive.
- **L10, same gap between everything.** put-sheet on the phone. Seven label-and-answer pairs sit at one interval and one weight, so the price and the refund rule look no more important than the rest. open-sheet and wrong-sheet do the same with five.
- **W12, invented detail.** Mild. "The Alder Room" and the 10:02 pm and 9:51 pm times are made up, though start is labelled "Sample, no real money".

Considered and not marked:

- S35: the route changes the structure, so this is not an accent on a stock template.
- I04: the shaded numbers are sign lettering and carry the product's own output.
- I03: the garland is ornament, drawn with enough care, not a stand-in picture.
- S18 and C07: the green ground has a visible hue, and gold, red and blue argue with it.
- W07: "Any requests?" names the act.

M02 and X05 cannot be judged from screenshots.

## Part 2

- **Idea: 4.** The line is the interface, not decoration: start shows the jump as an arrow between two stops, and nina, nina-end and home reuse the same line. It drops out on songs, how, open-a-night and link-broken, where only the lettering is left. On moon-river-up and crowded the arrow also contradicts the words (see Finish).
- **Layout: 4.** The desktop is recomposed: the vertical route on the phone becomes a horizontal one on start-desktop, with song and action at left and the number at right. nina-phone puts the next song and "Start it" above the queue, which is right for someone at a piano. how-desktop and open-a-night-desktop leave the lower third or more empty.
- **Typography: 4.** There are two clear voices, painted lettering for the title and the one number that matters, and a sturdy sans for the rest. Prices align right on start-phone and songs-phone. Small faults: "you like." is left alone on a second line on home-desktop, and the sheet's labels and answers are close in size, so seven of them read as one block.
- **Color: 4.** Cream is text, gold is the action and your song, red is the route, and blue is money coming back (money-back-closed, undone, nina-end). Text is legible on the green. Gold is stretched on songs, where it marks any song with money on it, not yours.
- **Imagery and medium: 4.** The garland and ribbon have real highlights, overlaps and shadows, and the lettering does expressive work: filled "$7" becomes hollow "$7" once the money has moved (money-back-closed to money-is-back). The big "?" on home, nina-quiet-empty and link-broken-desktop is a weaker use, because it fills the number's slot without saying anything.
- **Motion: 4.** The core moment is designed. The button changes its label while it waits, the sheet leaves, the painted "$3" flies into the At Last row (1200 ms), and then the dashed row turns solid gold and the number becomes "2nd" (2000 ms). It answers the press and shows the consequence. The weak frame is 1200 ms: "$3" lands on top of "$9" as a smudge, while the old button still sits there looking ready to press.
- **Consistency: 4.** The guest screens, Nina's screens, the end of the night and the home page share one ribbon, one route, one button and one sheet. The plain pages (songs, how, link-broken) keep the lettering and color but lose the route and ribbon.
- **Economy: 3.** The main screens are lean, but put-sheet asks for seven rows of reading to spend $3. It has "It costs" twice, first "$3 in test money, no fee", then "Nothing". "It costs / Nothing" also pads wrong-sheet, nina-close-sheet and open-sheet, and the large "?" is a placeholder.
- **Distinct: 4.** No other screen on the contact sheet has painted lettering, a route or this green. The skeleton of one oversized figure, one full-width block button and underlined text links is shared with Last Bunch and Clocked On.
- **Finish: 3.** Three visible faults on or next to the core path:
  - put-sheet contradicts itself on cost.
  - put-declined-phone pushes "Not now" past the bottom of the sheet, so the button is cut through its lower edge.
  - moon-river-up says "Stays 1st" while an arrow carries the song from the end of the line to first; on desktop Moon River $14 sits after At Last $6. crowded does the same with "Stays 6th" and an arrow past Misty.

  No focus state appears in any picture, so that is unchecked.

## Part 3. Hard fails

None. The purpose is clear from the first screen, it has working controls, 1c is "no", and no screen is a different design. The closest call is "Not now" on put-declined-phone: the button is cut off but its label can still be read.

## Part 4. Three fixes, most valuable first

1. **put-sheet (and put-declined).** Delete the second "It costs / Nothing" row, which contradicts the first. Then cut the list to the rows that change the decision and set the refund row apart from the rest. Drop "It costs / Nothing" from wrong-sheet, nina-close-sheet and open-sheet as well.
2. **moon-river-up and crowded.** When the song keeps its place, remove the arrow and the second copy of the song at the end of the line. Mark the song where it already stands and let only its amount change. Keep the arrow for real moves, as on start.
3. **put-declined-phone.** Pin the two buttons to the bottom of the sheet and let the rows scroll above them, so "Not now" is whole when the error line appears.

Scores: idea 4, layout 4, typography 4, color 4, imagery 4, motion 4, consistency 4, economy 3, distinct 4, finish 3
Hard fails: none
Verdict: rework

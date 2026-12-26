# Design review: Any requests?

## Part 1

**a. What it is for (answered from start-phone and start-desktop, before opening anything else).**
It lets people in a bar or café put a few dollars on a song so it moves up the live pianist's queue, with the money returned if it isn't played by 11 pm; it is for the audience, on their phones.

**b. The design idea.**
The queue is a bus or tram route: songs are stops on one red line that runs out of a painted, scrolled destination sign (Buenos Aires bus-lettering style), and money moves your stop closer to the sign. "Money back" is a branch line leaving the route.

**c. Closest earlier screen.**
Last Bunch. Both put a big, solid, dimensional dollar figure in the middle of a flat saturated ground, with a full-width button, a one-line price promise and underlined text links. The structure that carries the screen here (sign, line, stops, branch) is not in Last Bunch, and neither is the lettering or the ornament.
One template? **No.**

**d. Rows from critic-rows.md found on the screens.**
- **W26, same fact repeated.** "Not played by 11 pm? Money back" is on start, again as the amber line in put-sheet, and again in how. The sheet repeat is justified because it changes the decision to pay. The weaker repeats are on start-desktop, where "At Last" is set three times (dashed preview, current stop, headline), and on home-desktop, where the giant "$1" repeats "put $1 or more" from the sentence beside it.
- **I03, near miss, not counted.** The flower and leaves are vector shapes, but they are drawn as one coherent ornament with highlights, weight and shadow, not clip-art geometry.
- **W12, not counted.** Nina, Walt, June and The Alder Room are invented, but the screens say "Sample, no real money".
- **K18, cannot tell.** "Copy the link" on nina-sign has no after-state among the pictures.
- I did not find the other rows. In particular: red, amber and blue argue with the green (S18), text on the green is cream and not muted gray (C07), and the rings on the line are positions, not status dots (K07).

## Part 2

- **Idea: 4.** The route does real work: the dashed stop and arrow on start preview the move, the "4 more" break on crowded compresses the line, and the refund branch disappears on ask-free, where there is nothing to refund. It is not carried everywhere: songs, how, open-a-night and link-broken have only the lettering, with no line and no sign.
- **Layout: 4.** The desktop is recomposed: the line turns horizontal, the stops sit on it, and song and amount take the two halves below (start-desktop, in-line-desktop). nina-phone puts the next song and a taller "Start it" above the queue, which is right for someone at a piano. how-desktop and open-a-night-desktop leave roughly the bottom third empty and read as unfinished next to these.
- **Typography: 4.** The chunky slanted slab with cream outline and red block shadow is a strong voice, and the plain grotesque under it is clear in names, prices and buttons. "2nd", "Now" and "$14" in the same lettering make the outcome the headline. Weak spots: the old-style zero makes "$0" on ask-free and nina-quiet-empty look like "$o", and the "+$3" in the dashed row is small and light for the figure that explains the total.
- **Color: 4.** Cream for reading, amber for yours and for action, red for the line, blue for money going back (money-back-closed, undone, nina-end), and the filled-versus-hollow figure shows money waiting versus money received. Amber is a little overloaded: preview, confirmed row, button and the promise in put-sheet are all amber. The unplayed stop is blue for Nina (nina-end) but amber for the guest (money-back-closed).
- **Imagery and medium: 4.** The scrolled ornament, folded ribbon and shadowed line look drawn by one hand and belong to a painted sign. The same ornament sits unchanged on every state, including the end of the night and nobody playing, so it stops saying anything after the first screen.
- **Motion: 4.** The $3 leaves the stepper, shrinks and lands in the song's row (1200 ms), then the dashed row fills solid and "2nd" stands where the amount was (2000 ms). That is a designed answer to the press. Three faults: between put-sheet and the 0 ms frame the sheet loses a button and drops 68 px, so the pressed button vanishes and the waiting label appears where "Not now" was; the row already reads $9 before the $3 lands; and at 1200 ms the middle of the screen is an empty hole. The climb past two songs is promised by the arrow but not seen in these frames.
- **Consistency: 4.** Guest, performer, closed, refunded and empty states share one skeleton, one button pair and one sheet. The side pages drop the sign and line, and nina-sign switches to centered text with a small button while other screens use left alignment and a full-width one.
- **Economy: 4.** Copy is short and factual: "Stays 6th", "Make it 2nd", "Take $7 back". Real filler is limited to the huge "$1" on home and the huge "?" on link-broken-desktop, neither of which tells the person anything new.
- **Distinct: 5.** Nothing on the contact sheet has this ground, lettering, ornament or a line as the page's skeleton. The kinship with Last Bunch is limited to a big price over a wide button.
- **Finish: 4.** Text and prices hold firm edges at 80 and 366 px on the phone, and declined, waiting, disabled, empty and crowded states are drawn. Faults: on songs-desktop the gap after the four paid songs pushes the first column about 20 px off the row grid of the other two; the list starts tight under the search field; and at the 844 px fold the last footer row of the first screen is sliced (600 ms frame). No focus state is shown in the pictures, so I could not judge focus.

## Part 3. Hard fails

- Purpose clear from the first screen: yes.
- Working control on the first screen: yes, the stepper and "Make it 2nd".
- 1c answered "yes": no.
- Unreadable text: none found. The dimmed text is behind open sheets.
- A screen that is a different design: none. songs, how, open-a-night and link-broken are plainer but keep the ground, lettering, faces and button.

None.

## Part 4. Three fixes

1. **The press in put-sheet (motion 0 to 2000 ms).** Keep the sheet its full height and let the pressed amber button itself become the waiting state, in place. After the sheet closes, keep the row at $6 until the $3 lands, then turn it to $9, move the At Last stop up the line past Piano Man and Dancing Queen, and let "2nd" grow in the space the amount leaves so there is no empty hole.
2. **songs, how and open-a-night.** Carry the red line onto these pages. On songs, make the four paid songs stops on the line in their own band, then start the alphabetical columns below on one shared row grid; this also fixes the 20 px stagger on desktop. On how-desktop and open-a-night-desktop, let the line use the empty lower third.
3. **home and link-broken-desktop.** Remove the giant "$1" and "?". On home, give that space to who is playing now, set as large as the amount is elsewhere; on link-broken, use the sign and a visibly broken line.

Scores: idea 4, layout 4, typography 4, color 4, imagery 4, motion 4, consistency 4, economy 4, distinct 5, finish 4
Hard fails: none
Verdict: pass

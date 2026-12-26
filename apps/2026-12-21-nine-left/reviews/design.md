# Design review: NEW ("Nine Left")

## Part 1

**a. What and who.** It is for people who prepay a yoga teacher for a pack of classes: it shows how many classes and how much money they have left, and one tap on arrival ("I'm here") pays the teacher for tonight. (Answered from 01-start-phone alone.)

**b. The idea.** Every prepaid class is an engraved wading bird. Your unspent ones crowd together on a pink half, the people in the room stand in rows on a green half, and turning up moves one bird from pink to green.

**c. Closest earlier screen.** Last Bunch. Both open on a huge "N left" on a flat strong color, count with rows of small repeated objects where the missing ones are dimmed, put a price on one full-width bar, and end in small underlined links to the other party's side. The faces, the pictures, the two-color split and the way the picture leads are all different. One template? **no**

**d. Rows from critic-rows.md**

Found:
- **W07, headline that fits any product:** "Still yours" on 28-empty (phone and desktop). It names neither object nor act, and this is the screen where a stranger arrives with no other context. The line under it does the work.
- **W26, same fact repeated:** 19-class-closed says $60 three times in one view ("$60 unspent", "Take $60 back", "Your $60"). Milder on 01-start, where $150 appears in the line under the headline and again as the link "Your $150".
- **W10, wry voice, one instance:** "Go away" as the main button on 25-time-away. It reads as an insult or a joke before it reads as "set my time off".

Looked for and not found: S18 (the pink argues with the green), S19, S27 (engraved cranes are not the usual yoga look), S35, C07 (the sheets are dark, but visibly plum with white text), C08, L10, K07, K16 (the bird rows carry a count and "room for 4"), K17, I03 (real etchings, credited on 30-birds), I04, I07, W12 (the data is marked "Sample").

Cannot be judged from stills: K18 ("Copy my link", the late buttons on 11-late-ask), M02, X05.

## Part 2

**Idea: 4.** The bird as a class you own is clear on 01, 03, 15-one-left (a single bird standing alone) and 17-pack (nine to count), and the teacher's 22 turns the same idea into a roll call with names. The bird vanishes on 23 to 27 and 29, where only the two colors carry it.

**Layout: 3.** 01, 06 and 22 on desktop are properly recomposed as a 2/3 and 1/3 split, not a stretched phone. But the split is kept when there is nothing to put in it: the green panel on 05-offline-desktop is completely blank, and on 15, 17, 19, 21, 26, 28, 29 and 31 desktop it holds a few lines at an edge or two and a large hole. 15, 19 and 21 have the same hole on the phone. On 17-pack the loudest thing after the figure is the button for leaving.

**Typography: 4.** The fat slab with a plain grotesque is a confident pair, and "Ten left", "7 here" and "$1,095 set aside" have real scale. Letters are set so tight that hairline seams show between them on 28 and 31 desktop, and the slab clogs at button size ("Yes, I'm in" on 02). "Set prices / for new packs" on 26-prices-phone is crammed into two lines in a bar built for one.

**Color: 4.** Pink for what is yours, green for the room, plum for the action: three colors, each with a job, and the teacher's 22 swaps the halves sensibly. Weak spots: the outline on disabled buttons is about 1.5:1 (12, 23, 28), input hints are about 3.7:1 (28, 29), and empty places are about 1.4:1 (01). On 03 the pink bird means "someone else is coming", exactly when pink has just meant "mine".

**Imagery and medium: 4.** Old etchings of cranes, a heron and a flamingo, tinted to the palette, are well chosen and specific, and the ghost flock for "none" (06, 16) is a good second state. White cut-out fringe shows on the crane's breast and tail at desktop size (15, 19), and the pile on 01 is too tangled to count as ten.

**Motion: 2.** In the filmstrip the button label changes ("Allow it in the app", "Say yes in the app", "Sending") up to 600 ms, then the 1200 ms frame is the finished screen, identical to 2000 ms. No frame shows a bird leaving the flock or landing in the room, so the one move the whole design promises is not there to see. It may happen between 600 and 1200 ms, but these frames do not show it. The end state also misleads: the pink bird shifts from place 8 to place 9, so the eye takes that one, which is someone else, as you.

**Consistency: 4.** The same split, bar, sheet and rules hold from 01 to 31, on both sizes. Small breaks: the teacher's 23 leads with green but 26 goes back to leading with pink, and "Start teaching" on 28 is a centered pink button beside left-set plum bars.

**Economy: 4.** Mostly labels, numbers and one action. The confirm sheets (02, 18, 20) are three rows and a button. Extra: the triple $60 on 19, the row of 12 empty places under "Ines is away" on 13, and the line on 25 that tells the teacher to call off two classes "yourself" instead of doing it.

**Distinct: 4.** Nothing else on the contact sheet looks like this pile of engraved birds. The structure under it (N left, a dimmed count, a priced bar, a link to the other side) is close to Last Bunch.

**Finish: 3.** The edges are not cared for as well as the middle:
- 17-pack-desktop is 830 px tall in an 800 px window, so the main button is cut at the fold. 18 shows it cut.
- The dollar sign on 26 and 29 runs into the line above it. On 26-prices-desktop it sits about a pixel from the tail of the g in "Yoga".
- 06, 07, 09, 10 and 16 on the phone are 4 px taller than the rest, so the page can slip and a green sliver shows under the sheets.
- "$15 went to Ines" (17), "$1,095 set aside" (22) and "Do you teach?" (28) are jammed right under the bar on the phone, with looser space elsewhere on the same screen.
- No focus state appears in the set, so that is unjudged.

## Part 3

- Could not say what it is for from the first screen: no
- First screen has no working control, or is a cover: no ("I'm here" is a button with a price)
- "Yes" in 1c: no
- Text you cannot read: no. The input hints and the 26/29 dollar sign are weak, but readable.
- A screen that is a different design: no

No hard fail. Three scores are under 4: layout, motion and finish.

## Part 4

1. **03-nine-left and the filmstrip: make the crossing visible, and make the right bird land.** Use the time between "Sending" and "You're in" to lift one bird out of the pink flock, carry it over the edge while it turns from plum to white, and set it down in the first empty place, with the headline changing as it leaves. Do not move the pink "coming" bird from its place. Keep a mark on the landed bird that no other bird has, so you can find yourself in the room.
2. **05, 15, 19, 21, 26, 28, 29, 31 desktop (and 15, 19, 21 phone): stop keeping a panel that has nothing in it.** On 05 let the pink and the ghost flock take the full width. On 15, 19 and 21 fill the green with the birds of the last class it already names. On 26 and 29 show the student's page itself at panel height, ghost flock and bar included. On 28 and 31 let "Do you teach?" fill its panel with its own white birds and set its button on the same base line as "Open".
3. **17-pack, 26-prices, 29-setup: fix the emphasis and the edges.** On 17 turn "Take $130 back" from the plum bar into an underlined link, which also brings the desktop screen inside the window, and let the nine birds grow into the space. On 26 and 29 open the gap between "Yoga with Ines" and the "$15 each" under it so the dollar sign clears it.

Scores: idea 4, layout 3, typography 4, color 4, imagery 4, motion 2, consistency 4, economy 4, distinct 4, finish 3
Hard fails: none
Verdict: rework

# Going Dutch: design review

## Part 1

**a. What it is for, and for whom (from 01-start-phone alone).**
A shop for sets of 3D models made with AI, where buyers split the maker's AI bill evenly and each new buyer lowers everyone's share. It is for people who need ready-made models for a game or a scene. The first half is on the screen. The audience is my inference from "24 matching 3D boats" and "Use it in anything".

**b. The design idea.**
A list of bills in which one row opens into a dark green slab, and the slab is a sum: the goods on top, then the price at display size with its working beside it ("$42 AI bill ÷ 15 people").

**c. Closest earlier screen.**
Last Bunch. Both have a small bold name top left and one underlined link top right, a colored pastel ground, a giant price as the main figure, and a full-width orange-coral button with dark text that repeats the price ("Take a bunch, $8.00" / "Get it for $2.80"). The build differs: NEW is an expandable list with a slab, a crowd of rendered objects, a list of names and detail rows. Last Bunch is a single poster with a modeled numeral.
One template? **no**

**d. Rows found from critic-rows.md.**
- **W26, same fact more than once.** 01-start (phone and desktop): $2.80 is the big figure and again in the button; $42 is beside the price and again in "The AI bill"; "14" is in the line under the button and again in "14 people in" directly below it. 08-later: 46¢ is in the "Collect 46¢" button and again in "46¢ has come back to you. Collect it above."
- Near miss, not counted: S18 (one hue family). Mint and dark green cover the interface, but the coral does argue with them and marks the main action.
- Near miss, not counted: I04 (glossy 3D objects). The models are the goods being sold.
- Cannot be judged from screenshots: X05 (tokens), M02 (content hidden until script runs), K18 (whether a claim is wired). S27, S35 and W10 also refer to a direction file I did not have; nothing on screen suggested them.

## Part 2

- **Idea: 4.** The open slab with price, bill and divisor returns in 01, 10, 12 and 18, and "Free / paid by 24" in 12 finishes the sum neatly. In 14 and 15 the slab is only a dark box.
- **Layout: 4.** 01-start-desktop is recomposed: picture left, sum and button right, details and names in two columns below, with an extra bill column in the list. 14-files-gone-desktop and 15-offline-desktop fall short, with phone-width content on the left and an empty right half.
- **Typography: 4.** One humanist sans with a real jump from 16 px text to the display price in 01, and clean right-aligned prices in 16. Small breaks to tidy: "20¢ / each" in 02-join-sheet-phone, "money" alone on a line in 19 on both sizes, and "Paid back by the / first" in 20-post-phone.
- **Color: 4.** Mint ground, dark green slab, coral for the main action, legible throughout. Two weak spots: the green trees sink into the green slab in 18-mine, and the placeholders in 20-post are the faintest text (I measured about 4.1:1).
- **Imagery and medium: 4.** The packed harbor in 01 and the striped stalls in 10 are lively, consistent and are the product itself. The row thumbnails are weaker: Road signs is sliced through signs at both sides, and Harbor boats turns to confetti at 68 px in 16-all-rows-phone.
- **Motion: 3.** The core moment shows a name being added, not a bill being split. From 0 to 600 ms only the button label changes. By 1200 ms the sheet is gone and "15 people in" and "$2.80 each so far" are already swapped, while the names slide sideways with "Mei" and "Rhea" cut off at the left and Noor's pill only a sliver. The big price is the same before and after, and the 20¢ going back to 14 people is never seen.
- **Consistency: 5.** The slab, coral button, hairline rows and rounded sheet carry through buying, errors, the maker's view and posting. 20-post reuses the slab for its summary and 21-empty for its pitch.
- **Economy: 4.** Labels are short and the sheet's rows ("Undo: No") are admirably blunt. The doubled figures in 01 and 08 could go, and "50¢ each so far" in 12-free is wrong for a bill that is finished.
- **Distinct: 4.** The slab-in-a-list, the rendered crowd and the mint ground match nothing else on the contact sheet. The giant price above a coral button with the price in it does echo Last Bunch.
- **Finish: 3.** In 14-files-gone-desktop the close mark floats near the middle of the slab (x about 617) instead of its right corner, where it sits on the other desktop slabs. In 22-link-broken-desktop the message starts at x 96 while everything else starts at 112. The names are clipped mid-slide at 1200 ms, thumbnails have hard cuts with no frame, and in 01-start-desktop row values sit about 1 px lower than their labels. No capture shows a focus state, so that is unjudged.

## Part 3

- Could not say what it is for: no.
- No working control, or a cover: no. "Get it for $2.80" is on the first screen.
- "Yes" in 1c: no.
- Text that cannot be read: no in the still screens. The clipped names at 1200 ms are in passing and are counted under motion and finish.
- A screen of a different design: no.

## Part 4: three fixes, most valuable first

1. **03-joined, the moment after paying (motion-joined 600 to 2000 ms).** Make the split the thing that moves. When the sheet closes, hold the line at "14 people in, $3.00 each so far", drop Noor's pill in, then roll 14 to 15 and $3.00 to $2.80 while the 14 other names lift one after another as their 20¢ goes back. End with one beat on the big $2.80. Reflow the names without a sideways slide, so none is cut at the left edge.
2. **14-files-gone-desktop and 15-offline-desktop, plus 22-link-broken-desktop.** Compose the slab for the wide screen. In 14, keep the boats on the left, faded, put "Gone" and its button in the right column, and return the close mark to the slab's right corner. In 15, set the message left and the button right, or shrink the slab to its content. In 22, move the message from x 96 to the 112 column edge.
3. **13-doubted.** The warning looks like any other note: same size, weight and place as "9 of the first 20 are in" in 10, under a full coral "Get it for $3.00". Move that line above the button in the bold weight, and drop the button to the outlined style, so the screen looks different at a glance when a third of the buyers object.

Scores: idea 4, layout 4, typography 4, color 4, imagery 4, motion 3, consistency 5, economy 4, distinct 4, finish 3
Hard fails: none
Verdict: rework

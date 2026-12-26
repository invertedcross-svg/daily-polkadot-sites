# Design review

## Part 1

**a. What it is for (from 01-start-phone alone).** For someone who has prepaid a pack of yoga classes: it shows how many classes and how much money they have left, and lets them check in to tonight's class, which pays the teacher for that one class.

**b. The design idea.** Every class you own is a wading bird cut from an old engraving, standing in a flock on your pink side; when you turn up, one bird leaves the flock and takes a place in the green room.

**c. Closest earlier screen.** Last Bunch. They share the "N left" headline at top left, a two-row picture counter with used or empty places in a tone of the ground, a large price action, and a text link to the seller's side at the foot. The rest differs: engraving against clay and flowers, two hard-edged color fields against one flat ground, a heavy slab against a rounded sans, a crowd as the main picture against a giant price. One template? **no.**

**d. Rows from critic-rows.md.**
- **W26 (same fact repeated), found, mild.** 20-back-sheet: $60 is in the sheet title "Take $60 back?", in the row "Back to you $60" and on the button "Take $60", with "$60 unspent" and "Take $60 back" behind it on desktop. The first row changes no decision. 17-pack: "If you leave, $130 back" is followed at once by the link "Leave, and take $130 back"; the green side has "$15 went to Ines" over one row that says "Dec 21, $15".
- **K16 (picture row with no label), looked at, not a hit where there is a count.** On 01, 03, 06, 14 and 22 the bird rows are labelled ("7 here, 1 coming", "room for 4"). On 13-teacher-away the twelve dark birds stand under "Ines is away" with no count, so there they are only pattern.
- S27, W10 and X05 depend on a direction file or on code that is not in the screenshots, and M02 on how the page loads. Not judged.
- No hit seen for S18, S19, S35, C07, C08, L10, K07, K17, K18, I03, I04, I07, W07, W12.

## Part 2

- **Idea: 4.** Ten birds on 01, nine with a visible hole on 03, one large bird on 15, ghosts on 16: the picture is the balance, not decoration. It lapses on 23, 24 and 25 (Dates), which have no bird, and on the desktop green panels of 15, 19, 21, 26, 28, 29 and 31, where a pale flock counts nothing.
- **Layout: 4.** The desktop is composed as two fields, yours and the room, and the sheet takes over the room side (02, 07) instead of floating. On 22 the fields swap for the teacher and the room gets the large side. Weak spots: 17-desktop leaves about 80% of the green panel blank under one row, 30-desktop does much the same, and 23 to 25 desktop part the form from its button by 280 px or more.
- **Typography: 4.** One heavy slab for the count and the action, one plain sans for everything else, with a big and confident jump in size (01, 22). Facts line up on a steady two-column grid (07, 17). Some subtitle breaks on phone are poor: "Check your connection. Your / classes are safe." (05), "Ask for / it again." (31). The notes on 24 and 25 desktop wrap well short of the column.
- **Color: 4.** Pink, green and aubergine only, and the pink bird in the green room on 03 is the best use of color in the set. Body text is clear everywhere I measured or looked. The roles slip on 26 and 29: "Students see" is shown on green, though the page students get (06) is pink. The outline of the inactive button is faint, about 1.5:1 on pink (12, 28), though its label is readable.
- **Imagery and medium: 4.** Real etchings, cut out and overlapped so ten birds read as one crowd (01, 08), and strong enough to hold a screen alone (15). They fit a standing-still practice without drawing yoga. White paper slivers remain along the crane's belly, breast plume and tail (15, 19), and the flamingos tangle in the legs of 01, so ten is hard to count.
- **Motion: 4.** The tap gives "Say yes in the app", then "Sending" by 600 ms. By 1200 ms the front crane has gone from the flock, its head just above the "You're in" band, with a gap waiting in the room; by 2000 ms it stands there in pink. That is the product's meaning acted out. The headline and "8 here" have already changed while the bird is still walking, which takes a little from the arrival. Judged from six stills, three of them identical.
- **Consistency: 4.** Same two fields, bar button, slab and fact table from 01 to 31, on both sides of the product. Small drift: the desktop right panel starts its text at 880 px on student screens and at 888 px on 22, 23 to 25 and 30.
- **Economy: 4.** Very few words, and most are facts with a number. The state sits in the button ("from 6:00 pm", "Full, you keep your class"), which saves a line on 12 to 14. Spare: the repeats on 20 and 17, and the second ghost flock on 21, 28 and 31 desktop.
- **Distinct: 4.** Nothing else on the contact sheet has this palette, engraved picture or two-field cut. The "N left" headline with a picture counter is close in thought to Last Bunch.
- **Finish: 4.** Edges, baselines and sheet seams are tidy, and declined, short of cash, full, away, offline and broken link are all drawn (04, 10, 14, 13, 05, 31). Loose ends: birds on 17-desktop start about 45 px in from the text margin; on 28 the inactive "Open" is an outlined box right under an outlined field and reads as a second field; the minus sits tight against "Classes in a pack" on 26-phone; the foot of 26-phone is a blank green block. No focus state is shown in the set, so that is unjudged.

## Part 3

Hard fails: none.
- Purpose is clear from the first screen: yes.
- Working control on the first screen: yes, "I'm here, $15 to Ines".
- 1c is "no".
- Unreadable text: none found. Text dimmed or cut behind an open sheet is not meant to be read.
- A screen from a different design: none. 23 to 25 are the plainest, but keep the fields, type and button.

## Part 4

1. **15, 19, 21, 26, 28, 29 and 31, desktop: make the pale flock on the green panel mean something, or take it out.** On 15 a ghost flock larger than the one real bird stands beside "One left" and drowns the best picture in the product. White-on-green also already means people in the room, and half-white means "coming" (01, 22). On 15 and 19 show the room of that last class, in the same bird grid as 01. On 21, 28 and 31, where the same ghost flock already stands on the pink, keep one flock.
2. **23, 24 and 25: bring the birds into Dates and close the form up.** Give each date its row of small birds in place of the bare "7 here", filled for people coming and dark for places. On 25 mark Jan 4 and Jan 7 in the list as the two classes that fall in the time away, with their "Call off" made prominent, so the note does not have to send the teacher looking. Put "Pick your days" at the day buttons, not under the steppers, and on desktop move the button up to the form.
3. **26 and 29: show the student's page as students see it.** Make "Students see, $15 each" a small copy of 06: pink ground, aubergine headline, ghost flock, "Buy ten $150". It fixes the color roles, makes the preview true, and fills the blank foot of 26-phone.

Scores: idea 4, layout 4, typography 4, color 4, imagery 4, motion 4, consistency 4, economy 4, distinct 4, finish 4
Hard fails: none
Verdict: pass

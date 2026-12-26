# Going Dutch: design review

## Part 1

a. (From 01-start-phone alone.) A shop where people making 3D games buy AI-made model packs by splitting the maker's AI bill, so the share falls as more people join.

b. A plain list of packs in which one row opens in place into a dark slab, where the pack's own low-poly renders crowd together above one huge price shown as a division ("$42 AI bill ÷ 15 people").

c. Closest to Last Bunch. They share a flat pastel ground, one oversized price as the hero, a full-width rounded coral button with dark text and the price in its label, and a "you pay less if it falls" idea. One template? no. Last Bunch is a single-object poster with a sculpted numeral. NEW is a list with an inline-opening card, detail rows and a roster of names.

d. Marks found:
- L10, same gap between sections: 01, 03, 06, 07, 08, 09, 10, 13, 17 and 18 on phone. "Copy the link" (or "End this set") sits about 10 px above a hairline identical to the detail-row hairlines, and the next pack starts straight below it. The open pack's details and the shop list read as one list. Desktop opens this gap and does not have the problem.
- W26, same fact repeated: 12-free, both sizes. "Free", "paid by 24", "The bill is paid, so it's free now." and "24 people in" say one thing four ways. Milder on 10, where $3.00 is the numeral, the button and the "each" figure.
- K17, everything in one row: borderline, desktop rows on 01, 16 and 22 (picture, title, people, bill, price). The bill is the fact too many, because it does not divide by the people beside it to give the price shown.
- Considered and not found: S18 (the coral does argue with the green and marks only the main action), C07 (the dark ground has a clear hue, and its secondary text measured about 9:1), I04 (the 3D objects are the goods being sold, matte and specific).
- Not judgeable from screenshots: M02, X05, whether K18 is wired, and the direction.json comparisons in S27 and W10.

## Part 2

- Idea: 4. The bill divided by people is the hero on 01, it holds when the state changes (08 "÷ 18 people", 12 "Free / paid by 24", 14 "Gone"), and the slab is always the open thing. The closed rows on 01 and 16 do not follow the same sum.
- Layout: 4. Desktop is recomposed: picture left, price and action right, details and roster in two columns (01), and form beside outcome (20). The right column runs empty under the names, badly so on 06 and 07 desktop.
- Typography: 4. One humanist sans with a decisive jump from 17 px text to the huge numeral; prices align right and the hierarchy is quick on 01 and 16. Weak spots: 07 sets 25 filenames as a paragraph that breaks inside names ("crab-/boat.glb", "tug-/red.glb"), and 02 phone leaves "name" alone on a line.
- Color: 4. Mint ground, dark green slab, coral for the one action; 13 drops the coral when buyers are being warned, which is a good use of it. Coral also carries the irreversible "End it" on 19 with the same cheer as "Download".
- Imagery and medium: 4. The harbor and the market stalls (01, 10) are crisp, varied, share one light, and are the actual product. Pines (18) is weaker: bare trunks stand through other trees and the group reads as tangled. The small versions lose much of the charm.
- Motion: 4. After the wait, "+20¢" sweeps through the earlier buyers' names while the share counts down (1200 ms, 2000 ms). That is the right moment and it shows where the money went. Its execution is rough: the chips butt into one lumpy band, "+20¢" nearly touches the edges of Bo's chip, and names and amounts print over each other in the fade (Rhea, Sven).
- Consistency: 5. Sheets, errors, empty, offline, maker and posting screens (02, 04, 14, 15, 18, 20, 21) use the same slab, rules, button and type.
- Economy: 4. Mostly labels and figures, and the pay sheet (02) is a tight set of facts. Extra: the four-way "free" on 12 and the large dead "Nothing to get" button under "Gone" on 14.
- Distinct: 4. The mint list with an opened slab and a crowd of low-poly goods is its own thing on the sheet. The coral price button and giant price are near relatives of Last Bunch.
- Finish: 3. The most repeated element is flawed: the row thumbnails cut their pictures with a hard vertical edge 4 px inside a rounded tile, so half signs and sliced boats float in the frame (01, 16, 22, both sizes). Add the colliding chips in the core moment, the button edge that shifts from x=759 (01) to x=753 (14, 15, 21) on desktop, and the phone link jammed against the next pack. States are well covered, but no capture shows keyboard focus, so focus is unjudged.

## Part 3

None of the hard fails applies. The purpose is clear from 01, "Download for $2.80" works as the first control, 1c is "no", and later screens are the same design. The overprinted names at 2000 ms are a passing fade, not a resting state, so they are counted under motion and finish and not as unreadable text.

## Part 4

1. Row thumbnails, 01, 16 and 22 (they recur wherever the list shows), both sizes. Remove the 4 px inset so the picture bleeds to the rounded edge, and give each pack its own small crop of two or three whole objects (one tug and one sailboat, three signs, two stalls), not the full crowd shrunk and sliced.
2. The join moment, motion 1200 and 2000 ms (leading to 03). Keep at least 6 px between chips and equal side padding on every chip, "Bo" included. Swap the text cleanly, with the amount gone before the name returns, so "+20¢" never prints over "Rhea".
3. Closed rows, 01, 16 and 22. Make the figures agree with the sum the slab teaches: "9 people", "$60 AI bill" and "$3.00" do not divide, nor do "2 people", "$8" and "$2.00". Replace the count with the one that does, such as "9 of 20 in", and drop the separate bill column on desktop.

Scores: idea 4, layout 4, typography 4, color 4, imagery 4, motion 4, consistency 5, economy 4, distinct 4, finish 3
Hard fails: none
Verdict: rework

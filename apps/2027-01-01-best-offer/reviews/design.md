# Design review: Best Offer

## Part 1

**a. What and who.** It sells one second-hand thing by sealed offers: everyone puts money in, nobody sees the amounts until Sunday at 6 pm, and the best offer gets it. It is for people buying from a small local seller, and for that seller.

**b. The idea.** Every offer is a colored strip with its amount blacked out, stacked behind a large cut-out of the thing for sale. When the time comes, the black bars lift and the best offer turns the strip black.

**c. Closest earlier screen.** Any Requests. Both have a ranked list of amounts with yours in it, a minus/plus price control, and one wide action below. Clocked On is the nearest in surface (white, heavy black type, black rules, one loud color). One template? **No.** The blacked-out strips, the full-width name and the object crossing the layout are not in the earlier screens.

**d. Critic rows.**

Found:
- **K16 (partly), unlabeled graphic.** Pale empty strips say nothing about what they count. quiet-closed and link-broken show eight of them as the main picture. photo, chair-off and the armchair screens show two to five.
- **W26 (mild), same fact twice.** On open, lost, won and sold, the winner's name and amount are in the last strip and again directly below it, most noticeably on the phone. The large figure earns its place. The repeat is only slightly redundant.

Not found: S18, S19, S27, S35, C07, C08, L10, K07, K17, I03, I04, W07, W10. On C08, the tint belongs to the item, not to a status. On W12, the names, times and address are invented, but start, sealed and photo say "Not a real sale".

Cannot be judged from stills: K18, M02, X05, and how the cut-outs are made (I07). They look like real photo cut-outs.

## Part 2

- **Idea: 5.** The blacked-out amount explains the rule without words on start, becomes a giant blocked figure on clock-slow, and lifts on open. The same strips become the form rows on new.
- **Layout: 4.** start-desktop is recomposed: the name runs the full width, the guitar splits it, and the controls get their own column. new-desktop is weaker. "Another photo" sits alone in the bottom left corner, far from the photo, with a large dead area above it.
- **Typography: 4.** The narrow slab gives the names and figures real character, and $255 and $310 are excellent. Against it: "Your offer is in" breaks over three lines on sealed-desktop, and the neck hides the arm of the last "r" on start-phone. On chair-off-desktop the chair covers parts of both words, though "Paris chair" can still be read.
- **Color: 5.** One color per item (lime, yellow, blue, pink), and black for the action and the winner. It carries from stall to item to result. Small text is legible on every ground, including the placeholders on new-empty.
- **Imagery and medium: 4.** The guitar, horn and armchair are strong, specific photos that do structural work. The bike is an uncut rectangle, so photo loses the overlap that makes the others special. home-phone crops the guitar to its neck, and quiet-closed has no picture.
- **Motion: 4.** The covers lift one at a time and out of order (300 and 600 ms), which builds suspense and comes straight from the idea. The ending is weaker. The big covered figure seen at 0 ms is gone by 150 ms, replaced by a small "Opening", and by 1200 ms $310 is simply there. The re-sort from times to names falls between frames, so I could not judge it.
- **Consistency: 5.** seal, the armchair disputes, chair-off and link-broken keep the same strips, type, black action bar and column positions.
- **Economy: 4.** Labels are short and useful, and the seal sheet answers the money questions in five rows. The eight blank strips on quiet-closed and link-broken are the one real filler.
- **Distinct: 5.** Nothing else on the contact sheet has an object this large crossing the type and the data, or this blacked-out device. The stepper is the only familiar part.
- **Finish: 3.** Visible slips on important screens:
  - won lists "You" twice, at $255 and at $310, in a product where each person makes one offer. sold, the seller's own view, also lists "You" as a $255 bidder.
  - On new and new-empty, the two dollar values stop about 11 px short (phone) and 14 px short (desktop) of the right edge that every other value keeps.
  - On the phone, the two-line text on won, armchair-noone, armchair-missed and clock-slow sits almost on the colored rule. One-line versions have generous space.
  - No focus or pressed state is shown, so those are unjudged.

## Part 3

Hard fails: none. The purpose is clear from the first screen, the price control and the action are on it, 1c is "no", the text can be read, and no screen belongs to another design.

## Part 4

1. **won and sold: correct who is in the list.** On won, only the $310 strip should say "You"; the $255 strip needs another bidder's name. On sold, no strip should say "You". This is the payoff screen, and it currently contradicts the one-offer rule.
2. **new, and the black result panel on phones: fix the edges.** Move the $60 and $200 values (and the empty "$") to the same right edge as the other values. Let the panel on won, armchair-noone, armchair-missed and clock-slow grow with its text, so two lines get the same space above the rule as one line does on open.
3. **The opening moment: keep the big covered figure and lift it last.** Leave the large blocked amount from clock-slow in place while the small bars lift, then uncover $310 as the final beat, in place of the small "Opening".

Scores: idea 5, layout 4, typography 4, color 5, imagery 4, motion 4, consistency 5, economy 4, distinct 5, finish 3
Hard fails: none
Verdict: rework

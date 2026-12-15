# Room Draw: product and design research

Research date: 2026-12-15. Every claim carries its URL. Quotes are short excerpts; names and usernames are stripped. "Stored copy" means the fetch tool served a cached copy of the page, not a live read.

Product in one line: housemates or trip-mates privately value every room (values sum to the total rent), bids stay sealed until all are in, a maximin envy-free algorithm assigns rooms and prices, and everyone confirms.

---

## A. Product research

### A1. Job stories

1. **Housemates, new lease.** When we have signed for a 3-bed where one room has the en-suite and one is a box room, I want each of us to say privately what each room is worth to us, so we can settle rooms and rent before move-in without anyone arguing for a discount out loud.
   (Evidence: "Why should I pay more just because you guys want to pay less?", https://forums.penny-arcade.com/discussion/115892/splitting-rent-between-rooms-people)
2. **The quieter housemate.** When the loudest person in the flat usually gets their way, I want my numbers to count exactly as much as theirs and to stay hidden until everyone has entered theirs, so I am not anchored or pressured.
   (Evidence: in a lab study, high-power participants rated discussion outcomes as fairer than algorithmic ones, while low-power participants saw little difference, https://minlee.ischool.utexas.edu/materials/Publication/2017-CSCW-AlgorithmicMediation_Fairness.pdf)
3. **Trip organiser.** When I am booking a villa for eight friends with a master suite, two doubles and a bunk room, I want to send one link and see who has still to bid, without seeing anyone's numbers, so I can close the booking without being accused of grabbing the best room.
   (Evidence: "planner priority breeds quiet resentment", https://www.avantstay.com/blog/how-to-assign-bedrooms-vacation-rental-without-drama/)
4. **The single friend on a couples' trip.** When couples assume they get the bedrooms because they are couples, I want the price of each room to follow what people say it is worth, so I am not paying an equal share for the couch.
   (Evidence: "isn't it a bit unfair to assume that single friends, like you, are just fine with the couch?", https://www.aol.com/articles/splitting-vacation-rental-evenly-friends-231548426.html)
5. **Month ten.** When the result comes out, I want to see in plain words why I would not swap with anyone at their price, and to sign it alongside everyone else, so that nobody reopens the deal ten months in.
   (Evidence: "One roomie is not happy after 10 months, suddenly.", https://forums.penny-arcade.com/discussion/115892/splitting-rent-between-rooms-people)

A sixth story worth supporting: **budget cap.** When I can't pay more than a fixed amount, I want to say so, so the algorithm doesn't give me a room I can't afford. A real Spliddit user complaint motivated the research on this (see A4).

### A2. Alternatives people use today

| Alternative | What it is | Status / notes | Source |
|---|---|---|---|
| **Spliddit "Share Rent"** | Free CMU/Procaccia site. The organiser enters roommates, bedrooms and monthly rent; each person gets a link and enters how much they would pay for each room; the maximin envy-free algorithm assigns rooms and rents. | **Could not confirm it is up.** This environment's network policy refused spliddit.org, and the fetch tool reported its robots.txt unreachable. The fetch tool served stored copies of www.spliddit.org and /apps/rent, so the copy is real but its date is unknown. | https://www.spliddit.org/apps/rent (stored copy), https://www.spliddit.org/ (stored copy) |
| **NYT "Divide Your Rent Fairly" (28 Apr 2014)** | Implements Francis Su's Sperner's-lemma protocol. It repeatedly asks each person which room they would pick at the current prices. | Su's own Java applet "is no longer viewable with current browsers"; his page sends users to the NYT version. | https://math.hmc.edu/su/fairdivision/, https://procaccia.info/spliddit-in-the-new-york-times/, https://en.wikipedia.org/wiki/Rental_harmony |
| **Square-footage calculators** (Omni, SplitTheRent.org, Domino's method) | Room rent = total × room area / total bedroom area, sometimes with amenity premiums of 2–5% each. | Only measures area, not what each person values. | https://www.omnicalculator.com/finance/rent-split, https://www.domino.com/content/how-to-calculate-rent/, https://marketplace.org/2011/03/08/splittherentorg-every-renters-dream-come-true |
| **Splitwise** | Expense ledger. A cost can be split unequally "By exact amounts", "By percentage", "By shares" or "By adjustment". | Records a split once it is decided; it doesn't decide who gets which room. Free tier now limits expenses per day. | https://kb.splitwise.com/balances-and-expenses/what-are-different-ways-i-can-split-an-expense |
| **Drawing straws, first-come, rotation, seniority, organiser's pick** | Common for group trips. | AvantStay lists them all and the resentment each one causes. | https://www.avantstay.com/blog/how-to-assign-bedrooms-vacation-rental-without-drama/ |
| **The group chat / discussion** | The default. | In the lab, discussion outcomes were rated fairer than Spliddit's (M=6 vs 4.76 own; 6 vs 4 group), but power dynamics shaped them. | https://minlee.ischool.utexas.edu/materials/Publication/2017-CSCW-AlgorithmicMediation_Fairness.pdf |
| Newer calculators (e.g. "Rent Split Calculator", Product Hunt, Oct 2025) | "Stop Splitting Rent Equally. Start Splitting it Fairly." | 6 upvotes and no comments: a crowded, low-traction space. | https://www.producthunt.com/products/rent-split-calculator/launches |

#### Teardown 1: Spliddit Share Rent
- **Steps to a result:** (1) The organiser enters "a list of roommates, a list of bedrooms, and the monthly rent". (2) "We then send everyone a link where they specify how much they would pay to live in each bedroom." (3) Each person splits the total rent across the rooms; per a 2015 CMU article, renters "move sliders" and "the amounts must total the full rent". (4) Rooms and rents are assigned. Sources: https://www.spliddit.org/apps/rent (stored copy), https://www.cs.cmu.edu/link/getting-your-fair-share
- **Effortless:** one link per person; no account; input is a single list of numbers. The algorithm is polynomial-time and envy-free, and since April 2015 it is maximin (https://people.cs.umass.edu/~yzick/papers/rent.ec16.pdf).
- **Where it fails:**
  - *Privacy is trust-based.* The rent page has no privacy text (stored copy above). The paper says only that "each user enters values for rooms separately, without seeing the information submitted by other users" (rent.ec16.pdf, §7). The server sees everything.
  - *Explanations cover guarantees, not this result.* The authors write "we do not attempt to explain the algorithm itself, only its fairness guarantees" and "most users do not know how the algorithm works" (rent.ec16.pdf, §7). Lab participants "found it hard to understand outcomes that differed from their expectations" (Lee & Baykal 2017, PDF above).
  - *No budgets.* "I was assigned an option that was too expensive for me, so it did not help." (Spliddit user, quoted in https://procaccia.info/wp-content/uploads/2020/03/rent-budget.pdf)
  - *No closure step.* There is no shared, signed acceptance; adoption was the open question from the start: "If 50 or 60 percent of the users actually use the solution we provide, I see that as a big win." (https://www.cmu.edu/news/stories/archives/2014/november/november4_spliddit.html)
  - *Ageing academic infrastructure.* We could not confirm the site is up, and the sibling tool (Su's applet) is already dead.

#### Teardown 2: NYT / Su calculator
- **Steps:** Enter people and rent. The tool then "repeatedly queries each housemate on which room he or she would prefer" at proposed prices (https://www.sciencenews.org/article/fair-deal-housemates). Su's original question: "If the rent were to be divided according to this pricing scheme, which room would you choose?" (https://www.cs.toronto.edu/~nisarg/teaching/2556s19/papers/rent.pdf)
- **Effortless:** each question is a simple choice ("which room?"), with no numbers to invent, which is the best-loved idea in this space.
- **Fails:** It needs everyone in the same room (one device, in turn). It takes "many iterations" to reach an approximate solution (Science News). It can produce negative rent (Science News; Wikipedia). There are no sealed bids, and everyone watches.

#### Teardown 3: Square-footage / amenity calculators
- **Steps:** Total rent, number of bedrooms, area of each, people per room → shares (https://www.omnicalculator.com/finance/rent-split).
- **Effortless:** about 30 seconds, objective-looking, needs no agreement on values.
- **Fails:** It ignores the en-suite, light and noise unless someone invents premiums ("no more than 2 to 5 percent of the total rent" per feature, https://www.domino.com/content/how-to-calculate-rent/), and that invention is the same argument in a new place. It assigns prices, not rooms.

#### Teardown 4: Splitwise unequal split
- **Steps:** "Add expense" → amount → tap "equally" in the sentence "Paid by [you] and split [equally]" → choose exact amounts, percentage, shares or adjustment (https://kb.splitwise.com/balances-and-expenses/what-are-different-ways-i-can-split-an-expense).
- **Effortless:** the sentence-as-control pattern; four mental models for an unequal split.
- **Fails:** It records a split but doesn't help anyone decide it. The free tier is now capped ("Can't add more than 2 expenses a day.", https://au.trustpilot.com/review/splitwise.com). A rounding complaint: "the amount I owe is not deterministic" (https://splitwise.uservoice.com/forums/162446-general/suggestions/33733765--bug-splitting-expense-by-shares-calculation-isn).

### A3. Complaint mining (19 items)

**Note on sources:** the brief asked for Reddit, but this environment's search refused reddit.com outright (HTTP 400 on every reddit-scoped query), so no Reddit thread was read. The quotes below come from equivalent public forums (Penny Arcade, Straight Dope, Fodor's, Well-Trained Mind, HN, Product Hunt), AITA re-posts on news sites, app-store and Trustpilot reviews, and participant quotes in published studies. Usernames are removed.

| # | Excerpt | Context | Tag | URL |
|---|---|---|---|---|
| 1 | "One roomie is not happy after 10 months, suddenly." | Housemates, uneven rooms | trust | https://forums.penny-arcade.com/discussion/115892/splitting-rent-between-rooms-people |
| 2 | "The last thing you want is one person feeling resentful after a month or two for how much they're paying." | Same thread | social friction | same |
| 3 | "Why should I pay more just because you guys want to pay less?" | Same thread | social friction | same |
| 4 | "To split it 4 ways is just trying to screw the single person." | Couples plus a single, vacation house | social friction | https://boards.straightdope.com/t/dividing-up-a-vacation-rental-with-friends/669638 |
| 5 | "automatically get assigned the twin/crappiest bedroom" | Same thread | social friction | same |
| 6 | "we rushed into this a bit too fast and should've discussed what's what first" | Same thread | missing (no process) | same |
| 7 | "isn't it a bit unfair to assume that single friends, like you, are just fine with the couch?" | Even split, couples took bedrooms | social friction | https://www.aol.com/articles/splitting-vacation-rental-evenly-friends-231548426.html |
| 8 | "If you all pay per bedroom, and draw straws to choose rooms, the single could win the master bedroom." | Group house in Europe | confusing (rules fail) | https://www.fodors.com/community/europe/renting-a-house-and-sharing-costs-900200/ |
| 9 | "It is much (MUCH) easier to divide the cost per person evenly." | Same thread: effort pushes people back to equal splits | missing | same |
| 10 | "Per room. Not fair to penalize couples." vs. "Per person because when DH & I rent a place alone, we choose to stay in the same room." | 12-person trip; no agreed rule | social friction | https://forums.welltrainedmind.com/topic/734331-how-would-you-divide-this |
| 11 | "The others are more than welcome to use the master if they pay what my GF and I do." | Yearly cabin trip; seniority claim on the master | social friction | https://www.someecards.com/lifestyle/aita/refusing-to-give-up-master-bedroom-to-friends-boyfriend |
| 12 | "I was assigned an option that was too expensive for me, so it did not help." | Spliddit user, Dec 2016 | missing (budget) | https://procaccia.info/wp-content/uploads/2020/03/rent-budget.pdf |
| 13 | The split "feels random and a little contentious" | Product Hunt comment on Spliddit | social friction | https://www.producthunt.com/posts/spliddit |
| 14 | "the arguments get really awkward unless you're using some type of "unbiased" tool." | HN, 2014 rent-division story | social friction | https://news.ycombinator.com/item?id=7668030 |
| 15 | "When you have huge discrepancies in bedroom size and people on different budgets" | Same HN thread | missing | same |
| 16 | "I mean it's nice that I got more I guess, but it's also not fair." | Lab participant after a Spliddit division | trust | https://minlee.ischool.utexas.edu/materials/Publication/2017-CSCW-AlgorithmicMediation_Fairness.pdf |
| 17 | "Just you put in whatever input you put in, and it just bam bam bam bam, doles it out and that's just how it goes." | Same study: no room for compromise | trust / confusing | same |
| 18 | "Can't add more than 2 expenses a day." / "£40 a year with only an annual subscription is overkill" | Splitwise reviews | cost | https://au.trustpilot.com/review/splitwise.com |
| 19 | "the amount I owe is not deterministic" | Splitwise share-rounding bug report | bug | https://splitwise.uservoice.com/forums/162446-general/suggestions/33733765--bug-splitting-expense-by-shares-calculation-isn |

Also seen: "items could be split by a custom % instead of only 50/50 or 100/0" (Splitwise App Store review, missing, https://apps.apple.com/us/app/splitwise/id458023433).

**Patterns.** (a) Most of the pain is social, not arithmetic: who gets to set the rule, couples vs singles, seniority. (b) Resentment arrives late, so the product needs a durable record that everyone agreed (#1, #2, #11). (c) Budgets are real and missing (#12, #15). (d) Algorithmic results without voice feel imposed (#16, #17).

### A4. Academic grounding

- **Su 1999, "Rental Harmony: Sperner's Lemma in Fair Division"**, *American Mathematical Monthly* 106:930–942. Assumes "Miserly tenants: Each person always prefers a free room (one that costs no rent) to a non-free room." Result: "there exists a partition of the rent so that each person prefers a different room." Procedure question: "If the rent were to be divided according to this pricing scheme, which room would you choose?" https://www.cs.toronto.edu/~nisarg/teaching/2556s19/papers/rent.pdf. The protocol converges to an envy-free allocation (approximate at any finite step); https://en.wikipedia.org/wiki/Rental_harmony
- **Gal, Mash, Procaccia, Zick, "Which is the fairest (rent division) of them all?"** (EC 2016; JACM 2017; IJCAI 2017 sister-track summary).
  - Definition: maximin "maximizes the minimum utility of any player subject to envy freeness" (https://www.ijcai.org/Proceedings/2017/0678.pdf). Utility is value minus price; each player's values sum to the total rent (https://people.cs.umass.edu/~yzick/papers/rent.ec16.pdf, §1).
  - Theorem 4.1: "If p* is a maximin vector of prices, then it is also equitable." The maximin solution has "a unique vector of utilities" (citing Alkan et al. 1991). Via the Second Welfare Theorem, maximin prices work with any welfare-maximising assignment (rent.ec16.pdf, pp. 73–74).
  - "Such a solution can be computed in polynomial time" (welfare-maximising assignment, then an LP over envy-free prices) (rent.ec16.pdf, p. 67; IJCAI summary).
  - Negative prices: the deployed algorithm first tries non-negative prices; "real-world instances where negative prices actually help are extremely rare" (rent.ec16.pdf, fn. 3).
  - User study: 344 Spliddit users invited, 46 (13%) took part, paid $10. Within-subject comparison of maximin vs an arbitrary envy-free solution on their own instance, with others' values perturbed for privacy. 1–5 scale. "In all cases, the maximin solution is rated significantly higher than the envy-free solution for both questions, passing a Wilcoxon signed-rank test with p < 0.04." Approximate means (read from Fig. 4): own outcome 3.19 → 4.27, others' outcome 2.82 → 4.15 (rent.ec16.pdf, §6).
  - Usage: "more than 60,000 users … 13,277 rent division instances (as of February 19, 2016)" (rent.ec16.pdf, §1.1). Maximin was deployed in April 2015.
  - Strategy: "envy freeness is inherently incompatible with incentive compatibility"; the authors argue strategic behaviour "does not play a significant role in practice" (rent.ec16.pdf, §7). Wikipedia: "there is no deterministic strategyproof protocol that always returns an envy-free allocation."
- **Procaccia, Velez, Yu, "Fair Rent Division on a Budget"** (AAAI 2018). With budgets, an envy-free and affordable price vector may not exist. They give a polynomial-time algorithm that "determines whether there exist envy-free allocations that satisfy the budget constraints, and, if so, computes one" maximin under budgets, with unique utilities. https://procaccia.info/wp-content/uploads/2020/03/rent-budget.pdf, https://ojs.aaai.org/index.php/AAAI/article/view/11465
- **Lee & Baykal, CSCW 2017** (algorithmic mediation vs discussion; Spliddit used in the lab). Study 1: 55 participants in groups of 2–5; "30% of the participants rated their own outcome 4 or less (out of 7)". Study 2: 103 participants; discussion rated fairer (own 6 vs 4.76, p<.001; group 6 vs 4, p<.0001). Interpersonal power moderated group-fairness ratings. Participants valued the algorithm for awkward cases: "nobody would wanna say someone did less work than another person". They also valued the sense of consent: "I think it was fair, because I volunteered for it". https://minlee.ischool.utexas.edu/materials/Publication/2017-CSCW-AlgorithmicMediation_Fairness.pdf
- **Lee, Jain, Cha, Ojha, Kusbit, CSCW 2019, "Procedural Justice in Algorithmic Fairness"** (Spliddit's goods algorithm, 71 people in 23 groups). "standards clarity alone did not increase perceived fairness"; outcome explanation had mixed effects; "outcome control universally improved perceived fairness". Only 22% of groups changed the result, yet all rated it fairer after being allowed to. https://minlee.ischool.utexas.edu/materials/Publication/2019-CSCW-Al_ProceduralFairness.pdf
- **Binns et al., CHI 2018.** "there may be no 'best' approach to explaining algorithmic decisions"; explanation style mattered mainly when people saw several styles. https://arxiv.org/abs/1801.10408v1
- **Epistemic vs counterfactual fairness (2022).** Allocations that hide a little information were perceived as fairer than EF1 variants, at a higher cognitive cost. This suggests that what is shown changes perceived envy. https://arxiv.org/pdf/2212.04574

### A5. Positioning draft

> **Room Draw: the sealed room ballot.** For housemates and group trips with rooms that aren't equal. Everyone privately says what each room is worth to them. Nobody, not even the organiser, can see or change a bid until the last one is in. Then the maths (the same maximin rule Spliddit uses) gives everyone a room at a price where nobody would rather swap. Everyone signs, and that settles it.

**The 3 strongest reasons a no-server, sealed, signed version beats Spliddit (with honest caveats):**

1. **The seal can be checked, not just trusted.** Each bid is committed as a hash first and revealed only when all commitments exist, so neither the organiser nor any server can peek or tweak a bid. Spliddit and Doodle-style "hidden" modes still let the operator or organiser see everything. Doodle's hidden poll says participants "will remain anonymous to one another, but will be visible to the group poll organizer" (https://help.doodle.com/en/articles/9457346-how-do-i-set-a-deadline-limit-participants-send-automatic-reminders-or-make-my-group-poll-hidden). This speaks directly to the power and anchoring problem in Lee & Baykal.
   *Caveat:* a plain reveal on a public chain makes everyone's valuations public forever, which is worse than Spliddit for privacy. Reveal values encrypted to a group key carried in the invite link (or reveal only the outcome plus per-person proofs) to stay ahead.
2. **A signed result ends the "month 10" problem.** Each person's signature on the assignment and prices is a durable record of consent. The research says consent and voice drive perceived fairness ("fair, because I volunteered for it"; "outcome control universally improved perceived fairness"). A signed "we agreed" plus an optional unanimous adjust step is exactly that voice.
   *Caveat:* a signature records agreement but doesn't enforce rent payment; don't oversell it as a contract.
3. **Deterministic, recomputable, and not dependent on one website.** The algorithm runs in the client on public inputs, so anyone can recompute it and get the same rooms and prices. Su's applet already died and Spliddit could not be confirmed up from here. This also fixes "the amount I owe is not deterministic" class of distrust.
   *Caveat:* the LP must be exactly reproducible (integer cents, fixed tie-breaking), or different clients will disagree.

**Where it is honestly weaker:** joining with a wallet or account is real friction for eight friends on a trip, while Spliddit needs only an email link. There are no email reminders without a server, so we rely on share-sheet nudges. Public chain metadata (who took part, when) leaks unless designed around. Spliddit's brand and 10-year track record are also a plus for trust.

---

## B. Design research

### B1. Interaction teardown: best-in-class splitting and sealed input

**Splitwise (unequal split).**
- *Sentence-as-control:* "Paid by [you] and split [equally]". Each bracket is tappable, so the whole state reads as plain English. Options: "By exact amounts", "By percentage", "By shares", "By adjustment" ("Enter an adjustment to a person's share, and the rest of the expense will be split equally among everyone else"). https://kb.splitwise.com/balances-and-expenses/what-are-different-ways-i-can-split-an-expense
- *Running remainder:* a peer app's custom split shows "Allocated / Total" with the amount left, e.g. "$500 / $500, $0 left", and asks users to check "Allocated = Total" before Done (https://lightsplit.com/blog/custom-split-shares-specific-amounts-guide). Expensify's rules: "Custom splits must add up exactly to the total expense amount" and "Percentages must total 100%", with over/under errors like "$50 over" (https://www.mintlify.com/Expensify/App/features/expenses/split-expenses, https://github.com/Expensify/App/issues/72228).
- *Takeaway for Room Draw:* our input has exactly this constraint (values must sum to the rent). Show a live "£2,400 of £2,400 placed · £0 left" bar. Offer "Adjust from equal" (Splitwise's adjustment mode) as the default mental model: start every room at rent ÷ n and let people push value between rooms. Always keep the sum valid by re-balancing the untouched rooms.

**Doodle group poll (sealed input + waiting for others).**
- *Hidden responses:* "participants will not see each other's names or votes", but they stay "visible to the group poll organizer".
- *Deadline:* "participants will not be able to participate or change their current selection once the deadline has passed."
- *Reminders:* go only to those "who have not yet voted", on a fixed schedule. https://help.doodle.com/en/articles/9457346-how-do-i-set-a-deadline-limit-participants-send-automatic-reminders-or-make-my-group-poll-hidden
- *Status:* the organiser is emailed for each response. The help centre warns that someone may have "started but not submitted", so no response shows (https://help.doodle.com/en/articles/9457215-how-can-i-verify-that-someone-participated-in-my-group-poll).
- *Takeaway:* a waiting room that shows names and sealed status (Not started / Sealed ✓) and never numbers, a determinate "3 of 5 sealed" progress, an optional deadline, and a one-tap nudge only to people who haven't sealed. Fix Doodle's organiser asymmetry: the organiser sees exactly what everyone sees.

**Monzo split (lightweight request states).** The flow is "Split this bill" → choose people → "Choose to split the payment equally or edit the amounts" → "Request money" (https://monzo.com/help/monzo-with-friends/split-bill). Its strength is that a split is one short, verb-labelled path.

**Anti-patterns (Partiful critique).** The critique flags: forcing a public "maybe" just to view details; a crying-face message on decline; redundant confirmation notifications; "Write something fun!" copy that reads as condescending (https://worldspiritsockpuppet.substack.com/p/things-i-hate-about-partiful). For us: no guilt copy when someone is slow to bid, and no public status that reveals more than "sealed / not yet".

### B2. Platform guidance

**Apple HIG**
- *Sliders:* "Consider supplementing a slider with a corresponding text field and stepper … people may appreciate seeing the exact slider value and having the ability to enter a specific value"; "Use familiar slider directions" (min leading, max trailing); "Consider giving live feedback as the value of a slider changes." https://developer.apple.com/design/human-interface-guidelines/sliders.md
- *Steppers:* "Make the value that a stepper affects obvious"; "Consider pairing a stepper with a text field when large value changes are likely." https://developer.apple.com/design/human-interface-guidelines/steppers.md
- *Segmented controls:* "Aim for no more than about five to seven segments in a wide interface and no more than about five segments on iPhone"; "Use nouns or noun phrases for segment labels"; don't mix text and images. https://developer.apple.com/design/human-interface-guidelines/segmented-controls.md
- *Sheets:* "Display only one sheet at a time"; "Provide an alternative to the Done button" (pair it with Cancel or Back); support the medium detent for progressive disclosure; "Include a grabber in a resizable sheet"; "For complex or prolonged user flows, consider alternatives to sheets." https://developer.apple.com/design/human-interface-guidelines/sheets.md
- *Progress:* "When possible, use a determinate progress indicator"; "Keep progress indicators moving"; avoid vague words: "Avoid vague terms like loading or authenticating". https://developer.apple.com/design/human-interface-guidelines/progress-indicators.md

**Material 3** (m3.material.io needs JavaScript and the fetch tool could not read it, so these come from Google's Compose and Flutter docs, which mirror the spec)
- *Sliders:* continuous vs discrete (`steps` snap points; "The very beginning and end of a slider count as 'steps'"); RangeSlider for two values. Do heavy work in `onValueChangeFinished`, not on every frame. https://developer.android.com/develop/ui/compose/components/slider. The 2024 spec adds a gap between active and inactive track, a stop indicator at the end, and a rounded-rectangle value indicator. https://docs.flutter.dev/release/breaking-changes/updated-material-3-slider.md
- *Segmented buttons:* "choose from a set of options, side-by-side"; multi-select "between two and five items. For more complex choices, or more than five items, use chips." https://developer.android.com/develop/ui/compose/components/segmented-button
- *Progress:* determinate "Displays exactly how much progress has been made"; indeterminate "Animates continually"; the wavy (Expressive) variant "can make longer processes feel less static". https://developer.android.com/develop/ui/compose/components/progress
- *Bottom sheets:* there are standard and modal types (https://m3.material.io/components/bottom-sheets/guidelines, page description only); the Compose API is `ModalBottomSheet` (https://developer.android.com/develop/ui/compose/components/bottom-sheets).

**WAI-ARIA APG**
- *Slider* (https://www.w3.org/WAI/ARIA/apg/patterns/slider/): Right/Up increase one step; Left/Down decrease; Home and End jump to the first and last allowed value; Page Up/Down change by a larger step (optional). Uses `role="slider"`, `aria-valuenow/min/max`; `aria-valuetext` when the number alone isn't friendly (for us: "£820 a month, £20 above an equal share"); label via `aria-labelledby`.
- *Multi-thumb slider* (https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/): "The tab order remains constant regardless of thumb value and visual position". Dependent thumbs update `aria-valuemin`/`aria-valuemax` when a neighbour moves. This is relevant if the input is drawn as one bar of rent with n−1 dividers between rooms.
- *Spinbutton* (https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/): Up/Down Arrow; Home/End to min/max; optional Page Up/Down; typed editing allowed; `aria-invalid="true"` when out of range. Use it for the exact-amount field beside each room.

**Implication:** represent each room as a labelled slider plus an exact-amount spinbutton. A single multi-thumb "rent bar" is attractive (the sum is always exact by construction), but follow the APG rules: fixed tab order, dynamic min/max, and valuetext that names the room.

### B3. Visual direction: "Madori" (間取り図)

| # | Reference | What to take |
|---|---|---|
| 1 | **How to read Japanese floor plans** (https://apartment-japan.com/apj/ya_floorplan_1/) | The label grammar: 洋室 / 和室, LDK, UB, WC, CL, WIC, SB; sizes in 帖/畳 ("6畳", "6J"); one tatami ≈ 1.62–1.65 m². Rooms are labelled inside the plan with the type and jō count stacked. Use "洋 6.0帖"-style room labels with an English gloss. |
| 2 | **Guide to Japanese apartment layout terms** (https://www.realestate-tokyo.com/news/rentals/guide-to-japanese-apartment-layout-terms) | The abbreviation table (MBR, S/DEN, SR, W, R) and the rule that a room failing habitable-room rules is labelled Storage/Service/DEN. Use it as a playful way to show the "box room": a room can carry a tag like "S" or "DEN". |
| 3 | **Keio "Mita Hyoron" floor-plan conversation** (https://www.keio.ac.jp/en/about/public-relations/mita-hyoron/3-person-chat/202302-1) | "The small amount of information is exactly what stimulates the imagination." Keep plans sparse; tatami gave a shared sense of size, and ads still use jō. Let people sketch their own place roughly rather than demanding an accurate plan. |
| 4 | **Architectural drawing standards, University of Memphis** (https://memphis.edu/architecture/docs/drawing.standards.pdf) | Line-weight hierarchy: heavy for cut walls, medium for edges, light and very light for texture and grids; "A tonal value (poché) may be included inside the cut profile to increase contrast"; "The most important characteristic of lettering is legibility." Use about 3px wall strokes, 1px fixtures, a 0.5px grid, and solid poché walls. |
| 5 | **Dela Gothic One specimen** (https://fontsource.org/fonts/dela-gothic-one/about) | "a flat, very thick Gothic body", for "posters and packaging". This is the voice of a real-estate flyer price ("7.8万円"). |
| 6 | **Archivo specimen** (https://www.omnibus-type.com/wp-content/uploads/Archivo_Specimen.pdf, https://fontsource.org/fonts/archivo/about) | A grotesque built for "highlights and headlines", with wght 100–900 and wdth 62–125. Condensed bold figures for price columns; normal width for UI. |

**Flyer anatomy to borrow** (from the references above and Japanese listing conventions): the plan on the left, a huge price on the right (number heavy, unit small: "**7.8**万円"), then a row of small tagged facts (管理費, 敷金/礼金, ㎡, layout code). Room Draw mapping: big price = each room's final rent; small tags = en-suite / window / noise; layout code = "3R+S".

**Font pairing (verified on Fontsource and in the font files)**

| Role | Family | npm package | Weights | Checked |
|---|---|---|---|---|
| Display / prices / room labels | **Dela Gothic One** | `@fontsource/dela-gothic-one` (v5.3.1) | 400 only (it is already ultra-heavy) | https://fontsource.org/fonts/dela-gothic-one exists, OFL. The latin file has GSUB `tnum`, `pnum`, `frac`, `numr`/`dnom`. Default figures are proportional, so set `font-variant-numeric: tabular-nums` on prices. The Japanese subset covers 帖 畳 洋 室 和 万 円. Load `latin-400.css` plus `japanese-400.css` (sliced by unicode-range, so only the glyphs used download). |
| Workhorse UI, numbers, tables | **Archivo** (variable) | `@fontsource-variable/archivo` (v5.3.1); use `wdth.css` to get both axes | wght 100–900 (use 400/500/700/800), wdth 62–125 (use 100 for UI, about 75 for price columns) | https://fontsource.org/fonts/archivo exists, OFL. The file has `tnum`, `frac`, and default digits are already near-tabular (575–577 units). |
| Optional annotation (dimensions, jō, hash/commit IDs) | **M PLUS 1 Code** (variable) | `@fontsource-variable/m-plus-1-code` (v5.3.2) | wght 100–700 (use 400/500) | https://fontsource.org/fonts/m-plus-1-code exists, OFL. Monospaced (all digits 500 units). Covers the same kanji. |

Rejected: **Zen Kaku Gothic New** (`@fontsource/zen-kaku-gothic-new`). It is a lovely Japanese gothic, but its file has no `tnum` and proportional digits (409–508 units), so it fails the tabular-figures requirement. None of the chosen families is on the excluded list.

**Palette** (no ultramarine, signal orange, madder red, pale green with ink, violet, black-on-yellow, bookcloth green, or fluorescent pink/blue as primary). The primary is **Shinbashi teal (新橋色)** on washi paper, with an umber "hanko" stamp accent and pastel room tints. Contrast ratios were computed with the WCAG formula.

Light
| Token | Hex | Use | Contrast |
|---|---|---|---|
| paper | `#F6F1E7` | background (washi) | — |
| surface | `#FFFDF8` | cards / sheets | — |
| ink | `#1F2A30` | text, wall poché | 13.0:1 on paper |
| ink-muted | `#5E6B70` | secondary text, grid labels | 4.9:1 |
| primary (Shinbashi teal) | `#1A6E74` | buttons, focus, selected room outline | 5.3:1 on paper; white on it 5.95:1 |
| stamp (umber hanko) | `#7A4E2D` | "Signed" seal, confirmation stamps | 6.3:1 |
| alert (deep rose) | `#9E2F3A` | over/under-allocated errors only | 6.4:1 |
| room tints | peach `#F6D9C6`, sky `#CFE2EC`, butter `#F3E6B4`, mint `#D6E7D2`, blush `#EFD3DA`, wisteria `#DDD6EE` | room fills on the plan (one per room) | ink on each ≥ 10.4:1 |

Dark ("night blueprint")
| Token | Hex | Use | Contrast |
|---|---|---|---|
| paper | `#12191D` | background | — |
| surface | `#1B2328` | cards | — |
| ink | `#E9E3D6` | text and wall lines | 13.9:1 |
| ink-muted | `#9AA6AA` | secondary | 7.1:1 |
| primary | `#5CC0C4` | buttons (dark text on it, 8.3:1) | 8.3:1 |
| stamp | `#D9A77C` | Signed seal | 8.3:1 |
| alert | `#E58C95` | errors | 7.2:1 |
| room tints | `#3B2F2A`, `#25343C`, `#3A3626`, `#273526`, `#3A2A30`, `#2E2B3D` | room fills | ink on each ≥ 9.5:1 |

### B4. Explanation design: showing why it is fair

What the evidence says:
- Spliddit explains guarantees, not the computation: "we do not attempt to explain the algorithm itself, only its fairness guarantees" (rent.ec16.pdf §7). Its public fairness copy is: "Our algorithm assigns rooms in such a way that each roommate feels that they got the best deal" (https://www.spliddit.org/apps/rent, stored copy).
- In Gal et al.'s study, each room was drawn as a bar chart of every player's value with the room's price as a horizontal line ("The price paid … is visualized as a horizontal line"; rent.ec16.pdf §6.1, Fig. 3). That is a ready-made explanation visual.
- Standards clarity alone didn't raise perceived fairness. Showing full input-output matrices helped when it revealed equal outcomes and hurt when it revealed differing strategies. Letting people adjust (even if only 22% did) raised fairness universally (Lee et al. 2019, PDF above). They recommend showing "the difficulty of the decision task and the limits of possible outcomes" and pairing transparency with "a channel for voice".
- There is no single best explanation style (Binns et al. 2018). Hiding some information can raise perceived fairness (arXiv 2212.04574).

Proposed explanation, in three layers:
1. **Your receipt (private, default).** Plain sentences from your own numbers only: "You valued *Garden room* at £820; you pay £760, so you're **£60 ahead**. *Big room* costs £910, but you valued it at £880, so you'd be £30 behind there. *Box room* would leave you £15 ahead. So Garden room is your best deal." That is envy-freeness written as arithmetic the person can check. The visual is Gal et al.'s bars-and-price-line, drawn as the plan: each room tinted, its price as a bold Dela Gothic tag, and your value as a ghost tag beside it.
2. **The group line.** "Everyone ends up at least £40 ahead of their own valuation. No other price list gives the least-ahead person more." That is the maximin guarantee in one sentence, plus "Any room swap would leave someone worse off" (Pareto).
3. **Voice before signatures.** A "Propose a swap" action that is applied only if everyone affected signs. Per Lee et al. 2019, this possibility of control is what lifts perceived fairness. "Open the books" (reveal all valuations to the group) only if everyone opts in, because full matrices can backfire.

Microcopy rules: show money, not "utility"; give every claim a number the reader can check; never call the result "provably fair" without the reason next to it.

---

## Concrete decisions the research supports

1. **Input = "adjust from equal".** Every room starts at rent ÷ n. Use per-room sliders plus exact spinbuttons with a live "£X of £Y placed · £0 left" bar. The sum is always kept valid. (Splitwise adjustment mode; Lightsplit counter; Apple HIG slider + field + stepper; APG slider/spinbutton.)
2. **Seal with commit-reveal; reveal encrypted to the group, not in plaintext on-chain.** The organiser gets no peek. (Doodle organiser asymmetry; Lee & Baykal power effects; privacy caveat in A5.)
3. **Waiting room shows names and Sealed / Not yet only, a determinate "3 of 5 sealed" bar, an optional deadline, and nudges only to people who haven't sealed.** No guilt copy. (Doodle reminders; Apple determinate progress; Partiful anti-patterns.)
4. **Run maximin envy-free in the client, deterministically:** integer cents, fixed tie-break, non-negative prices first (Gal et al. fn. 3). Show "recompute" so anyone can verify.
5. **Support an optional private budget cap** using the Procaccia–Velez–Yu budget-constrained maximin. If no envy-free answer fits the budgets, say so plainly. (Complaint #12, #15.)
6. **Explain with a personal receipt plus the group line, drawn as the madori plan,** with prices as flyer-style tags and your values as ghost tags. Never show others' raw bids by default. (Gal et al. Fig. 3; Lee 2019; arXiv 2212.04574.)
7. **Unanimous signatures close the deal, with a "propose a swap" step before signing.** The signed record is the answer to "month 10". (Lee 2017 consent quote; Lee 2019 outcome control; complaints #1, #2, #11.)
8. **Use two framings with one engine:** "Flat" (monthly rent, couples as one bidder on a room) and "Trip" (total stay cost, bunk/sofa as a room priced by the group). (Complaints #4, #5, #7, #10.)
9. **Type and colour:** Dela Gothic One (prices, room labels, with `tabular-nums`), Archivo variable (UI and figures; wdth about 75 for price columns), optional M PLUS 1 Code for dimensions and IDs. Shinbashi teal `#1A6E74` on washi `#F6F1E7`, umber hanko `#7A4E2D` for "Signed", six pastel room tints; a night-blueprint dark mode.
10. **Be honest in positioning:** sell verifiable sealing, signed closure and recomputability. Don't claim it is more private than Spliddit unless values are encrypted, and don't call the signature a binding lease.

## Gaps and caveats
- Spliddit's live status and its current results-page copy could not be verified; the fetch tool served only stored copies, and the host is blocked here.
- No Reddit thread was read, because the search tool refused reddit.com. Forum, review and study quotes stand in for it.
- Material 3 guidance comes from Google's Compose/Flutter docs, because m3.material.io needs JavaScript.
- The mean ratings from Gal et al. Fig. 4 are approximate readings of a chart.

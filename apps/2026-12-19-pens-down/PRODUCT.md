# Pens Down: product

## Pitch

**Headline.** Mark a pub quiz round in a minute instead of ten. Each team writes its answers on one phone; when the host says "pens down", every sheet locks at once and the whole round arrives already grouped: all seven spellings of "Ulaanbaatar" in one pile, "Beijing" in another. The host taps the right piles, and every table sees its score and its ticks on its own phone seconds later. The entry pot is paid in from the Polkadot app at the door and paid out to the winners by the same rules, so nobody counts coins on the bar.

**Person.** Dev, a freelance quiz host who runs the Tuesday quiz at The Wheatsheaf, a neighbourhood pub, and a second night at a bar across town. Six to twelve teams of two to six people, six rounds of ten questions, $2 a head into a pot that goes 70/30 to the top two teams. He writes the questions himself ("It takes me between 4 and 6 hours every week to put together my rounds") and is paid a flat fee by the pub. Between rounds he collects paper sheets and marks them at the bar while the next round is read out.

**Problem, in their words** (complaint mining, read 20 Dec 2026; all 31 in "Complaint mining" below):
- Marking: "Het handmatig nakijken van antwoordformulieren is veruit de grootste tijdvreter bij pubquizrondes." (Manually marking answer forms is by far the biggest time-waster in pub quiz rounds.) "... vijf tot tien minuten per ronde" (five to ten minutes per round) ([De Andere Quiz](https://www.deanderequiz.nl/kennisbank/hoe-voorkom-je-lange-wachttijden-tussen-pubquizrondes/)).
- Arguments: "Nothing starts an argument like a wrong total." "Cramped boxes lead to illegible answers and disputes." ([Paul's Quiz, a host's guide](https://www.paulsquiz.com/how-to-present-a-pub-quiz)); "The prick wouldn't give me a point because he wanted Amphibious." ([Singletrack forum](https://singletrackworld.com/forum/topic/i-need-pub-quiz-vindication/)); a £210 jackpot row that ended in the High Court ([Morning Advertiser](https://www.morningadvertiser.co.uk/Article/2004/01/29/Pub-quiz-row-in-High-Court/)).
- Phones: "Phones are the modern quizmaster's greatest challenge." ([Paul's Quiz](https://www.paulsquiz.com/how-to-present-a-pub-quiz)); banning them "in practice ... is unenforceable" ([a quizmaster's article](https://www.pablosath.com/pablo/docs/PubQuizmasterArticle.pdf)).
- The apps hosts try instead: "I would have to pay like 20$ a month to be able to do something beyond multiple choice" ([Kahoot on Trustpilot](https://au.trustpilot.com/review/kahoot.com)); "All answers are based on first letter of the answer, not the actual answer" ([SpeedQuizzing, App Store](https://apps.apple.com/us/app/speedquizzing/id409839077)).

**How often.** Every week. "Most quizzes run on a weekly basis", with "a small entry fee per team, often just a couple of quid per person" ([Greene King](https://www.greeneking.co.uk/pubs-near-me/quiz)); one pub's Monday quiz "attracts about 50 people" at "£1 per person plus £1 per team" ([Morning Advertiser](https://www.morningadvertiser.co.uk/Article/2013/10/21/How-to-host-a-quiz-night/)). Marking happens six or seven times a night, every night Dev works.

**What they use today.**
- Paper answer sheets and pens, marked by the host or swapped between neighbouring tables; cash entry collected by hand into a glass; the total added up on a whiteboard.
- Quiz software for the hosts who'll pay: SpeedQuizzing ($10 + VAT a night, a laptop and one app per team, multiple choice and first letters only), Kahoot (from $9 a month, typed answers on higher plans, built for classrooms), Kwizzbit (£59.99 to £79.99 a month).

**Why those fail them.**
- **Paper:** 5 to 10 minutes of marking a round, 20 to 70 minutes a night; illegible answers; totals added wrong; swapped sheets marked unfairly by rivals; a close answer ("Amphicar") ruled on by the host with nothing to show what was written when; phones banned but not stoppable; cash entry in pubs where under a quarter of payments are cash ([Morning Advertiser poll](https://morningadvertiser.co.uk/Article/2022/08/11/Cash-accounts-for-less-than-25-of-payments-in-pubs)), held in the host's pocket until the end.
- **SpeedQuizzing and Kahoot:** they mark automatically by turning answers into multiple choice or first letters, which is not a pub quiz ("not the actual answer"); typed answers are tier-locked and capped at 20 characters (Kahoot); they need a laptop and a projector; they charge monthly or per night for something used once a week; none handles the entry fee or the prize.

### Beats the obvious alternative

**The obvious alternative:** paper sheets, a pen per team, cash in a pint glass.

**The old way, one round of ten questions for 10 teams:**
1. Dev reads ten questions. Teams scribble on paper (6 minutes).
2. "Pens down." He walks round the tables collecting ten sheets (2 minutes).
3. He marks at the bar while reading the next round: ten sheets times ten answers, a hundred handwritten answers, deciding "Ulan Bator" and "Ulaanbatar" separately on each sheet (5 to 10 minutes, split attention).
4. He adds up each total and writes the scoreboard on the whiteboard (2 minutes); one total is wrong, which nobody finds until a team argues.
5. At the end he counts the cash in the glass and splits $88 by hand between two teams, with change he doesn't have.

**With Pens Down:**
- *Once, for Dev (about 3 minutes, the first week):* open pens-down-dec19.paseo.li in the Polkadot app, make the night: name, rounds, questions per round, $2 a head, 70/30. One approval. He shows the night's code and link on a card at the bar or on the pub's TV.
- *Once, for each team (about 1 minute):* the captain opens the link in the Polkadot app, types the team name and how many are playing, and approves the entry ($8 for four) in one step. The quiz's room appears in their Chats.
- *Each round (no paper):* when Dev opens the round, every team's phone shows a blank sheet of ten lines (and the room says "Round 3 is open"). They type answers, or reply "4 Ulaanbaatar" in the room, and hand in, which seals the sheet to Dev's key. Dev's phone shows "8 of 10 handed in".
- *Pens down (one tap):* every sheet locks at once, on chain; a late team can't change a word.
- *Marking (about 1 minute):* for each question Dev sees the answers grouped, every spelling of "Ulaanbaatar" in one group with a count of 7, "Ulan Bator" folded into it, "Beijing" on its own. He taps the right groups; ten questions is about 20 taps, not a hundred answers. He publishes the marks in one approval; every phone shows its ticks and the new table.
- *The end:* "Finish and pay". The pot goes 70/30, ties split exactly, and each winning team taps "Collect $61.60". No cash changed hands.

**Against the free do-it-yourself version, a Google Form behind a QR code:** it gets part of the marking win, but "Ulan Bator" and "Ulaanbaatar" still sort apart and every cell is still marked by hand; totals are added and read out by the host; a form can be resubmitted after the round, so there's no pens down; every reply sits in a spreadsheet the host can edit; and the money is still cash. Pens Down folds spellings into one pile marked with one tap, sends each table its score and ticks, locks every sheet at once and handles the pot.

**Teams without the Polkadot app still play.** At a random pub most teams won't have it on the first night. Dev takes their cash at the door as he does now, adds them as paper teams (he pays their entry into the pot from his phone, so the pot stays one pot), hands them a paper sheet, and marks it by ticking their answers on his phone in the same marking screen. Paper teams rank and share the pot like everyone else; what they win is owed to Dev, who hands it over in cash. Nobody is shut out, and a team that sees the next table's score arrive on a phone can join with the app the week after.

**One approval to hand in, any time in the round.** Handing in is like passing the sheet to the host: one tap and one approval in the Polkadot app, which a team can do as soon as they're happy and redo until pens down. Dev's phone shows who's still out ("2 sheets still out: Agatha Quiztie, Sofa So Good"), and the team's room nudges them, so pens down never catches a table that's mid-approval by surprise. That one approval is what makes the sheet theirs and unchangeable; it replaces walking the sheet to the bar.

**Each team's room is its own.** The quiz's room in Chats is drawn by the bot running inside that team's own Polkadot app, so it's private to that phone: "4 Ulaanbaatar" typed there goes into their sealed sheet and nowhere else. No table ever sees another table's answers, in the room or on the chain.

**The thing they notice in the first minute:** Dev, after his first "pens down", sees the round already grouped for marking instead of a pile of sheets; teams see their score on their own phone seconds after he publishes, with every answer they wrote and its tick. **Why Polkadot is the reason:** the sheets go on a public chain, which is what makes them unchangeable after pens down for everyone, including the host; they're sealed to Dev's key so the next table can't copy from the chain; and the pot is held by a contract whose split was fixed before the first question, so the winners are paid by the rules, not by whoever holds the glass. A normal web app would need a company in the middle holding sheets and money, and charging a monthly fee for it.

**What is public, and what isn't.** Public: the night, the teams' names and sizes, who handed in, the marks (which questions each team got right) and the scores and payouts. Sealed: every answer, readable only by Dev's phone and the team that wrote it. After the night, a team can check its sheet on Paseo still matches what it wrote (the sheet's fingerprint is on chain).

**Who does what.** The host does what a host does today: opens rounds, says pens down, marks, finishes. Teams hand in. Nobody else is needed, and nothing of ours runs on a server. If Dev's phone dies and he never finishes, any team can cancel the night after its finish-by time and every team takes its entry back.

**Phones and cheating, honestly.** Pens Down can't stop someone at the table Googling on a second phone, any more than paper can. It makes three things harder: answers can't be copied from the next table's sheet or from the chain; a sheet can't be changed after pens down, so "we had that, we just wrote it late" is gone; and the team's phone tells the host when the quiz sheet was left for another app during an open round ("The Mitochondria's phone was away 40 s in round 3"), live, so Dev can keep an eye out the way he does now.

**Who pays.** No subscription and no fee per night. Each action is a small network transaction approved by the person who makes it (on Paseo, test money). Entry fees and prizes are in CASH, the dollar coin the Polkadot app shows.

**A skill quiz, not a bet.** The pot comes only from entry fees and goes only by score, by a split fixed before the quiz starts. There's no "gamble" or rollover round.

**Honest limits (on the first screen, not only here):** each team needs one phone with the Polkadot app to play on its phone; teams without it play on paper as paper teams (above). One person types for the table, as one person writes on paper today. The money evidence is weaker than the marking evidence: no host in the research complains about the cash pot first-hand; what's known is that cash is under a quarter of pub payments and quiz guides now advise taking entry by card. Grouped marking and instant scores are the reason to use it; the pot is what lets a host stop carrying cash. On Paseo the pot is test money.

## Originality

**Shape:** `live-game`. The product is the live evening: a host and up to 24 teams, in one room, playing round by round in real time, with a clock (pens down) that everyone feels at once. It is not a group link (teams are strangers at different tables, not a closed group of friends doing one action each), and it differs from the last three sites' shapes (`place`, `civic`, `market`).

**Three nearest earlier sites, and how this differs:**
- **Show of Hands** (`show-of-hands-dec08`, `group-link`): also people answering a question on their phones. Show of Hands is one group voting once on one choice; Pens Down is rounds of free-text answers, sealed, marked by a judge and scored, with money paid by rank.
- **Square Off** (`square-off-dec10`, `group-link`): also a game. Square Off is a slow turn-based board between friends over days; Pens Down is a live evening between strangers, with one host and a shared clock.
- **Reserved** (`reserved-dec18`, `place`): also tied to a venue and an evening. Reserved is a restaurant's bookings; Pens Down is what happens at the table once you're there, and the venue is incidental: the host runs the quiz, not the pub.

It can't fairly be called "like Show of Hands, but for quizzes": the core is marking free text fairly and fast (grouping answers), sealed sheets with a shared deadline, and a pot paid by rank.

## Pitch review

### Round 2, Sun 20 Dec 2026 (fresh reviewer, on the reworked pitch: marking first, paper teams share the pot, private rooms, one approval per hand-in; words as written)

I'd build Pens Down. I read the Pitch and Originality sections of `/home/user/daily-polkadot-sites/apps/2026-12-19-pens-down/PRODUCT.md`, then `/home/user/daily-polkadot-sites/docs/ideas.md` and the "What the owner wants" section of `/home/user/daily-polkadot-sites/docs/review-prompt.md`. I changed no files. The file already holds a Round 1 review, so I read this draft as the revised pitch and checked it against that review's four fixes.

**1. The person.** Yes. Dev, a freelance host running a weekly pub quiz, is real and specific. He can't avoid the problem: marking comes six or seven times a night, every week he works. The marking pain is real: 5 to 10 minutes a round, totals added wrong, handwriting nobody can read, and rulings on close answers like "Amphibious" and "Amphicar".
- **The evidence is thinner than it looks.** The two strongest marking quotes come from a quiz company's guide, which has something to sell, not from a host complaining. The player complaints are mostly about cheating with phones and about judging calls. Pens Down doesn't solve either: the host still makes the call, with a better record.
- **The pot has no complaint behind it.** The pitch now says so on its first screen, which is the honest choice. But it means the part where Polkadot is felt most is the part with the least pain behind it.

**2. The obvious alternative.** That is paper sheets, a pen per team and cash in a pint glass, or a free Google Form behind a QR code for a host who likes tech. The pitch walks through both fairly.
- **Dev's first minute is a real win he'd notice.** After pens down, the round is already grouped into piles. Marking takes about 20 taps instead of reading 100 handwritten answers, and scores reach every table on its own. A Google Form doesn't fold "Ulan Bator" into "Ulaanbaatar", doesn't lock at a deadline, and doesn't add the scores.
- **The win depends on how many teams have the app.** On the first night at a typical pub, most teams won't. They become paper teams: Dev takes their cash, pays their entry in from his phone, and still marks their sheets by hand, one at a time, outside the grouped piles. Night one could be mostly the old way plus a phone. The paper-team plan fixes the exclusion Round 1 flagged, but not this.
- **A team's first minute can still be worse than paper:** installing the app at the bar, getting CASH (test CASH on Paseo, which a stranger in a pub doesn't have), then joining. The demo needs a way to give testers funds.
- **The approval per team per round is still there.** Round 1 asked for it to go. The pitch argues for it instead: teams can hand in early and hand in again, and they get a nudge before pens down. That softens it. But it still means about seven wallet approvals per team per night, where paper needs none. I'd accept it only if a team's latest typed sheet is saved without an approval while they work, and only the final hand-in needs one.
- **The claim that each team's room is private needs checking before any code.** The pitch says the room "is drawn by the bot running inside that team's own Polkadot app, so it's private to that phone". That is an assertion about how the Polkadot app's Chats works, and nothing in the pitch shows it. If a product chat is shared, typing "4 Ulaanbaatar" there shows answers to every table, and the design breaks. This was Round 1's first fix, and it's answered by assumption, not by proof.
- **Why Polkadot.** Part of it is a difference people feel: the pot moving inside the app, the winners collecting it before they leave, and the quiz living in Chats. The rest mostly matters to crypto fans: sheets nobody can change after pens down, answers sealed to Dev's key, a fingerprint on chain. Nobody in a pub has asked for any of that. The pitch now leads with marking, which was Round 1's fourth fix. But its "Why Polkadot is the reason" paragraph still rests mainly on the chain locking the sheets.
- **Watching a team's phone.** The "phone was away 40 s" alert is easy to get round with a second phone, and it may read as creepy to players. It should be a side feature, not a selling point.

**3. Originality.** It is a new kind of product. `live-game` is a new shape; ideas.md already lists Pens Down as its only use. The last three sites used `market`, `civic` and `place`, so the shape is neither retired nor recent. It isn't "Show of Hands for quizzes": typed answers, marking by groups, one shared deadline and a pot paid by rank are a different core. The only overlap is the topic: a night out at a venue, one day after Reserved. Outside this repo it is "SpeedQuizzing or Kahoot with typed answers and a pot", but that gap is real and the pitch documents it.

**4. Would the owner be excited?** Probably yes.
- **Why yes:**
  - It is researched and specific, with a real person and a weekly job, so it isn't a toy.
  - The chat bot sits in the main flow: "Round 3 is open", answering by reply, and a nudge before pens down.
  - Money moves inside the app.
  - The signature moment (every sheet sealing at once, then answers falling into piles) gives a lot of room for the motion design she asked for.
- **What could make her say no:**
  - **The live clock could lag.** Pens down and handing in wait on the chain, and if that feels slow behind a live clock, the demo has the Fair Shake problem.
  - **The Polkadot use is still modest.** It's a contract, sealed answers, Chats and CASH. She asked for "the entirety of the polkadot deep technical ecosystem". Two options would go deeper and also cut the approvals: an off-chain channel for live answers with one fingerprint on chain per round, and proof of personhood so one team can't enter twice.
  - **Night one is mostly paper teams.** The live demo needs enough phones with the app to show the piles.

**Must confirm before or at the start of the build:**
- Each team's chat room is actually private.
- A team's sheet saves while they type without an approval, and only the hand-in needs one.
- Pens down feels instant on Paseo.
- Test players can get CASH to play.

Verdict: build

### Round 1, Sun 20 Dec 2026 (fresh reviewer, on the first draft; words as written)

Review of the Pens Down pitch (apps/2026-12-19-pens-down/PRODUCT.md, the Pitch and Originality sections only), checked against docs/ideas.md and the "What the owner wants" section of docs/review-prompt.md. I changed no files.

**1. The person.** Dev is real and easy to picture: a freelance host running a weekly pub quiz, paid a flat fee, marking sheets at the bar while reading out the next round. He can't avoid the problem: it comes six or seven times a night, every week. The marking pain has evidence: "5 to 10 minutes a round", wrong totals, unreadable handwriting, close answers like "Amphibious" and "Amphicar". Some of that evidence is weaker than it looks. The two strongest marking quotes come from a quiz company's own guide, which has a reason to sell an answer, not from a host complaining. Three gaps:
- **Cheating by phone is the loudest complaint, and the product doesn't fix it.** The pitch admits this.
- **None of the 31 complaints is about the cash pot.** The pot is the main place Polkadot gets used, and it has no complaint behind it. "Cash is under 25% of pub payments" is a statistic, not pain.
- **The teams' pain is mostly not this product's.** Players complain about copying, cheats and judging calls. The record of what was written doesn't settle a judging call. The host still rules on "Amphibious".

**2. The obvious alternative.** The pitch compares itself only with paper, Kahoot and SpeedQuizzing. It skips the cheap alternative a tech-minded host would actually try: a free Google Form behind a QR code. Teams type answers, the replies land in a sheet with timestamps, and the host sorts each column so matching answers sit together. That costs nothing, needs no install, and gets maybe 70% of the grouped-marking win. Pens Down is clearly better than that in two ways: groups that fold spellings together and are marked with one tap, and scores that land on every team's phone. Neither needs a chain.

Walking through the night with Pens Down:
- **Dev's first minute:** this is a real win. After pens down he sees the round already grouped instead of a pile of sheets. He'd notice it.
- **A team's first minute:** this is worse than paper. The pitch's "about 1 minute" assumes every captain already has the Polkadot app with CASH in it. At a random pub, most teams don't. So the first minute is installing a crypto wallet at the bar while Dev waits to start.
- **Teams on paper:** the pitch gives them no share of the pot. A pub would see that as excluding its own regulars, and it gives Dev a reason not to adopt.
- **A signing step every round:** each team signs a transaction to hand in, every round. A team that's slow to approve when pens down comes loses the round. Paper never does that to anyone.
- **One phone per team:** a sheet in the middle of the table works for four to six people. One phone with one typist is a step backwards.
- **The Chats room may show answers to everyone (a flaw in the design):** "The quiz's room appears in their Chats" and "reply '4 Ulaanbaatar' in the room" reads like one shared room. If it is, every table reads every answer. Answers have to go in a private thread between each team and the bot.

**Why Polkadot.** Two parts are a difference people feel:
- the entry fee and the prize moving inside the app, with no glass of cash and no "I'll transfer it tomorrow";
- the quiz living in Chats.

The other two parts mostly matter to crypto fans:
- **Sheets nobody can change after pens down.** Teams don't distrust the host about what they wrote, and they already have the paper.
- **Answers sealed to the host's key with a fingerprint on chain.** The proof is real, but nobody in a pub asks for it.

On Paseo the pot is test money, so the one difference people feel isn't real yet either.

**3. Originality.** The kind of product is new. `live-game` hasn't been used before, and it isn't the shape of any of the last three sites: Sign Off (`market`), Open Books (`civic`), Reserved (`place`). It isn't "Show of Hands for quizzes": free-text answers, grouped marking, one clock for everyone and a pot paid by rank are a different core. Next to products outside this repo, it is "SpeedQuizzing or Kahoot, but with typed answers and a pot". That's fine, because the gap it fills is real. The only overlap with earlier sites is the topic: a night out at a venue, one day after Reserved (a restaurant's bookings). The shape is different.

**4. Would the owner be excited?** Mostly yes. It is a real, specific product with research behind it, not a toy. It has a natural chat bot ("Round 3 is open", answering by reply) and money sent inside the app, which are exactly what she asked for. A live evening with a "pens down" seal gives a lot of room for the motion design she wants. What could make her say "doesn't serve an actual purpose":
- **The pitch leans on the chain story** (unchangeable sheets, fingerprints) more than on the real win, which is marking in a minute.
- **It uses little of the wider Polkadot technology:** a contract, some encryption and Chats. There's no proof of personhood to stop one team entering twice. There's no cheap off-chain channel for live answers, with only one fingerprint per round put on chain, which would also remove the signing per team per round.
- **The demo may feel slow.** Waiting for blocks behind a live clock could lag, and the Fair Shake verdict shows how she reacts to that.

Before any code, fix these in the pitch:
1. Answers go in a private thread between each team and the bot, never in a shared room.
2. Handing in costs no signing step per round: answers are stored as they're typed, with one fingerprint on chain at pens down.
3. Paper teams can share the pot by Dev entering their scores, and there's a plan for teams without the app at the door.
4. The pitch leads with grouped marking and instant scores, and puts the chain second.

Verdict: rework: make answers private to each team (no shared room), remove the signing step per team per round, let paper teams share the pot, and lead with grouped marking rather than the chain story. The idea itself deserves building.


## Job stories

- **Dev, after pens down:** When I've just said "pens down" and the next round starts in a minute, I want to mark a whole round in the time it takes to read one question, so I can keep the night moving without marking at the bar while reading.
- **Dev, on a close answer:** When a team wrote "Ulan Bator" and the answer is "Ulaanbaatar", I want to decide once for everyone who wrote it, so I'm consistent and nobody says I marked their table harder.
- **Priya, a captain:** When the round is over, I want to see our score and which answers were wrong straight away, so we don't wait for the whiteboard and can argue the one that matters while the host still remembers it.
- **Priya, at the door:** When the host asks for $2 each and nobody has cash, I want to pay for the team from my phone in one go, so we can sit down.
- **Tom, a winning captain:** When we win, I want the prize to reach us before we leave, so the host isn't counting coins and we aren't waiting for a transfer next week.
- **Dev, when a team says "we had that":** When a team says they wrote the right answer, I want to see exactly what they handed in before pens down, so the argument ends in ten seconds.

## Complaint mining

Read 20 Dec 2026 from public pages. Tags: bug, missing, confusing, trust, cost. QM = a quizmaster or host. Reddit and Google Play couldn't be reached from the research session; forums and app stores stand in.

### Running a quiz the old way

| # | Who | Tag | Quote | Link |
|---|---|---|---|---|
| 1 | QM (quiz company guide) | cost | "Het handmatig nakijken van antwoordformulieren is veruit de grootste tijdvreter bij pubquizrondes." (Manually marking answer forms is by far the biggest time-waster.) | [deanderequiz.nl](https://www.deanderequiz.nl/kennisbank/hoe-voorkom-je-lange-wachttijden-tussen-pubquizrondes/) |
| 2 | QM (same) | cost | "Als een quizmaster alle formulieren één voor één doorloopt, ben je al snel vijf tot tien minuten per ronde kwijt." (Five to ten minutes per round.) | [deanderequiz.nl](https://www.deanderequiz.nl/kennisbank/hoe-voorkom-je-lange-wachttijden-tussen-pubquizrondes/) |
| 3 | QM (host's guide) | trust | "Nothing starts an argument like a wrong total." | [paulsquiz.com](https://www.paulsquiz.com/how-to-present-a-pub-quiz) |
| 4 | QM (same) | confusing | "Cramped boxes lead to illegible answers and disputes." | [paulsquiz.com](https://www.paulsquiz.com/how-to-present-a-pub-quiz) |
| 5 | QM (same) | trust | "Phones are the modern quizmaster's greatest challenge." | [paulsquiz.com](https://www.paulsquiz.com/how-to-present-a-pub-quiz) |
| 6 | QM (article) | trust | "it is easy to announce that such devices are banned but in practice this is unenforceable." | [pablosath.com](https://www.pablosath.com/pablo/docs/PubQuizmasterArticle.pdf) |
| 7 | QM (forum) | trust | "last year, there was a lot of cheating with people (brazenly, in some cases)" | [Straight Dope](https://boards.straightdope.com/t/pub-quiz-cheat-entrapment-questions-that-google-to-a-distinctive-obscure-wrong-answer/638109?page=2) |
| 8 | QM (news) | trust | "Somebody rang the pub and wouldn't say who they were, but told us the name of the quiz team that was cheating" | [AOL](https://www.aol.com/articles/bonus-pub-quizmaster-sparks-huge-164252133.html) |
| 9 | QM (forum) | cost | "It takes me between 4 and 6 hours every week to put together my rounds" | [Straight Dope](https://boards.straightdope.com/t/anyone-host-pub-trivia/617955) |
| 10 | Player (forum) | trust | "the team with every answer correct probably has five people sitting with google open" | [Straight Dope](https://boards.straightdope.com/t/mobile-phones-and-the-demise-of-the-pub-quiz/564232) |
| 11 | Player (forum) | trust | "the average winning score was in the range of 26 or 27 (out of 36), now it's more like 33." | [Straight Dope](https://boards.straightdope.com/t/mobile-phones-and-the-demise-of-the-pub-quiz/564232) |
| 12 | Forum | trust | "Once, it resulted in a disqualification and nearly a brawl." | [Straight Dope](https://boards.straightdope.com/t/mobile-phones-and-the-demise-of-the-pub-quiz/564232) |
| 13 | Player (forum) | confusing | "I think it's pretty annoying when they tell you you can't use your phone while the answer sheets are still out." | [Straight Dope](https://boards.straightdope.com/t/mobile-phones-and-the-demise-of-the-pub-quiz/564232) |
| 14 | Player (forum) | trust | "The prick wouldn't give me a point because he wanted Amphibious." | [Singletrack](https://singletrackworld.com/forum/topic/i-need-pub-quiz-vindication/) |
| 15 | Player (same) | trust | "I hate that, being penalised for knowing an answer to a greater depth" | [Singletrack](https://singletrackworld.com/forum/topic/i-need-pub-quiz-vindication/) |
| 16 | Player (Mumsnet) | trust | "We put 'The Small Isles' and were told we were wrong, as the answer was 'The Hebrides'." | [Mumsnet](https://www.mumsnet.com/talk/am_i_being_unreasonable/5396883-pub-quiz-question?page=5) |
| 17 | Player (Mumsnet) | bug | "The preprogrammed quiz had the wrong answer so half the people got it wrong when they got it right" | [Mumsnet](https://www.mumsnet.com/talk/am_i_being_unreasonable/5396883-pub-quiz-question?page=5) |
| 18 | Player (CycleChat) | trust | "Cheating at a pub quiz is pretty lame, and I don't see the point. Spoils it for everyone" | [CycleChat](https://www.cyclechat.net/threads/would-you-cheat-at-the-pub-quiz.308086/latest) |
| 19 | News (prize row) | trust | A player accused the quizmaster of "cheating" him out of a £210 prize; it ended in a High Court libel case: "I've already spent £8,000 on legal bills." | [Morning Advertiser](https://www.morningadvertiser.co.uk/Article/2004/01/29/Pub-quiz-row-in-High-Court/) |

### The quiz apps people try instead

| # | Who | Tag | Quote | Link |
|---|---|---|---|---|
| 20 | SpeedQuizzing, App Store | bug | "since the latest updates, you must disable smart steering (if configured) on the host's WiFi router." | [App Store US](https://apps.apple.com/us/app/speedquizzing/id409839077) |
| 21 | SpeedQuizzing, App Store | confusing | "Zero alert as to when questions are coming and inconsistent timing." | [App Store US](https://apps.apple.com/us/app/speedquizzing/id409839077) |
| 22 | SpeedQuizzing, App Store | missing | "All answers are one click, no undo" / "All answers are based on first letter of the answer, not the actual answer" | [App Store US](https://apps.apple.com/us/app/speedquizzing/id409839077) |
| 23 | SpeedQuizzing, App Store | bug | "Latest version won't download on my iPad which is running the latest iOS." | [App Store GB](https://apps.apple.com/gb/app/speedquizzing/id409839077) |
| 24 | Redtooth SmartQuiz, App Store | bug | "The App's main drawback is that it rarely tracks your score successfully." | [App Store GB](https://apps.apple.com/gb/app/redtooth-smartquiz/id1493186746) |
| 25 | Kahoot, Trustpilot | cost | "I would have to pay like 20$ a month to be able to do something beyond multiple choice or true/false?" | [Trustpilot](https://au.trustpilot.com/review/kahoot.com) |
| 26 | Kahoot, Trustpilot | cost | "Paid for a subscription only for very basic features (text questions for example) to be behind another paywall." | [Trustpilot](https://au.trustpilot.com/review/kahoot.com) |
| 27 | Kahoot, Trustpilot | cost | "Has become very expensive. Several levels of paid plans offer useless options." | [Trustpilot](https://au.trustpilot.com/review/kahoot.com) |
| 28 | Kahoot, Trustpilot | cost | "Now everything has to be billed annually or $50 a month." | [Trustpilot](https://uk.trustpilot.com/review/kahoot.com?page=2) |
| 29 | Crowdpurr, Capterra | cost | "Gets expensive on a monthly basis for as little as we end up using it." | [Capterra](https://www.capterra.com/p/173921/Crowdpurr/reviews/) |
| 30 | Crowdpurr, Capterra | bug, cost | "It does have some lag, so a few seconds feels like a long minute. And their pricing tiers are steep when upgrading." | [Capterra](https://www.capterra.com/p/173921/Crowdpurr/reviews/) |
| 31 | Crowdpurr, Capterra | missing | "The most obvious things are missing" | [Capterra](https://www.capterra.com/p/173921/Crowdpurr/reviews/) |

**What the complaints say.** Hosts lose time and get arguments (marking, totals, handwriting, phones). Players lose trust (copying, close answers ruled on with no record, wrong totals). Apps that fix marking do it by abandoning typed answers, and charge monthly. Nobody handles the money.

## Alternatives

Teardown of the same task (a 7-round night for 10 teams) on each, read 20 Dec 2026:

| | Paper sheets | SpeedQuizzing | Kahoot | Kwizzbit |
|---|---|---|---|---|
| Price | Paper and pens | $10 + VAT a night, cheaper in bulk ([pricing](https://speedquizzing.com/?p=15602)) | $9 to $35 a month ([pricing](https://kahoot.com/pricing/personal/)) | £59.99 to £79.99 a month ([pricing](https://kwizzbit.com/pricing)) |
| Equipment | Sheets, pens, mic | Windows or Mac laptop, one app per team, optional router ([needs](https://www.speedquizzing.com/docs-pro/stuff-needed/)) | A big screen, a device each | A device and a screen |
| Answers | Free text | Multiple choice, letters, numbers; no free text ([compare](https://www.speedquizzing.com/compare/)) | Mostly multiple choice; typed answers on some plans, 20 characters ([support](https://support.kahoot.com/hc/articles/115002308428)) | "Textbox rounds" on Pro |
| Marking | By hand, 5 to 10 minutes a round | Automatic | Automatic; host may accept other typed answers live | Not stated |
| Cheating | Honour system | Timers and speed points | Speed points | Speed points |
| Money | Cash by hand | None ("Often, SpeedQuizzing events are free") | None | None |

**Effortless where:** paper is instant to start and lets teams write anything; SpeedQuizzing marks instantly; Kahoot's "accept this answer too" is the nearest thing to marking groups. **The free do-it-yourself version:** a Google Form behind a QR code. Teams type answers, the replies land in a sheet, and a host can sort each column so matching answers sit near each other. It costs nothing and gets part of the marking win, but "Ulan Bator" and "Ulaanbaatar" still sort apart, each cell is still marked by hand, scores have to be added and read out, a form can be resubmitted after the round (no pens down), every reply sits in one spreadsheet the host could edit, and it doesn't touch the money. Pens Down folds spellings together, marks a pile with one tap, sends scores to every phone and locks sheets at pens down.

**Fails where:** paper's marking, totals and money; the apps' answer formats, equipment and monthly cost. The only service seen that takes entry by card and pays winners is a quiz company's own hosted nights ([Quizzymaster](https://www.quizzymaster.co.uk/quiz/)), not something a freelance host can use.

## Positioning

For pub quiz hosts who run a weekly quiz on paper, Pens Down is a quiz night on everyone's phone that keeps real typed answers, marks a round in a minute and pays the pot by itself. Unlike SpeedQuizzing or Kahoot, it doesn't turn the quiz into multiple choice or need a laptop and a projector, it costs nothing a month, and it handles the entry fee and the prize.

## Why this needs Polkadot

- **Sheets nobody can change after pens down, not even the host.** Each sheet is written to a contract on Paseo before pens down, and the contract refuses anything after it. On paper and in apps, "what did we hand in?" is the host's word.
- **Sealed on a public chain.** Answers are encrypted to the host's key before they leave the phone, so the next table can't read them from the chain, and a fingerprint of each sheet lets the team prove later that the host marked what they wrote.
- **The pot belongs to the rules.** Entry fees go into the contract, the split is fixed before the first question, ties split exactly, and winners collect from the contract. No glass of cash, no "I'll transfer it tomorrow", no company holding the money.
- **Live without a server.** Round open, pens down, "8 of 10 handed in" and phones that wander off the sheet move between phones on the People chain's statement store; the contract is the fallback.
- **In the Polkadot app.** Every team gets the quiz's room in Chats, can answer and hand in there, and hears "Round 4 is open" and "You're second, $26.40" there.

## Scenario

Tuesday 22 December, The Wheatsheaf. Host: **Dev**. Six rounds of eight questions, $2 a head, 70/30. Demo mode plays exactly this.

| Team | Captain | Players | Paid |
|---|---|---|---|
| Quiz Team Aguilera | Priya | 4 | $8 |
| Les Quizerables | Tom | 5 | $10 |
| Universally Challenged | Hannah | 3 | $6 |
| The Mitochondria | Kwame | 4 | $8 |
| Agatha Quiztie | Rosa | 2 | $4, in cash to Dev (on paper) |
| Sofa So Good | Ben | 4 | $8 |

Pot: 22 players, **$44**.

- **7:45 pm** Dev makes the night and puts the link on the TV. Captains join and pay as they sit down. Rosa's team has no Polkadot app, so she hands Dev $4 and he adds Agatha Quiztie as a paper team.
- **8:00 pm** Round 1 (General knowledge) opens. All six hand in; Dev says pens down at 8:07 and marks it in about a minute.
- **Round 3** Kwame's phone was away from the sheet for 40 seconds; Dev sees the note, looks over, sees a pint menu, carries on. Question 1 ("Capital of Mongolia") lands in two piles: "Ulaanbaatar" (four teams, with "Ulan Bator" and "ulaanbaatar" folded in) and "Beijing" (Ben). He taps the first; Ben's pile stays wrong. Rosa's paper sheet says "Ulanbatar", and he ticks it by hand on the same screen.
- **Round 5** Ben's team hands in late; after pens down their sheet can't go in, and the room tells Ben so. Sofa So Good score 0 for the round, as on paper.
- **9:55 pm** Six rounds marked. Les Quizerables 39, Quiz Team Aguilera 37, The Mitochondria 37, Universally Challenged 31, Sofa So Good 28, Agatha Quiztie 19. Dev taps Finish and pay: Les Quizerables are owed $30.80; Quiz Team Aguilera and The Mitochondria tied second and share $13.20, $6.60 each. Tom collects from his room before the last bus.
- **Without Pens Down:** about 40 minutes of marking at the bar, Hannah's "Ulan Bator" marked right on one sheet and wrong on another, a tie for second settled by a coin toss, $44 in coins counted on the bar.

## Scope

- **Core action:** a team hands in a sealed sheet before pens down, and the host marks the round by groups.
- **Features**, each traced to research:
  1. Make a night (rounds, questions, entry, split, finish-by) and a join link and code. (Job story: Priya at the door; complaint 9 on host time.)
  2. Join and pay entry in one step. (Cash in card-only pubs; job story "at the door".)
  3. The answer sheet: type answers, hand in, change until pens down; also in the room in Chats. (Complaints 4, 22.)
  4. Pens down: every sheet locks on chain. (Complaints 10, 13, 16.)
  5. Mark by groups: answers grouped by spelling, one tap per group, half-right never. (Complaints 1, 2, 14 to 16; Kahoot's "accept other answers" in the teardown.)
  6. Live table and results, with each team's ticks; payout by rank with exact ties; collect. (Complaints 3, 19; job story Tom.)
- **Non-goals:** writing questions (hosts write their own; Pens Down never sees the questions); a projector mode beyond a big-screen table; speed points; half marks; picture rounds; a rollover or gamble round.
- **The largest thing on screen:** on a team's phone, the answer sheet while a round is open and their score once it's marked; on the host's phone, "8 of 10 handed in" before pens down and the answer groups after.

## Stack

| Area | What it does for the person | Package and call | Permission | When missing |
|---|---|---|---|---|
| `contracts` | Holds the night, the sheets and the marks; refuses a sheet after pens down; pays the pot by rank | `PensDown.sol`; `ReviveApi.call` reads, `Revive.call` writes (`create`, `join`, `openRound`, `handIn`, `pensDown`, `mark`, `finish`, `cancel`, `withdraw`) | ChainSubmit, asked at the first write | Outside the host: demo mode on the in-memory fake |
| `assets` | Entry in CASH: the team allows the contract to take exactly its entry and joins in one batch; balances read from Asset Hub | `assetHub.tx.Assets.approve_transfer` batched with `Revive.call` in `Utility.batch_all`; `assetHub.query.Assets.Account` | Same | Shows how to get test CASH |
| `statements` | Live signals: round open and closing, "handed in", and "phone away from the sheet" | `@parity/product-sdk-statement-store` `StatementStoreClient` submit and subscribe on `pens-down/v1/live/<quiz>` | Statement allowance | Polls the contract every 5 s; away notes aren't shown |
| `app` | The quiz's room in Chats: rounds open, answer by typing "4 Ulaanbaatar", hand in, results; notifications when a round opens and when you've won | Worker with `getChatManager` (`registerRoom`, `sendMessage`, `subscribeAction`), `getNotificationManager().push` | Notifications, asked when a team joins | The page alone |

**Depth:** `algorithm` (answer grouping: normalisation plus a bounded Damerau-Levenshtein merge, deterministic and order-independent, property-tested; payout by rank with exact ties), `crypto` (sheets sealed to the host's X25519 key with XChaCha20-Poly1305, and a keccak commitment on chain), `multiparty` (open, handed in, pens down, marked, finished or cancelled, with finish-by and refunds both ways), `realtime` (statement store with contract polling as fallback).

**Prototype pattern used:** Mandate's worker pattern from `docs/research/prototypes.md` (a room per thing, a status room, state in host storage, numbered text options on Android), as Sign Off and Reserved used it; and Shawn Tabrizi's `polkadot-chat-agents` UX rules (acknowledge every message, one-shot options).

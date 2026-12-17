# Open Books: product

Run a fund that OpenGov voted for the way the voters were promised: the budget lines are fixed in the fund before the vote and the referendum pays to that fund, every payout needs two different curators to sign it from the fund's room in the Polkadot app's Chats, nobody can sign money to themselves, and anyone can read every payout, against its line, the moment it's made.

Category: community and governance (yesterday's daily site, Sign Off, was work and money; the day before, Fair Shake, local sport).

## Pitch

**Person:** a curator of a small OpenGov-funded program. Ana is one of three curators (with Tomasz in Kraków and Joy in Manila, whom she has never met) of an education fund that Polkadot's OpenGov approved for 2027: $60,000 in budget lines for guides, workshops and translations, plus capped pay for the three curators. Every week someone who did the work asks to be paid: Kemi in Lagos for a workshop, a translator in São Paulo for a chapter. Two curators have to sign each payout, and every quarter they have to show voters where the money went.

**Problem, in their own words:**
- On a bounty whose curators split the money among themselves: the design "effectively turns them into both judge and beneficiary of their own work", with roughly 80% going to curator-controlled addresses. ([forum, 14 Dec 2025](https://forum.polkadot.network/t/a-case-study-in-misaligned-incentives-the-polkadot-ux-bounty/16275))
- On a curator who is paid by the bounty and also prepares its multisig calls: "Why did Coinstudio receive $2,000 in 2024 as curator and is now being paid $3,400 per month?" The last detailed report was from March 2025. ([forum, 22 Dec 2025](https://forum.polkadot.network/t/coinstudio-paid-3400-per-month-as-curator-excuse-me/16442))
- "there have been last minute payments a few days ago exceeding 10,000 DOT for curators", with "zero transparency reporting to justify these payouts" ([forum, 29 Dec 2025](https://forum.polkadot.network/t/legal-bounty-shady-last-minute-payments-when-shutting-down/16518))
- "Quarterly reports describe what was spent. They cannot establish what was promised." "All of this complexity already exists; it's just off-chain, undocumented and unauditable." ([forum, 26 Jul 2026](https://forum.polkadot.network/t/bounty-22-was-close-to-the-good-case-we-still-cant-verify-it/18253))
- A bounty audit: "Reporting was rare and informal." "Reports have been delayed for months, and the quality is weak." ([Bounty Compliance Audit, 4 Sep 2025](https://forum.polkadot.network/t/bounty-compliance-audit-september-2025/14755))
- The curators' own tools come and go: the PAPI team announced that "Multix will stop working on January 1, 2026", because the bounty that paid for it lost its funding. ([forum, 23 Dec 2025](https://forum.polkadot.network/t/multix-sunset-announcement-jan-1-2026/16454/2))

**Two sides, and who adopts it first:** curators get less admin and a report that writes itself; voters get rules that hold. The scandals above were caused by curators, and those curators won't pick this up on their own. Voters will make them: an aye can be conditional on "the money goes to an Open Books fund", the way voters already ask for milestones. Honest new curator groups pick it up because it is the quickest way to pay people and the only report they never have to write.

**How often:** every week. Payout requests arrive weekly; each needs two signatures; the community asks about spending in every quarterly review and in the forum threads above.

**What they use today:** a curator multisig on the Bounties and ChildBounties pallets, signed through Signet, Mimir or Polkadot.js (Multix closed on 1 January 2026); a Telegram or Element group to ask "can you sign child bounty 412?"; a spreadsheet of payouts and quarterly reports in Google Docs or HackMD.

**Why those fail them:**
- **The multisig tools** now store call data and list pending approvals, but only for someone who opens them. Nothing in them knows the budget, so they can't say which line a payout draws on or whether it's already overspent.
- **The chat group** holds the approvals, the reasons and the receipts, and none of it is on chain.
- **The reports** come months later and can only say what was spent, not whether it matched what voters approved. Child-bounty payouts are public on Subsquare, but as a list of transfers, not against a budget.
- **Nothing** stops a curator signing a payment to a second account of their own, or one person holding two of three keys.

**How the two guarantees hold (not just reported):**
1. **The budget is the one voters voted on.** The curators create the fund before they submit their referendum. Its lines (Guides $18,000, Workshops $6,000, ...) are fixed when the fund is created and no function can change them. The referendum's treasury spend pays to the fund's own address. The fund page reads the referendum and its proposal from Asset Hub, checks that the spend names this fund, and shows "Referendum #N proposes $60,000 to this fund, whose lines were fixed before the referendum was submitted". A fund that no referendum pays says so plainly: "Not funded by a referendum". So voters vote on a fund whose lines they can read, and nobody can change those lines afterwards. On Paseo, OpenGov is live on Asset Hub but has seen only two referenda, both timed out, and no treasury spend has ever been paid (probe, 17 Dec 2026). The demo fund's page reads the chain the same way and says honestly what it finds there, and its test money is labelled as a top-up, not a treasury spend.
2. **Nobody signs money to themselves.** Curators hold their seats as verified people: the contract checks the Polkadot app's proof of personhood for the fund's own context, which gives each human one alias. Payees who are verified people in the app prove it the same way when they ask to be paid; the contract refuses a signature whose alias matches the payee's. A payee who isn't verified (a company, a new user) can still be paid, but then every curator has to sign, so one curator can't slip a payment to a second account of their own past the others. Curators' own pay comes only from the "Curators" line, whatever account it goes to.

### Beats the obvious alternative
The obvious alternative is **the curators' multisig, signed in Polkadot.js, coordinated in Telegram, reported in a quarterly HackMD**.

**The old way, paying Kemi $400 for a workshop (one to five days, plus the report):**
1. Kemi messages Ana on Telegram with her invoice.
2. Ana builds the payout in Signet or Polkadot.js, signs the first approval, and asks in the curators' group: "can someone sign the Kemi payout?"
3. She waits for Tomasz or Joy to open Signet, find the pending approval and sign; usually someone has to nag in Telegram first.
4. With child bounties, Kemi then waits out the claim delay and claims it herself.
5. Ana adds a row to the spreadsheet. Three months later she writes the quarterly report; voters can't tell which budget line it came from or whether that line is overspent.

**The same with Open Books (one minute for Kemi, two taps for each curator, paid at once):**
1. Kemi opens the fund in the Polkadot app, taps "Ask to be paid", picks the line "Workshops", types $400 and "Lagos workshop, 14 Jan, 32 people", links her write-up, and approves once. As a verified person in the app, her request carries her personhood alias, so two curators are enough.
2. Tomasz and Joy each get a message in the fund's room in Chats: "Kemi asks for $400 from Workshops ($2,600 of $6,000 left). Reply 1 to sign, 2 to read it, 3 to say no."
3. Tomasz replies 1 and approves in the app.
4. Joy does the same. Her signature pays Kemi $400 in CASH from the fund there and then, and takes it off the Workshops line.
5. Anyone, curator or voter, sees it on the fund's page straight away: the line, what's left on it, the purpose, the link, who signed. The quarterly report is that page.

**What they get in the first minute that the old way can't give:** a payout request arrives as a message in the chat they already read, with the budget line it draws on and what's left there; replying 1 is the whole signature, and the second one pays. And the rules voters were promised are enforced, not reported: a payout can't exceed what's left on its line, curators' own pay comes only from the "Curators" line and never with their own signature, each curator seat is held by a different real person, and nobody signs a payout to themselves. Polkadot is what makes each true: the fund's lines are fixed before the referendum and its money comes from that referendum's treasury spend on Asset Hub, which the page reads; the contract keeps the lines and the signing rule; proof of personhood keeps one human to one seat; CASH pays Lagos and Kraków in the same second; and the app's Chats is where the curators already are.

## Originality
- **Shape:** `civic`, from the untried list: it reads and acts on real public decisions (an OpenGov referendum, its treasury spend) and makes the people who spend public money follow what was approved, in the open.
- **Nearest earlier sites:**
  - `show-of-hands-dec08` (one group question, one hand each): a vote with no money behind it. Open Books starts after the vote, from a real referendum, and governs the spending that follows.
  - `sign-off-dec16` (a freelancer and her client, one job's money held until the client signs off or a clock runs out): one buyer releases one job's price to one seller. Open Books is public money with a budget voters approved: many payees, payouts checked against budget lines, two distinct people per payout, no self-payment, and a public ledger. The product is the budget being kept, line by line; signing is how a payout gets through it.
  - `settle-tab-dec06` (split one bill among friends): private money among friends, once.
- **Signature interaction:** the budget sheet. Each line of the approved budget is a bar showing what voters approved, what's spent and what's left; a request waiting for its second signature sits on its line as a dashed slice. When the second curator signs, the slice fills in, the line's remaining figure runs down, and the payout drops into the line's list with the two signatures beside it.
- **Not "like an earlier site, but for X":** no earlier site reads governance, keeps a budget, has roles, or uses personhood to keep signers distinct.

## Pitch review

### 17 Dec 2026, fourth review (Open Books, reworked), word for word

**Pitch review: Open Books (17 Dec 2026)**

I read the "Pitch" and "Originality" sections of `/home/user/daily-polkadot-sites/apps/2026-12-17-open-books/PRODUCT.md`, then `/home/user/daily-polkadot-sites/docs/ideas.md` and the section "What the owner wants" in `/home/user/daily-polkadot-sites/docs/review-prompt.md`.

**1. The person**

Yes, this is a real and specific person: a curator of a small program paid for by OpenGov, signing payouts weekly with co-curators they have never met. I can picture Ana, the Telegram nag ("can someone sign the Kemi payout?") and the overdue HackMD report. The weekly frequency holds up because payees ask to be paid every week and every payout needs two signatures.

The quoted complaints show real pain, sourced and dated, and they are recent. But look at whose pain it is. Almost every quote comes from **voters and auditors** angry at curators, not from curators. Only the Multix shutdown and the "reports are rare" audit touch the curator's own week. So there are two people here:
- **The curator** has a moderate, weekly pain: chasing co-signers, keeping a spreadsheet, writing reports late.
- **The voter** has the sharp pain: they can't verify that the money matched what was promised.

The pitch admits that the curators who caused the scandals will never adopt this, and that voters have to force them to. That is honest, but the adoption story depends on something nobody has done yet: voters making their aye conditional on the fund being an Open Books fund. The market is also tiny, a few dozen curator groups. For a daily site that's acceptable. For "a real product" it is the risk to name.

**2. The obvious alternative**

What they do today:
- **Who signs:** a curator multisig on Bounties or ChildBounties, signed in Signet, Mimir or Polkadot.js.
- **Where they coordinate:** a Telegram or Element group.
- **Where they keep records:** a spreadsheet, plus a quarterly HackMD.

Doing it that way:
- Kemi DMs an invoice.
- Ana builds the call in Signet and signs, then pings the group.
- Tomasz opens Signet a day later and signs. With child bounties, Kemi then waits out the claim delay and claims the money herself.
- Ana adds a spreadsheet row. Three months later someone writes a report that nobody can check against a budget.

None of this is broken, it's just slow and blind. Mimir and Signet already list pending approvals and keep call data, so "you'll see a request" alone isn't new.

Where Open Books is clearly better in the first minute:
- **The curator** gets a message in a chat they already read, with the budget line and what's left on it ("$2,600 of $6,000 left"). Replying 1 and approving in the app is the whole signature, and the second signature pays at once. Today's multisig tools don't know about the budget at all.
- **Kemi** sends one form and gets paid in the same minute, with no claim delay.
- **A voter** sees a page with each payout against its line as soon as it's made, instead of a report months later.

These are differences each person feels. They don't need to care about crypto. And this audience lives inside Polkadot governance, so "why Polkadot" isn't a crypto-fan argument here: the referendum, the treasury spend, the rules in a contract and the personhood check are the product.

Where it adds friction or overclaims:
- **Budget lines can never change.** Real programs move money between lines. A team that underspends on translations and overspends on workshops has to start a new fund and referendum. Curators will push back. The pitch should say plainly that this is the trade-off and why voters want it.
- **"The quarterly report is that page" goes too far.** The page shows spending against the lines. Voters also want to know what the money achieved. It removes the accounting part of the report, not the whole report.
- **The personhood guarantee is the shakiest technical claim.** "The contract checks the Polkadot app's proof of personhood for the fund's own context" has to be true on chain. If a pallet-revive contract can't verify the alias proof (a precompile, a People-chain read, or a proof checked in the contract), then "nobody signs money to themselves" becomes "the page says so". That is exactly the reported-not-enforced failure the pitch attacks. Probe this before writing any UI.
- **The headline guarantee can't be shown on Paseo as planned.** Paseo has seen only two referenda, both timed out, and no treasury spend has ever been paid. The demo fund will honestly say "Not funded by a referendum", so the owner's first look at the main promise is a disclaimer. The fix: actually submit a Paseo referendum whose proposal is a treasury spend naming the demo fund's address. The page reads the proposal and preimage whether or not it ever passes, so "Referendum #N proposes $60,000 to this fund, whose lines were fixed before it was submitted" becomes a real on-chain read. The money can stay a labelled top-up.

**3. Originality**

This is a new kind of product. The shape is `civic`, which no earlier site has tried. It is not retired, and none of the last three sites used it:
- Room Draw: `group-link`
- Fair Shake: `group-link`
- Sign Off: `market`

The nearest site is Sign Off (money held in a contract, released on a signature), so check that it isn't "Sign Off, but for DAOs". It isn't. Sign Off is one buyer releasing one price to one seller. Open Books is about the budget being kept:
- it reads real governance state;
- it has budget lines that can't be changed;
- it has roles (curators, payees, voters);
- it uses personhood to keep signers distinct;
- its ledger is public.

Signing is just how a payout gets through. It is also chat-first in practice. The budget sheet, with a dashed slice that fills in on the second signature, is a fitting signature interaction, not decoration.

**4. Would the owner be excited?**

Very likely yes. It is the closest any pitch in the ledger has come to what she asked for.

- **Well researched:** dated forum threads, an audit, the Multix shutdown, and a Paseo check of the referendum state.
- **Not a toy:** real public money, real roles and real misuse it prevents.
- **Deep ecosystem ties:** it uses all of these together, each doing real work:
  - OpenGov referenda and treasury spends on Asset Hub
  - a contract holding the budget lines and the signing rule
  - proof of personhood
  - CASH payouts
  - Chats as the place where signing happens
- **Deep app integration:** "Reply 1 to sign" in the fund's room, with the money moving from the chat, is almost word for word her product-chat example.

Two things could still turn her "yes" into a Fair Shake-style "no":
1. The demo's main claim shows up as "Not funded by a referendum".
2. The personhood rule turns out to be checked by the page, not enforced by the contract.

A third, smaller risk: this is dense. A stranger needs to get "public money, budget lines voters approved, two real people per payout" from one hero screenshot. That has to be designed from the start, not added at the end.

**Verdict: build.** First, prove that the contract can verify personhood aliases on chain, or drop and rewrite that guarantee. Second, submit a real Paseo referendum naming the demo fund, so the "lines fixed before the vote" check is a live read rather than a disclaimer.

### 17 Dec 2026, third review (Open Books, first version), word for word

**Pitch review: Open Books (2026-12-17)**

**1. The person**

Ana is real and easy to picture. OpenGov bounties and treasury-funded programs have curators in different countries who have never met. They sign payouts through a multisig and get asked in the forum where the money went. Payout requests arriving every week is believable for an active program, and the quarterly review is a moment curators can't avoid. The audience is small (a few dozen curator groups), but it is specific. Nobody has to invent this person.

The quotes show real pain, but mostly not Ana's. They fall into two groups:
- **Ana's own pain:** the Talisman list (passing call data by hand, can't rotate signers, Polkadot.js) and "reports have been delayed for months". This is admin pain, and it is real. But the Talisman list is from July 2023. Multix and Signet have since fixed much of it: they store call data and show pending approvals. Using that quote as current pain overstates the gap.
- **The voters' pain:** "can't establish what was promised", 10,000 DOT of last-minute curator payments, a beneficiary paying a director. This is real anger, but it belongs to voters, and the curators in those threads are the problem.

So this is a two-sided product: Ana gets less admin and a report that writes itself, and voters get enforcement. That is a strength. But the pitch should say plainly that adoption comes from voters. OpenGov makes "funds go to an Open Books fund" a condition of approving the money. The curators who caused the scandals will never pick it up voluntarily.

**2. The obvious alternative**

The alternative is the one the pitch names: a curator multisig in Multix or Signet (or Polkadot.js), a Telegram group, a spreadsheet, and a HackMD report. Done that way:
1. Kemi DMs her invoice.
2. Ana creates the child bounty or transfer in Multix and pings the group.
3. Signet or Multix shows Tomasz the pending approval if he happens to open it. Otherwise someone nags him in Telegram.
4. He signs, and Kemi waits out the claim delay.
5. The row goes in a spreadsheet. Three months later someone writes prose that nobody can check against the proposal.

Child-bounty payouts are already public on chain (Subsquare lists them). So "anyone can see every payout" is not new on its own.

What Open Books adds that a person would notice in the first minute:
- **For curators:** the request arrives in a chat they already read. It names the budget line and what's left on it. Signing is reply 1 plus one approval. That is clearly better than opening a developer tool, even next to Signet.
- **For voters:** the budget sheet, with each approved line, what's spent and what's left. Today nobody can see this anywhere. It is the single clearest improvement.
- **For Kemi:** one minute and paid on the second signature, instead of chasing someone and then claiming. Dropping the claim delay is fine here, because two distinct signers replace that safety window.

The "why Polkadot" reasons are mostly felt, not crypto-fan reasons. The money is already on chain (a treasury spend on Asset Hub), the curators are already in the app, and stablecoin pay to Lagos and Kraków in the same second matters to Kemi. The chain doesn't add steps here; it removes the Telegram nagging and the report.

Two claims, though, are not backed by the design as written, and both are central:
- **"The rules voters were promised are enforced."** A referendum doesn't contain structured budget lines. The proposal text lives off chain. If the curators type the lines into the contract after the vote, voters are trusting the curators exactly as they do today. The claim only holds if the fund and its lines exist before the vote and the referendum's treasury spend pays to that fund's address. Then voters are voting on a contract whose lines they can read. The pitch must say this, and the site must read a real referendum and spend (or show that binding), or "civic" is a costume.
- **"Nobody can sign money to themselves."** A curator can paste a second account as the payee. Personhood on the curator seats alone does nothing against that. The rule is only real if payees also prove personhood in the same context, so the contract can see that payee and signer are the same human. That costs payees like Kemi an extra step, and the pitch needs to accept it and say so. Otherwise drop the claim.

**3. Originality**

`civic` has never been used. The last three sites are `group-link` (Room Draw, Fair Shake) and `market` (Sign Off), so there is no clash and no retired shape.

The nearest overlap is Sign Off: money held until a signature releases it. But the central thing here is different. Sign Off is one job between two private parties. Open Books is a public budget with lines, many payees, a distinct-signers rule, roles and a public ledger. It is not "Sign Off, but for DAOs". It is a new kind of product next to the earlier sites: the first to read governance, the first with roles, and the first to use personhood to keep signers apart rather than to stop poll stuffing. The budget sheet, with a dashed slice that fills in on the second signature, is a signature interaction that carries real information. It is not decoration.

**4. Would the owner be excited?**

Very likely yes, more than for any earlier pitch. Against her words:
- **"Actually well-researched products":** the forum citations are real and specific.
- **"Obvious ways they tie into the entire polkadot ecosystem":** OpenGov, the treasury, Asset Hub, contracts, proof of personhood, stablecoin payouts and Chats all do load-bearing work.
- **"Deep, deep, DEEP integration with the polkadot app" and a "product chat" bot:** "Kemi asks for $400 from Workshops ($2,600 of $6,000 left). Reply 1 to sign" is exactly the interactive chat bot she described.
- **Her Fair Shake complaint, "doesn't serve an actual purpose":** this one answers it. Spending public money is a purpose people argue about on the forum every month.

What would make her say no:
- **A fake fund on Paseo.** If the build ends up a mock fund with made-up lines and no visible link to a real referendum, it becomes a toy with governance words on it.
- **A thin chat.** If the chat is a single notification instead of the main way to sign, it fails her chat point.
- **A hollow headline promise.** If "enforced, not reported" turns out empty for the reasons in section 2, an informed reviewer from the Polkadot community will spot it at once.

The idea is strong. What is weak is the pitch's account of how the two headline guarantees actually hold. Those must be settled before code, because the contract design depends on them.

Verdict: rework: show how each fund's budget lines are tied to the referendum that funds it (the fund is created before the vote, the treasury spend pays to its address, and the site reads a real referendum); make "no self-payment" real by checking the payee's personhood against the signers', or drop the claim; and replace the 2023 Talisman quote with curator pain that is current next to Multix and Signet.

### 17 Dec 2026, second review ("Two to Sign", an open-source project fund; summary, the pitch was replaced)
The numbers didn't add up (60 backers at $5 a month can't pay people weekly), half the quotes were about sports clubs, it ignored why fiscal hosts exist, "backers see nothing" was false next to Open Collective's public ledger, adoption was unaddressed and it overlapped Sign Off. The reviewer suggested aiming at people already in the Polkadot app who handle shared money with several signers, such as OpenGov bounty curators, whose money comes from the on-chain treasury.

Verdict: rework.

### 17 Dec 2026, first review (a walking club's treasury in Malta; summary, the pitch was replaced)
Place and currency didn't match, no money flowed in or out for members, personhood wasn't justified for a known three-person committee, and it was too close to Sign Off's "a signature releases money".

Verdict: rework.

## Job stories
1. **When** someone who did the work asks to be paid, **I want** to see which budget line it comes from and what that line has left, and sign from the chat I already read, **so I can** pay them the same day without opening a multisig tool.
2. **When** I've done a workshop or a translation for the program, **I want** to ask for the money in one minute and see when each curator has signed, **so I can** stop chasing curators in Telegram.
3. **When** I voted for a program, **I want** to see each approved line drain as money is paid, with who signed and what for, **so I can** tell whether it kept its promise without waiting for a quarterly report.
4. **When** I'm a curator, **I want** the rules to stop any of us paying ourselves or overspending a line, **so I can** sign quickly without fearing I'm part of the next forum scandal.

## Complaint mining
Every line is a person's own words, with where and when. Grouped by what hurts.

**Curators paying themselves, or paying without the community seeing why**
1. "effectively turns them into both judge and beneficiary of their own work" ([UX bounty case study, forum, 14 Dec 2025](https://forum.polkadot.network/t/a-case-study-in-misaligned-incentives-the-polkadot-ux-bounty/16275))
2. "Why did Coinstudio receive $2,000 in 2024 as curator and is now being paid $3,400 per month?" ([forum, 22 Dec 2025](https://forum.polkadot.network/t/coinstudio-paid-3400-per-month-as-curator-excuse-me/16442))
3. "there have been last minute payments a few days ago exceeding 10,000 DOT for curators" ([Legal bounty, forum, 29 Dec 2025](https://forum.polkadot.network/t/legal-bounty-shady-last-minute-payments-when-shutting-down/16518))
4. "just before the bounty was closed, one of its members paid themselves over 100K DOT" ([Bounty 22, forum, 24 Jul 2026](https://forum.polkadot.network/t/last-minute-100k-dot-payout-before-bounty-22-pal-closure/18237))
5. "how was this approved by the curators?" (same thread)

**Reports that come late, or can't show what was promised**
6. "Quarterly reports describe what was spent. They cannot establish what was promised." ([forum, 26 Jul 2026](https://forum.polkadot.network/t/bounty-22-was-close-to-the-good-case-we-still-cant-verify-it/18253))
7. "Reports have been delayed for months, and the quality is weak." ([Bounty Compliance Audit, 4 Sep 2025](https://forum.polkadot.network/t/bounty-compliance-audit-september-2025/14755))
8. "65% of bounties lack monthly reports." and "60% have no live tracking systems" ([Bounty Reform, forum, 10 Oct 2025](https://forum.polkadot.network/t/bounty-reform-building-accountable-mission-driven-systems/15380))
9. "Transparency should be a basic requirement for treasury-funded initiatives." ([Bounty 22, forum, 24 Jul 2026](https://forum.polkadot.network/t/last-minute-100k-dot-payout-before-bounty-22-pal-closure/18237))
10. "Right now that visibility does not exist in public" ([request for an accounting of community funds, forum, 30 Jun 2026](https://forum.polkadot.network/t/request-to-the-pcf-a-public-roadmap-and-a-full-accounting-of-community-funds-for-the-polkadot-app/17982))

**Voters approving money and never checking what came of it**
11. "voted Aye on a promise that was never delivered." ([PixelProof, forum, 7 Feb 2026](https://forum.polkadot.network/t/pixelproof-and-the-cost-of-a-careless-aye/16974))
12. "It requires voters who check the code, ask what already exists, and hold proposers to what they promised." (same thread)

**The tools curators sign with come and go**
13. "Multix will stop working on January 1, 2026" ([PAPI team, forum, 23 Dec 2025](https://forum.polkadot.network/t/multix-sunset-announcement-jan-1-2026/16454/2))

What it adds up to: the money is already on chain, but the promise (the budget) and the decisions (who signed what, and why) are not. Open Books puts both on chain, next to the money.

## Alternatives
Teardown of what curators and voters use today, on the job "pay Kemi $400 from Workshops, and let voters see it".

| Alternative | Steps to pay Kemi | What it makes easy | Where it fails this job |
|---|---|---|---|
| Bounty or child bounty, signed in [Polkadot.js](https://polkadot.js.org/apps/) | Curator proposes a child bounty, a second curator signs the multisig call, then the claim delay, then Kemi claims | It's the official route, and payouts are public | No budget lines, so nobody can see what a payout draws on or what's left; nothing stops self-payment; signing is a developer tool on a computer |
| [Mimir](https://mimir.global/) or Signet multisig wallets | One curator builds the call; others open the app, find it, sign | Pending approvals are listed, call data is stored | Only someone who opens it sees anything; it knows nothing of the budget or of who the payee is |
| A Telegram or Element group plus a spreadsheet | "Can someone sign the Kemi payout?", then a row in a sheet | Everyone is already there | None of it is on chain or tied to the money; it's the record that goes missing in every complaint above |
| [Subsquare](https://polkadot.subsquare.io/) and Polkassembly pages for bounties | Read only | Lists bounties, child bounties and payouts | A list of transfers, not a budget; no "what's left on Workshops" |
| Milestone tools such as Treasury Guardian ([referendum 1794](https://polkadot.polkassembly.io/referenda/1794)) | Proposer reports a milestone; payout follows review | Ties money to milestones for one proposal | A proposal's milestones, not a program's running budget with many payees and curators |

**Positioning against them:** Open Books doesn't replace OpenGov or the treasury: the referendum still decides, and its treasury spend still pays out. It replaces the multisig plus the chat group plus the spreadsheet, for the months after the vote.

## Positioning
For curators of a program OpenGov funded, and the voters who approved it, Open Books is the fund's public budget sheet: people ask to be paid from a line, two curators sign in the Polkadot app's chat, and the line drains in public. Unlike a bounty multisig and a quarterly report, the lines voters saw are the lines that are spent against, and nobody can sign money to themselves.

## Why this needs Polkadot
- **OpenGov and the treasury are on Asset Hub,** so the page reads the referendum that funded the fund, checks its treasury spend names the fund's address, and shows that next to the lines.
- **Proof of personhood** in the Polkadot app gives each human one alias per product, so the contract can refuse a signature from the payee's other account and one person holding two curator seats. No other chain has this for an ordinary app user.
- **CASH and the app's Chats:** payouts in a dollar coin, signed from the chat the curators already read, by people who've never met in three countries.

## Scenario
The demo plays this story with these names and amounts, the same way every time.

The **Polkadot education fund 2027** was approved by referendum for $60,000 in five lines: Guides $18,000, Workshops $6,000, Translations $9,000, Events $21,000 and Curators $6,000. Its curators are **Ana** in Lisbon, **Tomasz** in Kraków and **Joy** in Manila; two of three sign each payout.

In its first weeks: **Kemi** in Lagos was paid $1,200 from Workshops for three workshops in Accra (Ana and Joy signed). **Rafael** in São Paulo, who isn't verified in the Polkadot app, was paid $2,400 from Translations, so all three curators signed. Ana's January pay of $1,500 came from Curators, signed by Tomasz and Joy, never by her. A $5,000 conference deposit Kemi asked for from Events was turned down by Tomasz and Joy.

Then the moment the demo shows, in four steps:
1. Kemi asks for $400 from Workshops for two validator workshops in Lagos. As she types, the Workshops bar shows a dashed slice and "$4,400 left after this".
2. Ana gets it in the fund's room and signs: one of two.
3. Tomasz signs: it pays Kemi $400 in CASH there and then, and Workshops runs down to $4,400.
4. Any voter opens the fund and sees the line, the payout, what it was for and who signed.

## Scope
**In:** one fund contract per program with fixed lines, a curator list and a threshold; asking, signing, saying no, withdrawing, expiring after 30 days; personhood checks on asking and signing; curators' pay only from their line; top-ups labelled apart from OpenGov money; noting and reading the referendum; the fund page; the chat bot with one room per fund; the sample fund.

**Out, on purpose:** creating a fund from the page (a fund is deployed once per program, before its referendum; the test fund was deployed by CI); changing lines or curators after creation (that's the point); paying in anything but CASH; multi-currency budgets; reports as PDFs (the page is the report).

## Stack
- **Contract:** `contracts/OpenBooks.sol` on pallet-revive (Paseo Asset Hub), with a Foundry test suite and a fuzz test that a line never overspends. CASH through the pUSD asset's ERC20 address: approve then `topUp`, payouts with `transfer`.
- **Identity:** the personhood precompile (`personhoodStatus`, at `0x…0a010000`), as Parity's prototypes call it (`docs/research/prototypes.md`), read by the contract on `ask` and `sign`, and by the page to say how many signatures a request will need.
- **Governance:** the page reads `Referenda.ReferendumInfoFor`, `Preimage.PreimageFor` and `Treasury.Spends` on Asset Hub (`src/chain/governance.ts`).
- **App:** the page in the Polkadot app with its signer, host storage and theme; a product chat worker (`src/worker`) with one room per fund and numbered text options, following Mandate's worker and the room rules of Shawntabrizi/polkadot-chat-agents (MIT), plus a status room as RECIPE.md section 4c asks; notifications three days before a request runs out unsigned; the person's username from the app.

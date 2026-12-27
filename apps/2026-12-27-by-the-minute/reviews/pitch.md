(Third review of the day. The owner said on 27 December that recent sites are too specific, so the three pitches were made general, and the reviewer was asked who could set each one up in place of the question about one person. The two reviews before it are in pitch-round-1.md and pitch-round-2.md. What follows is the reply as it came.)

# Pitch review, 27 Dec 2026

Sources: the pitches, ideas.md, owner.md, owner-note.md, tools-today.md. Points marked (my judgement) are not in those files.

## Off the Top

1. **Who can use it:** Yes, for almost anyone paid by customers, and setup is only names and percentages.
   - A band splitting gig fees: holds up.
   - A solo tutor keeping 25% for tax: holds up.
   - A salon of three: breaks as pitched. "40% to Sam" on one shared link pays Sam for haircuts Sam didn't do. It needs one link per person or per kind of job.
2. **Frequency:** Yes, at every payment, so several times a week for most of these people.
3. **First minute:** They type the percentages and get a link, which beats dividing by hand later. Relay already does percentage cuts on every deposit, though only into the holder's own accounts. So the tax half is mostly covered and only Sam's half is clearly better.
4. **Why Polkadot:** Sam would lose the guarantee that the cut can't be lowered, and the tax date would become a setting the owner can undo, as in Relay. That is real but leaky: the owner can take cash or send a different link, and the rule never sees that money. Splits already does the fixed-percentage part on-chain.
5. **Shape:** Closest to Going Dutch (`split`), built two days ago, which also divides a payment between people as it lands. The purpose differs (rules the receiver set, not a shared cost), so it isn't a copy, but it would look and feel related. Not a retired shape.
6. **Return:** Money keeps arriving, but it divides itself, so there is little reason to open the product. The tax date and Sam checking the cut are the only pulls.

Main reason to say no: it only pays off if most customers pay through the link. The pitch is also silent on refunds and on what happens when Sam leaves but won't agree to a change.

| Person | First minute | Why Polkadot | Originality | Return |
|---|---|---|---|---|
| 4 | 3 | 3 | 3 | 3 |

## By the Minute

1. **Who can use it:** Yes, for anyone who sells time by phone. Setup is one rate and one link, the lightest of the three.
   - A language tutor: holds up.
   - A mechanic talking someone through a fault: holds up.
   - A lawyer taking short questions: works mechanically, but professional rules on fees and new clients may get in the way (my judgement).
   - The plumber and the vet are weaker examples. Plumbers often give free calls to win the job, and remote vet advice is restricted in some places (my judgement).
2. **Frequency:** Yes for the seller, who gets "quick questions" most weeks. Rarely for any one caller.
3. **First minute:** The seller sets a rate and has a link to paste as the answer to "can I just ask you something?". That is clearly better than a free call or an hour's minimum. Against Clarity.fm it saves the 15% fee and the wait of up to 14 days for payment. Against JustAnswer it removes the subscription trap.
4. **Why Polkadot:** Two strangers would lose the arrangement where neither has to trust the other. On a server, a company holds the money or the card, takes a fee and decides refunds. Here the limit is fixed, the seller is paid for time given, and the rest goes back without anyone's permission. This is a pass.
5. **Shape:** Closest to Nine Left (`prepaid`), where what isn't given stays yours, with a trace of Clocked On. Money running live between two people, with either able to stop it, is a new kind of product. Not a retired shape.
6. **Return:** The next question, through a link that stays in the seller's profile or messages. It depends on the seller already having people who ask, because the product brings no callers.

Main reason to say no: the meter doesn't know whether the call is still going. Someone who hangs up and forgets Stop pays up to their limit, and the call itself happens outside the product. The limit caps the damage, so this can be fixed in the build.

| Person | First minute | Why Polkadot | Originality | Return |
|---|---|---|---|---|
| 4 | 4 | 4 | 5 | 3 |

## Two Yeses

1. **Who can use it:** Yes. The group sets its own members, number of yeses and no-ask amount.
   - A PTA: holds up.
   - A sports team: holds up.
   - A family looking after a parent's costs: holds up.
   - It passes the owner's new test well, but only once the whole group is on the app.
2. **Frequency:** Uneven. A busy team or family spends weekly, while many clubs and PTAs may go a month without a purchase.
3. **First minute:** One person names the group and invites people, then waits for them to join and put money in. Nothing useful happens in that minute. "Ok to spend $60?" in the existing group chat is faster, even though one person holds the cash.
4. **Why Polkadot:** The strongest answer of the three. On a server, a company or a member would have to hold the fund, which is the exact problem. Safe already does this for crypto teams, so what's new is the chat and the plain words.
5. **Shape:** `chat-first` says where it lives, not what it is. Underneath, a closed group is invited, each member taps once, and the chain keeps the record, which is very close to the retired `group-link`. Its key moment, a payment waiting for a second yes, is already the signature interaction of Open Books. This is close to a fail.
6. **Return:** The next purchase, which arrives as a chat message. That is a good pull when the group spends often.

Main reasons to say no: it needs the whole group before it does anything, and it is an earlier product moved into chat. "Can't be frozen" is also overclaimed, because if enough approvers leave or lose their phones the fund is stuck. In its favour, it is nearest to the owner's request for a chat bot that lets you send money directly.

| Person | First minute | Why Polkadot | Originality | Return |
|---|---|---|---|---|
| 4 | 2 | 5 | 2 | 3 |

## Why this order

By the Minute works with one seller, one caller and one call. Off the Top needs most of a business's customers to pay through it, and Two Yeses needs a whole group to join. By the Minute is also the most original and gives design the most to work with, because the money visibly moves while people talk.

These should be settled before By the Minute is built:

- **Forgotten Stop:** ask "still talking?" every few minutes, and stop charging if either side doesn't answer.
- **Starting:** nothing runs until both have tapped Start, and an unanswered request returns the full limit.
- **Any seller, not one persona:** the first screen asks for a name, what you help with and a rate. Show it filled in for three different trades. Swap the plumber and vet for a language tutor and a consultant.
- **Chat:** put the request, Start, the running amount, Stop and the receipt in the Polkadot app's chat. The owner has asked for this repeatedly and the pitch doesn't mention it.
- **Honest wording:** replace "back the same second" with whatever the chain actually does when timed.

Ranking: By the Minute, Off the Top, Two Yeses
Verdict for By the Minute: build
Reason: Any seller of phone time can set it up with a rate and a link, it works from the very first call, and it lets two strangers pay and be paid for exactly the time given without a company holding the money.

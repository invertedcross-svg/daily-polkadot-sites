# Product review: Nine Left

Based on the phone screenshots and the chat transcript. The live link was not opened, so whether taps work, and how one screen leads to another, is untested.

## 1. First minute

I am Maren at 6:24. The screen says "Ten left, yoga classes, $150 unspent", with one large button: "I'm here, $15 to Ines". I tap it, read "Ines gets $15, You keep 9 classes, $135, Undo: No", and tap "Yes, I'm in". The screen changes to "Nine left" and "You're in until 7:30 pm".

It is clearly better than a studio pack, because Ines gets $15 tonight and not $150 on day one. If she stops, the rest comes back. It also beats paying at the door, since I keep the $15 price without the risk.

The first screen undersells this. A studio app also says "nine left". The real difference, that Ines does not have the other $135, is only hinted at by "unspent". The promise that it comes back if she stops is one tap away, under "Your $150".

## 2. The core action

Yes, it finishes in two taps plus the app's own approval. Saying no is handled well ("You said no, so nothing was sent"). So are a full room, a closed door, no signal and too little money.

Where I hesitated, most serious first:

- **What happens to my money after 20 weeks?** The buy sheet says "Good for 20 weeks" and the pack page says "Good until May 21, 2027". No capture says whether the leftover returns to me or goes to Ines. For someone who lost 31 classes, this is the first question, and the product's promise is "still yours".
- **"If classes stop, What's left comes back."** Before paying, I am not told what counts as stopped. The three-week rule only appears later, as an unexplained date: "No class by Jan 22".
- **"$135 still yours" sits above a button saying "Take $130 back".** The row above the button explains the $5, but the numbers clash first. Leaving is also the loudest thing on a page I opened to check my balance.
- **"Public: This name, your account, and which classes you came to."** It is honest, but it means strangers can see where I am on Monday evenings. I would pause here. Nothing says that a nickname is fine.
- **"You're $60 short. Add it in the app first."** It does not say where in the app.
- **Ines's time away.** The screen says "Call off your 2 classes in it yourself". It knows which two, so it should offer to do it. The button "Go away" reads as an insult.
- **Ines's day picker** shows M T W T F S S, with two identical Ts and two identical Ss.

## 3. The other people

Yes, they are shown. Maren sees "7 here, 1 coming, room for 4" as birds. Ines sees the same birds with names, $105 tonight, and $1,095 set aside by 9 students.

They matter to Ines a great deal: they are her headcount and her income. They matter to Maren mainly because the room holds 12, so a place can run out. Jonah's "coming" takes one of the places. Maren sees no names, and her own bird is not marked after she checks in.

Two gaps:

- Ines's complaint was not knowing whether three or twelve are coming. Check-in opens at 6:00 for a 6:30 class, and the only earlier signal is "Running late?". There is no plain "I'm coming Thursday", so she still finds out at the door.
- The scenario's payoff, Ines seeing nine people and $135, is not in the captures. Her screen shows seven and $105. The transcript ends with eight and $120, because Jonah never arrives.

## 4. The chain

The person gets a pack whose unspent money the teacher never holds. It pays her one class at a time, and returns the rest if she stops teaching, without her agreement. A normal web app would hold the money itself or pass it to the teacher, so the student would again be trusting a company.

It is visible in plain words, on the buy sheet: "Who holds it: Polkadot, not Ines". That line is good, but it is the only place that says so. "Your $135", where a worried student goes to look, does not say who holds the money.

## 5. The app

By the transcript, yes: Maren types "here", presses Yes, approves, and reads "You're in. $15 went to Ines. Nine left, $135 still yours." She can also ask what is left, leave, or take the $60 back from Rafe. Ines can ask "who" and "money", and gets a notification when Nadia pays.

It mostly reads like a conversation a person would have: short, about one thing, and it speaks first when the door opens or a teacher goes quiet. The weak spots:

- "Say yes in the app" comes straight after I pressed Yes, while I am already in the app. It should say what to approve.
- "heer" gets a list of commands. It should ask "Did you mean here?"
- Being late is missing. The people most likely to text are late, and the chat offers only "here", "left" and "leave".
- "who" leaves out Jonah, although Ines's screen shows Jonah as coming.
- "Next class: Mon, Jan 4" does not say that Ines is away, or that the pack lasts 11 days longer.

Capture inside the app: no proof. The transcript itself says it is the worker code on a fake chain.

## 6. Next week

Class does. Maren opens it at each Monday or Thursday class because that is how she gets in at $15, and the chat tells her when the door is open. Ines opens it for the headcount and the money. At zero, "Buy ten" is waiting. The 11-day break is handled, with the next date on the screen and a longer pack.

## Toy tests

- **The contract is only a database:** no. It holds the $150, pays $15 per class and returns the rest by rule; a server with the same rows would hold no money.
- **One person can use all of it alone:** no. A student needs a teacher with dates, the teacher is paid only when students come, and the 12 places are shared.
- **The Polkadot part is there to be named, not used:** no. Buying, checking in, leaving and refunds all move money it holds.
- **The real flow stops and only the sample shows the core moment:** no stop is visible, but this is unproven. Real entry points exist ("Paste their link", "Start teaching"), yet the captures end at an unfinished setup form, and every check-in shown is marked "Sample, no real money".
- **Nothing in it is hard:** no. Refunds after three silent weeks, packs that stretch with time away, used classes repriced at $20 on leaving, and a capped room must all agree on one pot of money.
- **Nobody would come back:** no. It is needed at every class, up to twice a week.
- **It behaves the same in a browser tab as inside the app:** no, going by the transcript. The chat check-in, the unprompted messages and the notification exist only in the app, though no capture proves it.

## What the owner may still say no to

1. **The strongest moment is hard to find.** Taking $60 back from Rafe is the reason this exists. No link to it shows on Maren's or Ines's screen. A visitor could check in, see a number drop by one, and leave thinking it is a punch card. Put a way into that story on the sample's first screen.
2. **The reason to care is not on the first screen.** She has asked before for an explanation of why a site is useful. One line would do it, such as "Ines gets $15 a class. If she stops, the rest comes back."
3. **The expiry question has no answer.** Say on the buy sheet and the pack page where the money goes after the last day.
4. **It takes test money only.** The buy sheet says so honestly, but nobody can protect a real $150 with it yet.
5. **The Ember story contradicts itself.** The brief says Ember was Ines's studio and shut in October. The sample has Rafe teaching at Ember on November 18.
6. **Some screens have an empty lower half,** such as "One left", "Four left" and "Paid back". The "Four left" space could explain the refund.

The look is not a stock template. The slab type, the pink and green, and the old etchings are distinctive, and the flock that loses a bird per class is an idea and not decoration.

## Scores

- **Useful, 4:** the loss is real and well sourced, and the product removes most of it, but it does not say what happens to unused money at expiry.
- **Better than today, 4:** pack price without the pack risk, though Ines still learns who is coming only at the door.
- **Uses the chain for real, 4:** it holds and moves the money by rule, but says so in only one place.
- **Lives in the app, 4:** the whole check-in and the refund work from chat in the transcript, but buying and being late are not shown there, and nothing shows it inside the app.
- **Phone experience, 4:** one large action per screen, clear money rows and strong type, let down by the $135/$130 clash and some empty screens.
- **Would return, 4:** it is part of getting into class, with useful messages in between.

Scores: useful 4, better 4, chain 4, app 4, phone 4, return 4
Hard fails: none
Verdict: pass
Needs in-app proof.

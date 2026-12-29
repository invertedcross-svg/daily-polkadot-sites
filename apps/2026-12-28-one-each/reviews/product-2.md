I worked from the screenshots and the chat transcript. I did not run the product.

**1. First minute**

As the baker, I land on a finished sentence: "Give away 12 loaves, Saturdays 10 am, the side door, one each". I tap any part to change it, press "Get the link", read one review sheet and press "Give them away". That is as quick as writing a post and much quicker than building a form. The picture of 16 people, 12 of them holding loaves, explains the draw without a paragraph. "Missed out? Go first next week" is the best idea here, and a group post or sign-up form does not do it.

As the game maker, "Keys" gives me the same start with 5 beta keys sent as codes. For keys it is clearly better than today. For loaves it is fairer than today, but every customer needs the Polkadot app and its real-person check first. The giver's setup screens never say so plainly. "The Polkadot app checks that each one is a real person" appears only if you tap "one each".

As someone opening the link, "12 loaves. One each. 9 want one so far. One for me" is clear at once.

**2. The core action**

On the screens I could follow it to the end: set up, share, draw, number, "I'm here", handed over. I hesitated in these places, worst first.

- **Passing on promises more than there is.** In the chat the baker has 2 loaves. Ben is late, so the baker passes his on, and "A late number still works". Now Ben and Cleo both hold a good number for one loaf. The chat then says "2 of 3 loaves handed over" and offers "Pass on the other 1", when both loaves are gone and nobody is left in line. If Ben turns up, he has a valid number and there is no bread.
- **The passed-on number is already out of time.** The baker passes it on at noon, and Cleo is told "the side door, until 12 pm".
- **The person who missed out isn't told there is still a chance.** The screen says "Not this time", so they go home. The chat shows a loaf can still come at noon.
- **The real-person check is a dead end.** "The Polkadot app hasn't checked that you're a real person. Its settings have the check." The only buttons are "Try again" and "Not now". Many first-time users will probably meet this, and nothing takes them to the check or says how long it takes.
- **You can't leave the line.** "Can't come after all? Say so once you've got one." That makes people win a loaf they already know they can't collect.
- **The "You're in" screen may miss the good news.** It shows four purple people where the giver's screen had three, so the person who just joined looks like one who is owed a turn. It still says "If you miss out, you go first next week", not "You go first this time". If they are not owed a turn, the picture is wrong.
- **"One per person met"** is not explained until you pick it.

**3. The other people**

Yes, and they matter. The count, the crowd, the purple people who are owed a turn, and the numbers filling in at the counter ("Number 10 just took one") all come from other people. The number you get depends on them. "Anyone in line can start the draw" is a good touch, because a giver who forgets can't hold everyone up. Nothing on the screens tells a new person what purple means, except that it sits near "missed out".

**4. The chain**

The one thing: each real person gets one place, and the giver never learns a name. A normal web app would have to collect names, phone numbers or ID to come close. It is visible in plain words: "One per person. The Polkadot app checks." and "The giver sees: A number, never a name."

The second gain is the draw: "Nobody can choose. Not even the giver." That is also plain, but it is only a claim. No screen lets someone who missed out check it afterwards, and they are the person who will doubt it.

For keys, no screen says whether anyone else can read the code. On a public network that needs one line.

**5. The app**

Mostly yes. The giver can set up, draw, watch pickups and pass on from the chat. The person can say "I'm here", say they can't come, and get in line again. The first time, they join by opening the link, not in the chat.

It is only partly a conversation a person would have. Typing "2 loaves, the side door until noon, Saturday 10 am, every week" and getting it read back is good. The rest has faults:

- Cleo gets "You missed out last time, so you go first" before "No luck with loaves this time". The news arrives backwards.
- "1 loaves not picked up."
- "Pass on the other 2" appears straight after passing one on, with nobody left in line.
- "Say yes when it asks" doesn't say what "it" is, and it comes up at every step.
- The baker's first message is "I tell you when it's your turn", which is a line for the people waiting, not the giver.
- After "I'm here", the chat says "Handed over, 10:30 am" with no number. The screen gets this right, with a big 8 and "Pressed 2 seconds ago". At the door, the chat gives the baker nothing to look at.

Is there a capture that shows it inside the app? No proof.

**6. Next week**

The giver comes back because it repeats every week, the line refills, and the chat tells them when time is up. The person who missed out comes back because they are owed a turn, which is a real reason. The person who got one is offered "One for next time". A one-off giver, like the game maker, has little reason to return until the next batch, and that is fine.

**Toy tests**

- The contract is only a database: No. It holds one place per checked person, a draw the screens say not even the giver can steer, and the turns people are owed.
- One person can use all of it alone: No. Without other people in line there is no draw, no missed turn and nobody at the door.
- The Polkadot part is there to be named, not used: No. The real-person check is what makes "one each" true.
- The real flow stops somewhere and only the sample shows the core moment: No, going by the brief, which says the same screens run on real data against a test-network contract. I saw only the sample.
- Nothing in it is hard: No. One place per person without names, a draw nobody can pick, and carrying missed turns forward are real rules, though the pass-on rule is not finished.
- Nobody would come back: No. The weekly repeat and the owed turn both bring people back.
- It only fits the person or business in its sample: No. The thing, picture, colour, count, day, place, name and who can take one are all the giver's to set, and there is a blank start for a new user.
- It behaves the same in a browser tab as inside the Polkadot app: No, as far as the screens show, because joining needs the app's check and approval. I was given no screen of the link opened in an ordinary browser, so that is unproven.

**Scores**

- Useful, 4: a common, real problem, and it fits a bakery, a venue or a game maker without changes.
- Better than today, 4: fairer and just as quick for the giver, held back by the check every customer needs first.
- Uses the chain for real, 4: one place per real person with no names is the whole point, but people can't check the draw for themselves.
- Lives in the app, 3: the chat covers nearly everything, but it miscounts the loaves, gives news in the wrong order and shows no number at the door.
- Phone experience, 4: bold, distinct, short and set in large type, with a dead end at the real-person check.
- Would return, 4: weekly repeats and a turn owed are honest reasons to come back.

**What to fix for a pass**

1. Make passing on keep to the real count. Either the late number stops working, or the giver confirms how many are left. Never show "of 3" when there are 2, and hide the button when nobody is waiting.
2. Give a passed-on number its own new end time, and tell people who missed out that one may still come.
3. Fix the chat: the order of Cleo's two messages, "1 loaves", a first line meant for the giver, and the number after "I'm here".
4. Turn the real-person dead end into a way forward: a button to the check if the app allows it, or the exact steps if not.
5. Let people leave the line before the draw, and tell those owed a turn "You go first" once they are in.

Scores: useful 4, better 4, chain 4, app 3, phone 4, return 4
Hard fails: none
Verdict: rework
Needs in-app proof.

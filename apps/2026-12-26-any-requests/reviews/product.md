# Review: Any Requests

Based on phone screenshots of the sample night and a chat transcript made by the product's own worker code. I did not open the link, press anything, or see a real night or a payment on the chain.

## 1. First minute

**As Grace, 9:41.** The first screen says Nina is playing "La Vie en Rose". It lists four songs with their money and has "At Last" ready with $3 on it. A dashed row and an arrow show where my $3 lands, and the button says "Make it 2nd". One line answers my main worry: "Not played by 11 pm? Money back."

It is clearly better than a napkin. I need no cash, I don't walk up mid-song, I know my place in line, and I can take the money off until the song starts. A payment code on the piano gives me none of those last three.

**As Nina.** I see one title in large type, who asked, how much it is worth, and one big "Start it" button. That beats a pile of napkins.

Three things limit the gain:

- **It is test money.** The product says so honestly. But Nina's $31 buys nothing yet, and the cash jar still does.
- **Grace needs the Polkadot app and some test money.** No screen shows what she sees without either. A payment code works on any phone in the bar.
- **Nina's hands are busy.** In the chat, starting a song takes a reply and then an approval, for each song. The screens do not show whether "Start it" also needs an approval.

## 2. The core action

On the sample, yes, from start to end: choose the amount, "Make it 2nd", check the sheet, "Put $3 on it", "2nd". Saying no is handled well: "You said no. Nothing was sent."

Where I hesitated:

- **"Make it 2nd" does not say it costs money.** The next sheet does, so this is a pause, not a trap.
- **The dashed row drops the song's name.** It reads "$6 + your $3". I had to work out that it was "At Last".
- **The sheet has six labelled facts for a $3 tip.** They are short and useful, but it is a lot to read in a bar. The first three and the fee would do, with the rest behind a link.
- **"Ask for free" on a song that already has $6** does not say what my free request adds.
- **"Money back" is not quite automatic for Ted.** His screen and his chat ask him to press "Take $7 back" and approve. Nina's sheet says that the $7 "goes back to the guests" when she collects. The two should tell the same story.

For Nina:

- **I can't see how she skips a song.** The home page promises "You play what you like", but only the top song has a button. Nothing on the other rows looks pressable.
- **"Clair de Lune, $0" is on Nina's line but not on Grace's, and it is not in the 40-song list.** Two views of one line should not disagree without a word of explanation.

## 3. The other people

Yes, they matter. Other guests' money sets the order, lifts a shared song and can undo a payment. Without guests Nina has an empty line, and without Nina there is no line.

It could show them better. Nina sees "From Walt, June and Grace". Grace sees only totals, so she never learns that Walt and June want her anniversary song too. That is the warmest moment in the story, and the guest screen leaves it out, even though the sheet says that everyone can see the names.

In the chat, Dee pushes "At Last" from 2nd to 3rd at 9:43 and Grace is not told. She finds out only because she asks to see the line. Not knowing whether your song will come is the problem this product set out to fix, so she should get that message.

## 4. The chain

Grace gets a tip that neither Nina nor a company holds while it waits, with the return rule fixed in advance. A normal web app would have to hold the money itself and ask for trust.

It is visible in plain words: "In a contract, not with Nina" on the sheet, and "Nobody can touch it while it waits" under How it works. The first screen says only "Money back", so the reason to believe it comes one tap later.

The payout rule has real thought in it: a ten-minute wait, objections weighed by money, and a cost for objecting. I see three weak points:

- **"Not played" really means "not started".** Nina could press "Start it" near closing and not play the song. The money is hers unless guests notice and object within ten minutes.
- **Nina could put her own money on a song from a second account.** If she held more than half, no objection could succeed, and she would get her own money back. No screen says whether this is prevented.
- **An honest objector is punished.** If the song really was wrong and the money goes back, Grace can put no more money on songs that night. The one guest who was right is limited to free requests.

## 5. The app

Yes, by the transcript the core action can be done from the chat, for all three people. Grace types "At Last 3", confirms, approves and is told "It's 2nd in line". Ted gets his $7 back there. Nina starts songs and collects there.

It mostly reads like a conversation. "At Lst 3" gets "Did you mean At Last?", and "thanks!" gets "Enjoy it." Song and price is a natural thing to type. The weak spots are "Approve it in the app", which is odd to read while already in the app, answering "1" in place of "Yes", and the silence when Grace is passed.

The phones in the transcript show different runs. "At Last" reaches $11 on Grace's phone but is $9 on Nina's, and Nina ends with $23, not the $31 in the scenario. That makes it a weak proof of one shared night.

Is there a capture inside the app? No proof.

## 6. Next week

**Nina** has a weekly gig, and the same sign "works every night you play". Her song list is already filled in when she opens a night. That is a solid reason to return.

**Grace** gets a message at 8:05 next Thursday, and "At Last 2" is all she needs to type. That works for a regular. A couple in a hotel bar for one anniversary may never be back, and the transcript shows no way to stop the messages.

Nina's habit carries the product. It will last only if the money becomes real.

## Toy tests

- **The contract is only a database: a server storing the same rows would change nothing.** No. It holds the tips and decides who gets them, so a server would have to become the holder of the money.
- **One person can use all of it alone, though it claims to be for several.** No. It needs a player and guests, and the line and the objections depend on several people's money.
- **The Polkadot part is there to be named, not used.** No. The product hardly names it, and it is what holds the tip.
- **The real flow stops somewhere and only the sample shows the core moment.** No, I saw no stop: the real home page leads to "Open a night". But no real tip is shown, nor what a guest without test money sees, so this is unproven.
- **Nothing in it is hard: no rule, algorithm or protection a strong engineer would respect.** No. Delayed payment with objections weighed by money is a real rule, though the second-account question needs an answer.
- **Nobody would come back.** No. Nina plays every Thursday with the same sign and song list, and her regulars get a message.
- **It behaves the same in a browser tab as inside the Polkadot app.** No. By the transcript, the chat and its two notifications belong to the app, but this has not been shown in the app itself.

## Would the owner say no?

Not for looks. The painted lettering, the ribbon and the red route down the page suit a bar and don't look like a stock template. The copy is short.

She could say no to three things: no picture of it working inside the app, test money only, and a chain part that is one good contract, not the wide use of Polkadot she asked for.

## What to fix first

1. Capture a real tip, start and payout inside the Polkadot app, on two phones, with the chat visible.
2. Tell Grace in the chat when her song is passed.
3. Show Nina how to skip a song or pick another one.
4. Answer the second-account question, and stop punishing a guest whose objection was upheld.
5. Show what a guest without the app or without test money sees.
6. Show Grace who else asked for her song, and keep its name in the dashed row.

## Scores

- **Useful, 4:** It solves a real, well-sourced problem for both the player and the guest, but the tips are still test money.
- **Better than today, 4:** Place in line, change of mind and money back beat a napkin or a payment code, for guests who already have the app.
- **Uses the chain for real, 4:** The contract holds the tips and applies the return rule, with open questions about how the rule can be gamed.
- **Lives in the app, 4:** Asking, starting, refunding and collecting are all in the chat transcript, but Grace is not told when she is passed and nothing is captured in the app.
- **Phone experience, 4:** Distinctive, with large type and one clear button per screen, held back by the nameless dashed row, a long sheet and no visible way to skip a song.
- **Would return, 4:** Nina's weekly night, lasting sign and saved songs bring her back, while a one-time hotel guest probably won't be.

Scores: useful 4, better 4, chain 4, app 4, phone 4, return 4
Hard fails: none
Verdict: pass
Needs in-app proof.

# Product review

Give the reviewer: this prompt; the preview link if it can open links; phone screenshots of every state; `PRODUCT.md` sections "Person", "Problem", "Today" and "Scenario"; `chat-transcript.md` (the chat played on the sample by the product's own code, which is not a capture); any capture from inside the Polkadot app; and `recipe/prompts/owner.md`.

```
You are reviewing a finished small web product that runs inside the Polkadot mobile app. You did
not build it. Earlier products from this maker passed every automated check and were still called
toys by the owner, so look for the reasons she would say no. Read recipe/prompts/owner.md first.

Walk the product as each kind of user in "Person" would, following "Scenario". Use the link if you can
open it; otherwise use the screenshots in order.

Answer in plain words:
1. First minute: what did you do, and was it clearly better than what the person does today?
2. The core action: could you finish it? Where did you hesitate?
3. The other people: does the product show what others did, and does it matter that they are there?
4. The chain: name one thing the person gets because this runs on Polkadot that a normal web app
   could not give them. Is it visible to them in plain words?
5. The app: can the core action be done from the product's chat room? Read the chat transcript:
   is it a conversation a person would have? Is there a capture that shows it inside the app? If
   there is none, say "no proof".
6. Next week: what brings the person back?

Toy tests. Answer yes or no to each, with one sentence. Any "yes" is a hard fail.
- The contract is only a database: a server storing the same rows would change nothing.
- One person can use all of it alone, though it claims to be for several.
- The Polkadot part is there to be named, not used.
- The real flow stops somewhere and only the sample shows the core moment.
- Nothing in it is hard: no rule, algorithm or protection a strong engineer would respect.
- Nobody would come back.
- It only fits the person or business in its sample: someone else can't set it up as their own.
- It behaves the same in a browser tab as inside the Polkadot app.

Score 1 to 5 with one sentence each: useful, better than today, uses the chain for real,
lives in the app, phone experience, would return.

Finish with exactly these lines, in plain text with no bold and no "/5":
Scores: useful N, better N, chain N, app N, phone N, return N
Hard fails: none | <list>
Verdict: pass | rework
(pass needs every score 4 or more and no hard fail. With "no proof" in answer 5, score "app" from
what the screens show and add the line: Needs in-app proof.)
```

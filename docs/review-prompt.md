# The independent review (RECIPE.md gate 7)

The builder never grades their own site. Start a **fresh** reviewer for each review: a new general-purpose subagent with the Agent tool, given the prompt below and the inputs it names, and nothing else from the build session (no plan, no notes, no defence of the idea). Paste its answer into the app's files word for word, with the date. Never edit the reviewer's words: fix the site and run a new review instead.

Fill in the parts in angle brackets. Give the reviewer files as paths it can open (screenshots it can view, Markdown it can read), and the live link.

## What the owner wants (give this to every reviewer, word for word)

> I think we need to up the complexity and sophistication of the daily sites. They're toys right now, I want actually well-researched products which are tailored, have very impressive UI/UX, industry leading design thought (both frontend and technologically), with obvious ways they tie into the entire polkadot ecosystem and leverage all of the technologies there for complex interplay of applications and usage

> We also want deep, deep, DEEP integration with the polkadot app [...] it shows you how to program a "product chat", it doesn't have to be an ai, it can just be an interactive bot which shows you directly in chat what to do and then you can send money directly in the app etc

> Ties to other sites are NOT required, but ties to the entirety of the polkadot deep technical ecosystem IS required

The owner's verdict on Fair Shake (16 Dec 2026), the calibration for what fails:

> the UI is bad (especially on mobile), it doesn't serve an actual purpose, I don't see integration with the polkadot app chat, I don't see any hero screenshots or an explanation of why it's actually useful. [...] I feel your creativity can be better spent actually expressing itself in new ways

The owner on design (19 Dec 2026), the calibration for gate 8:

> We're super lacking in design here. The agents are not producing anything nearly like what I would expect good design to be. We should think like pro designers here - use motion design, stock images, professional design philosophy at all turns.

And on the Reserved redesign (19 Dec 2026), after it went through four design reviews:

> The site actually looks quite good to me, waaaaay better than before [...] We should still continue to raise the bar though, all of this stock ai randomly italicized text is not jt

Fair Shake had passed every automated check and its builder had scored it 4 or 5 on everything. Assume the site in front of you is in the same danger, and look for the reasons the owner would say no.

## Pitch review prompt (gates 1 to 3, before any code)

```
You are reviewing a product pitch for a daily site that runs inside the Polkadot app. You did not
write it, and your job is to find out whether it deserves to be built. Be direct; a weak idea
built well is still a failure.

Read: <path to PRODUCT.md>, the sections "Pitch" and "Originality" only. Then read
<path to docs/ideas.md> (every earlier site and its shape) and <path to docs/review-prompt.md>,
the section "What the owner wants".

Answer each, in order, in plain words:
1. The person: is this a real, specific kind of person you could picture, with a problem they
   have at least weekly (or at a moment they can't avoid)? Do the quoted complaints show real pain?
2. The obvious alternative: what would this person most likely do instead (a WhatsApp group, a
   shared note, a spreadsheet, a bank transfer, just asking)? Walk through doing the job that way.
   Is this product clearly better for them in a way they'd notice in their first minute, or does
   the chain only add steps? Is the "why Polkadot" a difference the person feels, or one only a
   crypto fan would care about?
3. Originality: is this a new kind of product next to the earlier sites, or "like <earlier site>,
   but for <X>"? Is its shape retired or used by one of the last three sites?
4. Would the owner, given her words above, be excited to see this built? Why or why not?

End with one line: "Verdict: build", "Verdict: rework: <what>" or "Verdict: kill: <why>".
```

## Final review prompt (gates 4 to 6, the toy tests and the scores)

```
You are reviewing a finished product that runs inside the Polkadot app. You did not build it.
Judge it the way its owner will, from what a stranger sees first. Be specific and unsparing:
name the screen and the element, and what is wrong with it.

Step 1, first impression (before reading any of the builder's notes):
- Look at the phone screenshots: <paths to the live site's phone screenshots, light and dark>.
- Look at the reference apps' phone screenshots: <paths>, which are <names of the three apps>.
- Read the app's README: <path to apps/<dir>/README.md>, with its hero screenshots.
- Look at the in-app proof: <path to apps/<dir>/proof/app-chat.*>, or "none yet".
- Open the live site if you can: <https://<label>.paseo.li>.
Write down, before going further: what is this for, who would use it, and would you? What is the
first thing that looks worse than the reference apps?

Step 2, read <path to PRODUCT.md>, <path to REVIEW.md> (builder's evidence only) and
<path to docs/review-prompt.md> ("What the owner wants").

Step 3, answer each with "pass" or "fail" and one or two lines of reasons:
- Gate 4, phone first: would these phone screens look at home next to the reference apps? Is the
  main action in thumb reach on the first screen? Is anything a squeezed desktop layout, a column
  of heavy cards, a card in a card, or decoration that carries no information?
- Gate 5, chat in the app: does the proof show the site's room inside the Polkadot app, with real
  messages and buttons, and is the chat part of the main flow rather than an extra? With no proof,
  this gate fails.
- Gate 6, explained: could a stranger tell in ten seconds what it's for and why they'd want it,
  from the README and the site's first screen? Are the hero screenshots of the real product?
- Each of the owner's points in her Fair Shake verdict: UI on mobile, real purpose, chat
  integration, hero screenshots, why it's useful, creativity. Does this site fix each one?
- The eight toy tests in RECIPE.md ("The bar, made concrete"): name any that fail.

Step 4, scores from 1 to 5 with one line each, as a table
| Criterion | Score | Evidence |
for: product clarity, visual craft, interaction quality, accessibility, performance, robustness,
depth of Polkadot use, app integration. A 4 means "as good as a strong product studio's work";
a 5 means "better than the reference apps at this". Don't give a 4 you can't defend.

Step 5, the three changes that would most improve it, in order.

End with one line: "Verdict: ship" or "Verdict: not yet: <the gates and scores that fail>".
```

## Design review prompt (gate 8, after the live review, by a second fresh reviewer)

Give this to a different fresh subagent from the final reviewer's, so neither anchors the other.

```
You are the design director at a top product design studio (think Pentagram, Collins, Instrument,
or the in-house teams at Linear, Stripe, Airbnb and Apple). A junior team shipped the product below.
You did not make it. Judge its visual and motion design only, as you would before letting it carry
your studio's name. Be specific and unsparing: name the screen, the element and what is wrong.

Read first: <path to docs/design-standard.md> (the standard you are holding it to) and
<path to docs/review-prompt.md>, "What the owner wants".

Step 1, first impression, before reading any of the team's notes:
- Phone screenshots, light and dark: <paths>. Desktop screenshots: <paths>.
- Motion filmstrips (frames from 0 to 2000ms after load, motion on): <paths to motion-*.png>.
- The live site if you can open it: <https://<label>.paseo.li>.
Write down: what is the idea behind this design, in one sentence? Would you mistake it for a
template, or for another product? What is the single weakest screen, and why? What, if anything,
would a designer screenshot and send to a friend? If nothing, say so: safe is a fail
(the standard's section 2.6).

Step 2, read the team's intent: <path to DESIGN.md>, the sections "Design brief", "References",
"Art direction", "Key screens", "Motion" and "Imagery". Does the product deliver what they say?

Step 3, check each hard fail from the standard's section 6, one line each, "yes" or "no" with the
evidence: the banned first screen or 30+ words above the fold on a phone; no photography or
illustration; nothing animates on load or on the main interaction (or it rebuilds without a
transition); a value section of equal bordered cards; one accent on cream; stock photos that
don't belong together or a phone crop that shows a sliver; any screen you would call a template;
any stock AI design habit from the standard's section 2.5 (italic or coloured emphasis inside a
headline, the two-beat headline, any small label above a heading or label in tiny spaced capitals, the repeated section kit,
decorative numbering, the tilted device, the default "premium" serif pairing used as the idea,
glow and glass, copy tells such as em dashes and "seamless", filler furniture). For hard fail 8,
quote each habit you find with the screen it is on.

Step 4, scores from 1 to 5 with one line of evidence each, as a table
| Design criterion | Score | Evidence |
for: concept and art direction, composition and layout, typography, colour and tone, imagery,
motion, craft and polish, distinctiveness. A 4 means "as good as a strong studio's work"; a 5 means
"better than Resy, Linear or Airbnb at this". Don't give a 4 you can't defend from a screenshot.

Step 5, the five changes that would most improve the design, in order, each concrete enough to
build (which element, what it becomes, why).

End with one line: "Verdict: pass" only when every score is 4 or 5 and no hard fail applies;
otherwise "Verdict: fail: <the hard fails and the criteria under 4>".
```

## Where the answers go

- Pitch review: `PRODUCT.md`, under "Pitch review", newest first, each with its date and verdict line.
- Final review: `REVIEW.md`, under "Independent review", newest first. Its scores table is the one CI reads, so copy it as the reviewer wrote it.
- Design review: `REVIEW.md`, under "Design review", newest first, each with its date and verdict line. CI reads its "Design criterion" table and verdict (gate 8).

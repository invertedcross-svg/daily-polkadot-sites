# Weak spots

What a hostile or a confused person can do, and what is left open.

## Between the student and the teacher

- **"I'm here" from the sofa.** The contract knows the time and who says it, not where they are. Someone who says it and stays at home pays for a class they missed. Nobody else can say it for them.
- **A class that isn't taught.** A teacher can put a class on the list, cancel by text message, and hope people tap anyway. Nobody is paid unless a student says "I'm here", and the three-week clock runs from the last class somebody came to.
- **A friend keeps the clock alive.** A teacher could have a friend say "I'm here" every three weeks, so nobody can take the whole rest back. The way out is leaving: it costs the difference between the ten price and the one-class price on the classes already taken, and never more.
- **Time away.** It has to be named before it starts, lasts at most five weeks, and can't be named again within 60 days. It holds the three-week clock and adds the same days to every pack, also to packs bought later.
- **Price changes** are for new packs. A price that changes while someone is buying stops the purchase.
- **A full hall.** A pack is not a booking. The page says how much room there is, and a class that couldn't be joined costs nothing.

## What a stranger can see

- Every pack and class is public: the account, the first name typed, the price, and which classes at what hour. Someone could work out where that person is on Monday evenings. The sheet says so before anyone pays.
- "On the way" goes between phones in plain text for a few hours. Anyone could send one with any name. It fills no mat and moves no money.

## Confused people

- **Two tabs, or the page and the chat:** both read the contract every few seconds, and a second "I'm here" for the same class is refused before anything is signed (`src/chain/nineleft.test.ts`, `src/worker/bot.test.ts`).
- **A refresh while signing:** the page reads the contract again when it opens. It never sends the same call by itself, and an unknown outcome is called unknown.
- **A cut link:** the page says that nobody teaches there and asks for another.
- **The back button** closes an open sheet and stays on the page.

## Left as it is

- The test network can be reset, and every pack with it.
- One name in the sample, Maren, never appears on her own screen. The product has no need to tell her who she is.

## Left from the finish check

`reviews/finish.md` listed 71 rows. Most are fixed. These stay:

- On a wide screen the green half is nearly empty when a class has no birds to show: no signal, one left with no date, a teacher who went quiet.
- A sheet on a wide screen is as tall as the window, and short ones end halfway.
- The flock keeps its places when a bird leaves, so a gap shows on a wide screen. It shows which class was spent.
- The place on the page where the button sits moves a little between states, because the text above it is one line or two.
- **The pale birds on the green side of wide screens say nothing.** In a class, a white bird is a person. On the other screens they only fill the space.
- **The teacher's dates are a plain list**, and time away doesn't mark which classes fall inside it.

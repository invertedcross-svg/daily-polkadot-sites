# Going Dutch

<img src="public/hero/hero-start.png" alt="The first screen on a phone, on pale mint. A board of sets with a small picture, a name and a price on each row. One row is open and dark green: 24 toy-like boats crowded together, Harbor boats, 24 boats for 3D games by Mika, and $2.80 in very large figures beside $42 AI bill, 15 people. Under them: Part comes back as others join. A coral button says Download for $2.80." width="260"> <img src="public/hero/hero-joined.png" alt="The same phone a moment later. The button now says Download. Under the dark card it says 15 people, paid $2.80 each, and Noor is the first of the names, on a darker mint." width="260"> <img src="public/hero/hero-later.png" alt="A day later. The figure reads $2.34, 18 people share the bill, and a dark button at the top says Collect 46 cents." width="260">

For people who make things with AI and can't afford to give them away, and for people who could use them: everyone who takes a set splits what it cost to make, and each newcomer lowers everyone's share.

1. Mika spent $42 on AI tools to make 24 boats for 3D games. Fourteen people paid $3 each, so his bill is covered.
2. On Friday evening Noor needs boats for her fishing game. She pays $2.80 and has the files.
3. Her $2.80 goes to those fourteen, 20 cents each. All fifteen have now paid the same.
4. By Saturday three more are in. The share is $2.34, and 46 cents have come back to Noor.
5. At 50 cents each the set is free for everyone.

## What the chain does for them

- **Nobody adds it up.** A contract works out the share and holds what comes back, so no one has to trust Mika to return 20 cents fourteen times.
- **The refund is worth sending.** A card fee would be more than the 20 cents.
- **The maker gets the cost back and never more.** A bill padded with fake buyers earns nothing.
- **The files are sealed.** The page fetches and checks them before you pay, and they open once you're in.
- **The files stay while people want them.** Paseo's storage lets a file go after two weeks. Whoever joins stores it again, so the two weeks start over. The set says the day, and the chat warns the people in it before that day comes.

The contract is `contracts/GoingDutch.sol`, on Paseo, a test network. The money is test CASH.

## Open it

In the Polkadot app, open `going-dutch-dec25.paseo`. In a browser: [going-dutch-dec25.paseo.li](https://going-dutch-dec25.paseo.li/), or [the sample](https://going-dutch-dec25.paseo.li/#demo=start), which needs no account.

In the chat, type what you need, like "boats". You can get a set there, take back what others brought, and keep a set's files up.

## Not tested inside the app

Joining, posting files, taking money back, the chat and notifications ran on the sample and in tests, not on a phone. One small split ran on Paseo outside the app.

The boats, trees, stalls, signs and walls were made for this site with Blender (`art/`).

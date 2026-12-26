# Any Requests

## Person

Nina Castellano plays piano at the Alder Room, a hotel bar, every Thursday from 8 to 11. It is 9:41. Both her hands are busy, a man is shouting a title over the left one, and there are napkins behind the tip jar. At table six, Grace Lindqvist wants "At Last" for her anniversary and has no cash.

## Problem

Several times a night somebody wants a song, Nina can't hear which, and nobody knows if it will come.

- "you can't keep track of them, and the fan has no idea whether you'll actually play the song" [Jonathan Speigner, performer and founder of a request app](https://www.hypebot.com/the-song-request-is-a-criminally-underused-gig-tool/)
- "Napkin notes that pile up behind your tip jar." [The same, on hotel bars](https://www.gigsalad.com/blog/how-to-handle-song-requests-like-a-pro/)
- "cash tip jars are dying" [The same](https://www.gigsalad.com/blog/how-to-handle-song-requests-like-a-pro/)
- "he whipped out a 10 dollar bill and waved it in front of my face" [velvetjones, in a jazz band](https://boards.straightdope.com/t/live-band-song-requests/411988.md)
- "they never played any of my songs that I bought" [a bar jukebox customer](https://prod.bbb.org/us/ny/new-york/profile/music/touchtunes-music-company-llc-0121-106061/complaints)

One piano bar keeps each tip with its request until the song has been played, and points [mirrors and security cameras](https://offthewagonrocks.com/blog/what-are-dueling-pianos) at the money so people believe it.

## Today

The task: get one song played, or give the tip back.

- **A napkin and $5.** Grace walks up mid-song. Nina can't read it later.
- **A payment code on the piano.** The money is Nina's at once, played or not, and Grace has to ask for it back.
- **A request app.** The list is tidy. A small tip by card [loses 30 cents and 2.9%](https://stripe.com/pricing?tp=1) on the way, and a company holds the rest.
- **Shouting.** The loudest table wins.

## Why this wins

First minute with a napkin: find a pen, find cash, cross the room, hope. First minute here: Grace sees the line of songs, puts $3 on "At Last" from her seat, and watches it pass two others.

Polkadot is the reason. The contract holds the $3, so neither Nina nor a company has it. It goes to Nina when she plays the song. If she doesn't by 11, it goes back whole, and Grace asks nobody. A $1 stake is worth sending, because no card fee eats it.

## Shape

`pledge`, new: strangers put small money on something that hasn't happened yet. It pays whoever makes it happen, and goes back if nobody does.

- **Pens Down** is a host's quiz with a pot for the winner. Here nobody wins: the pianist is paid for a song.
- **Last Bunch** sells one thing at a falling price. Here the crowd's own money sets an order.
- **Sign Off** holds one client's payment for one job. Here a roomful shares one.

## Scenario

The sample opens on Thursday, December 17, 2026, at 9:41 pm.

- **8:00:** Nina opens the night until 11, with her usual 40 songs.
- **By 9:41:** "Moon River" has $14 from Priya ($8), Lena ($4) and Sam ($2). "Dancing Queen" has $8 from table four, "Piano Man" $7 from Ted, "At Last" $6 from Walt ($4) and June ($2). Nina is playing "La Vie en Rose".
- **9:41:** Grace puts $3 on "At Last". At $9 it is second.
- **9:52:** Nina starts "At Last" and the $9 is hers ten minutes later.
- **11:00:** Nobody got to "Piano Man". Ted's $7 is back. Nina has $31.
- **Next Thursday, 8:00:** Grace's chat says Nina is on. She types "At Last 2".

## Scope

**Core action:** put money on a song and see where that puts it.

1. The line: every song with money on it, spaced by dollars, the next one nearest the piano. (no idea whether you'll play it)
2. Any amount from $1, on any song on Nina's list. Take it off again until she starts the song.
3. Nina's side: the next song in large type, one tap to start it, readable from the piano stand. (napkins)
4. "That wasn't it": for ten minutes after a song is marked played, the people behind it can say it wasn't. (never played)
5. Ask for free, or for a song not on the list. It reaches Nina's phone with no money on it. (shouting)
6. The chat: "At Last 3" does all of it.

**Largest thing on screen:** what you are about to put on your song.

**Will not:** rank guests, let anyone pay to stop a song, take a share, or play music.

**The reviewer's points:**

- **Who says it was played?** Nina's tap starts it. If more than half the money on the song says it wasn't, all of it goes back. A person who undoes a payment this way can't put money down again that night, and Nina sees how often it happened. One person alone on a song can still lie once for a few dollars.
- **Only songs she can play.** Her list comes first, is typed or pasted once, and is kept for next week.
- **One glance, one tap.** Her screen has one button.
- **Chat.** Every step of the core action works there.
- **Whole.** The CASH comes back to the cent. The network's fee is separate, and the review step shows it.

**What a stranger still sees:** which account put how much on which song, when, and where the night was. No screen asks for a table or a last name.

**How long it lasts:** a night's record stays in the contract. This is a test network and can be reset. Money left after closing waits until its owner or anyone else sends it back.

## Stack

**`contracts`: the jar nobody can reach into**
- Can do: back a song without trusting the player, and play for strangers without trusting the crowd.
- Core step: putting money on, starting the song, closing time. The contract checks who may do what, and when.
- On a server: whoever runs it holds the room's cash.
- `Revive.call`, `ReviveApi.call`. Needs `ChainSubmit`. Without it: read the line.

**`assets`: CASH**
- Can do: send $1 and get $1 back.
- Core step: the approval and the pledge go out under one signature. Playing pays Nina, closing pays everyone else.
- On a server: a third of a $1 card payment goes in fees.
- `Assets.approve_transfer`. Without it: the screen says how much is missing.

**`statements`: the room, live**
- Can do: see "Nina is playing" change the moment she taps. Ask for a song for free.
- Core step: beside the line, before the pledge. Nina's list gets the free asks.
- On a server: the same, with one more login. Without it: the line is read from the contract.
- `StatementStoreClient`. Needs `StatementSubmit`.

**`app`: chat, notifications, name**
- Can do: back a song from the chat with the page shut, hear that it is starting, and know next week that Nina is on.
- On a server: one more app to install in a bar.

**Depth.** `multiparty`: open, playing, ten minutes to object, closed, with a way out for everyone in each. `realtime`: what is being played and free asks, with the contract polled when signals fail.

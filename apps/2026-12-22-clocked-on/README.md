# Clocked On

A lunch log for hourly workers whose timesheet takes 30 minutes off for lunch whether they got one or not. Tap "No lunch" when you work through it, and on payday check your stub against your own record.

Live on Paseo, Polkadot's test network: open `clocked-on-dec22.paseo` in the Polkadot app, or see the [sample log](https://clocked-on-dec22.paseo.li/#demo=start) in a browser.

<p>
<img src="public/hero/start.png" alt="Marisol's log on a phone: a speech balloon reading 6 h 30 of lunches worked through, above four weeks of squares with a whole sandwich on yellow for each lunch she worked and a bitten one on green for each she got, and a yellow No lunch button." width="260">
<img src="public/hero/no-lunch.png" alt="The same log a moment after she taps No lunch: the total reads 7 h, today's square holds a whole sandwich, and the line under the squares says payroll can't edit that." width="260">
</p>

## A week with it

1. **Clock in** when the shift starts: one tap, or the word "in" in the Clocked On chat.
2. **No lunch** or **Got lunch** at lunchtime. A lunch you forgot can be added later, and it is marked late.
3. **Ask a coworker** to back you up the same day. Their yes shows on that day's square.
4. **Check a pay stub** on payday. Pick the pay period on the squares, type the hours on the stub, and see how much is missing.
5. **Make a payroll link.** Payroll opens every shift in that period, the lunches you got included.

## Why payroll can believe the times

Each tap is written to a contract on Paseo that takes only the next line, stamps it with the network's time, and has no edit, no delete and no owner. You can't change a line later, and neither can your employer or the people who made this. What you log is sealed on your phone, so the network shows that an unnamed account wrote something and when, and nothing of what it says.

It shows when you logged, not that you worked. Paseo can be wiped, so "Save a copy" keeps a file of your log. A payroll link lasts about two weeks, and anyone holding one can see when that account logs from then on.

## What has not been tested

Every screen was tested on a sample log in a browser. Nothing has run inside the Polkadot app yet: the chat, the lunchtime reminder, signing with your account, a coworker's yes between two phones, lines held with no signal, or saving a file. [REVIEW.md](REVIEW.md) has the full list.

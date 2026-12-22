**Part 1**

a. It is for hourly workers whose lunch break gets worked through: log each missed lunch with one tap and see how much paid time you are owed.

b. The look is a comic strip built on a lunch calendar. Each shift is a panel holding a whole sandwich (not eaten, so time owed) or a bitten one (eaten), and a speech bubble from today's panel states the total.

c. Closest is The Usual. Both use a calendar of food pictures, one per date, with the current date left empty or outlined. Arrivals is second, for its yellow and black. The structure, type, line weight and lack of a sales headline are all different. One template? **No.**

d. Rows found:
- **W26, same fact repeated.**
  - coworker (phone and desktop): "12:40 pm" is the bubble headline, then "Logged at 12:40 pm" sits by the sandwich.
  - no-lunch desktop: "No lunch at 12:46 pm" is in the Friday row and again under the calendar.
- **I03, object built from simple shapes.** Partial, on record-expired only. The plate reads as a bowl or a boat, and the leftovers are a plain square and triangle. The main sandwich has enough character (shadow, bite, pick) to escape this row.
- **L10, same gap everywhere.** Partial, on start phone. The gaps between the answer buttons, the "Save a copy" row and the links are all nearly equal, so the lunch question does not separate from housekeeping.
- X05 and M02 cannot be judged from screenshots. K18 ("Sent" on coworker-yes) names what was sent and who signed it, but I cannot confirm it is wired. I did not find the other rows.

**Part 2**

- **Idea: 5.** Whole sandwich means owed, bitten means eaten, and the bubble speaks for the day. It carries from start through payday, coworker and record. offline-held extends it well: the sandwich is there but its panel stays white until it sends.
- **Layout: 3.** Desktop is recomposed into two columns, and start desktop is strong. Other screens are less resolved:
  - add-late phone has about 400 px of nothing between the time field and its buttons.
  - payday, record-expired and coworker-yes desktop leave the lower part of the screen empty.
  - backed and clocked-out desktop have a hole where a button used to be.
  - start phone stacks seven controls in four rows under the calendar.
- **Typography: 4.** The chunky display face gives "6 h 30" a voice, and the plain sans is clear at small sizes. Weak points are the lone "it" on the second line in fix-tap desktop, and sheets such as send-review where every value is bold, so none stands out.
- **Color: 4.** Yellow is no lunch, green is got lunch, and black line does the rest, with strong contrast. The failure on refused looks the same as an ordinary status line, so it is easy to miss.
- **Imagery and medium: 4.** The sandwich is well drawn, holds up from thumbnail to the large coworker desktop panel, and carries the data. On phone the date tag and the check or clock badge cover much of it. The record-expired plate is the weakest drawing.
- **Motion: 4.** The sandwich drops into today's square, then the bubble turns yellow as the total goes from 6 h 30 to 7 h by 300 ms. That is a designed answer to the tap. The total celebrates while the line still says "Sending...", and the calm state arrives by 1200 ms.
- **Consistency: 4.** Line, bubble, panels and buttons hold throughout. Two things drift:
  - Dates are corner tags on start but caption strips on payday, add-late and more.
  - Phone puts the newest week first while desktop puts it last.
- **Economy: 4.** Labels are short and mostly useful. The extra row ("This test log can be wiped", "Next time, text 'no lunch'") competes with the main action on start and no-lunch, and record phone has five lines of text plus two buttons before the first shift.
- **Distinct: 5.** Nothing else on the contact sheet has this line, bubble or picture calendar, and it opens on the working tool instead of a pitch.
- **Finish: 3.** Several details are loose:
  - Two-line status text on no-lunch, refused and offline-held phone is jammed against the calendar, while one-line text has room.
  - On start desktop "Save a copy" sits about 8 px under "Clock out" and nearly touches it.
  - The main button label gains an underline on no-lunch, clocked-out and refused desktop. If that is focus, it reads as a text link.
  - payday shows "30/11/2026" beside "Nov 30", and add-late shows "12:30" where the log says "12:30 pm".

**Part 3**

Hard fails: none. The purpose is clear from the bubble and the main button, the first screen works, all text is readable, and no screen belongs to another design.

**Part 4**

1. **start and no-lunch, phone and desktop: rebuild the area under the calendar.** Reserve two lines for the status so it never crowds the panels. Keep the lunch answers together as one group. Move "Save a copy" and "Find the chat" down to the link row, or show them only when they matter. This also fixes the near-collision on start desktop and the hole on backed desktop.
2. **add-late phone, and payday and coworker-yes desktop: compose the empty space.** On add-late phone, show the chosen day as a large empty panel that takes the sandwich, as the desktop calendar does. On desktop, enlarge the panels on payday so the picture fills its column, and give coworker-yes a finished state that uses the space.
3. **All screens: settle the small system.** Use one date label style and one week order. Match date and time formats to the log on payday and add-late. Replace the underline on main buttons with a clear focus outline. Give the failed send on refused its own visible state in today's panel.

Scores: idea 5, layout 3, typography 4, color 4, imagery 4, motion 4, consistency 4, economy 4, distinct 5, finish 3
Hard fails: none
Verdict: rework

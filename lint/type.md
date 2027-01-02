# type: pass

0 blocking, 3 counted (limit 6), 0 notes. Phone: 4 sizes over all states (17 22 38 96), 2 families (Overpass Variable, Rokkitt Variable), weights 300 400 700. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| count | timid-scale | start | 38 over 17 px, 2.2 times | 3 times | Take the largest size to 3 times body or more, and drop the middle sizes. |
| count | measure | join p.say (+6 states): "Dan lends you the trailer, and your $150 deposit comes back…" | about 21 characters a line | 28 at least | Cap the column at about 34em (45 to 75 characters a line), or widen a column under 28. |
| count | display-leading | claim desktop p.say (+11 states): "Ask Priya for of the $150." | 1.24 at 60 px | 1.15 | 1.05 at 36 px, 0.8 to 1 above 64 px. |

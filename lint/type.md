# type: over the limit

3 blocking, 0 counted (limit 6), 2 notes. Phone: 8 sizes over all states (16 22 38 62 100 114 116 141), 2 families (Overpass Variable, Mozilla Headline), weights 500 700. Look rules up by id in design/type/rules.md.

| level | rule | where | measured | limit | fix |
|---|---|---|---|---|---|
| block | stray-size | link-broken span: "No" | 99.6 px | 16, 22, 38, 62, 141 | Use the nearest size in direction.json `sizes`. |
| block | stray-size | armchair-asked span (+4 states): "Violet" | 113.9 px | 16, 22, 38, 62, 141 | Use the nearest size in direction.json `sizes`. |
| block | stray-size | chair-off span: "Paris" | 116 px | 16, 22, 38, 62, 141 | Use the nearest size in direction.json `sizes`. |
| note | loud-face | seal-declined (+8 states) | Mozilla Headline on 13 blocks in the first screen | 3 | Give the display face one job per screen. |
| note | ragged-figures | armchair-asked desktop span (+17 states): "$70" | 6 rows, left-aligned | right-aligned | Right-align the column so the decimals line up. |

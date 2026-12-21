**Sameness: 2 blocking** (2026-12-20-the-usual, first screen of "home", against 10 recent builds)

Measured: display young serif 47px, text instrument sans, ground #f8f2eb (cream), accent hue 30, radius 0, image share 0.36, 125 words, 0 controls, order: bar h fig p t p t btn h p

Nearest earlier builds: arrivals (1 traits, silhouette 0.34), room-draw (1 traits, silhouette 0.16), sign-off (1 traits, silhouette 0.05), open-books (1 traits, silhouette -0.06)

| Rule | Level | Where | Measured | Limit | Fix |
|---|---|---|---|---|---|
| retired-ground | block | first screen | #f8f2eb reads as cream | white, coolpale, midtone, saturated, deep, split or scene | Both grounds are retired. Use the ground the draw dealt. |
| no-control | block | first screen | no working control with its top edge above 600 px | at least 1 | The first screen is the product: put the control that does the core action in the first viewport. |
| no-contract | note | 2026-12-20-the-usual | no direction.json | new builds have one | Run the direction stage (recipe/2-direction.md). |

**Sameness: 2 blocking** (2026-12-16-sign-off, first screen of "home", against 10 recent builds)

Measured: display gloock 44px, text hanken grotesk, ground #f5f7fa (offwhite), accent hue 355, radius pill, image share 0.41, 70 words, 0 controls, order: p h p fig btn

Nearest earlier builds: last-bunch (2 traits, silhouette -0.07), nine-left (2 traits, silhouette -0.09), best-offer (1 traits, silhouette -0.06), the-usual (1 traits, silhouette -0.13)

| Rule | Level | Where | Measured | Limit | Fix |
|---|---|---|---|---|---|
| retired-ground | block | first screen | #f5f7fa reads as offwhite | white, coolpale, midtone, saturated, deep, split or scene | Both grounds are retired. Use the ground the draw dealt. |
| no-control | block | first screen | no working control with its top edge above 600 px | at least 1 | The first screen is the product: put the control that does the core action in the first viewport. |
| no-contract | note | 2026-12-16-sign-off | no direction.json | new builds have one | Run the direction stage (recipe/2-direction.md). |

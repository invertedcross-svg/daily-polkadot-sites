# Product design and engineering bar for small, serious web apps (2025–2026)

Context: static Vite + TypeScript apps (no framework or a light one) that run as webviews inside a mobile/desktop "super app" host and use chain features (signing, shared on-chain state, identity, messaging). This file turns primary and well-regarded sources into **numbered, checkable rules**. Every rule cites a source URL. All pages were read on **2026-12-15** unless noted; the page's own publication/update date is given in the source list at the end of each section.

Conventions:
- **MUST** = reviewer fails the build if missing. **SHOULD** = strong default; deviation needs a one-line reason.
- `[synthesis]` marks a rule that is my inference from the cited sources rather than a direct quote of them.
- `[unverified]` marks a value I could not confirm on a primary page.

---

## 1. Product research practice (a 45-minute protocol)

### Protocol (time-boxed)

| Minutes | Step | Output |
|---|---|---|
| 0–10 | Write 3–5 job stories: "When [situation], I want to [motivation], so I can [outcome]." | `JOBS.md` |
| 10–20 | List competitive alternatives *as the customer sees them* (incl. doing nothing / spreadsheet / group chat). Pick 2–4 to tear down. | Alternatives table |
| 20–30 | Teardown: run the same 2–3 key tasks on each; record steps, time, delight, failure. | Teardown grid |
| 30–40 | Complaint mining: read 1–3★ App Store / Play reviews and Reddit threads for the top 2 alternatives; tag each complaint (bug, missing feature, confusion, trust, cost) and copy the user's own words. | 15–30 tagged quotes |
| 40–45 | Positioning: alternatives → differentiated capabilities → value → target customer → category. Write the one-liner. | `POSITIONING.md` |

### Rules

1.1 **MUST** express each core need as a job story with all three parts (situation, motivation, outcome), not as a feature ("As a user I want a button…"). Job stories describe motivations rather than functionality to build. — https://www.intercom.com/blog/accidentally-invented-job-stories/

1.2 **MUST** start positioning from *competitive alternatives* (what the customer would do if your product didn't exist, including the status quo), then derive differentiated capabilities → value ("so what?") → target customers who care most → market category, in that order. Starting from features produces positioning that does not differentiate. — https://www.lennysnewsletter.com/p/positioning?open=false

1.3 **MUST NOT** position against "phantom competitors" that never show up in the customer's real choice; and SHOULD enter an existing, legible category rather than invent one. — https://www.lennysnewsletter.com/p/positioning?open=false

1.4 **SHOULD** treat the "For X who Y, unlike Z, we…" sentence as the *output* of 1.2, not the method (Dunford argues fill-in-the-blank statements assume one right answer per slot). Required shape for the doc: *For [target] who [job], [product] is a [category] that [value]. Unlike [primary alternative], it [differentiated capability].* — https://www.lennysnewsletter.com/p/positioning?open=false `[synthesis]` for the template.

1.5 **MUST** limit a teardown to 2–4 alternatives and run the *same* representative key tasks on each; record success, time on task, and qualitative strengths/gaps; the goal is "to beat the competition, not copy them." — https://www.nngroup.com/articles/competitive-usability-evaluations/

1.6 **SHOULD** include at least one small/innovative product from an adjacent field in the teardown, not only the obvious incumbent. — https://www.nngroup.com/articles/competitive-usability-evaluations/

1.7 **MUST** separate star rating from text sentiment when mining reviews (they often conflict), segment by platform/version, and weight recency; extract themes, bugs, emotional reactions, unmet needs, and **the customer's own language** (reuse it in copy and onboarding). — https://www.revenuecat.com/blog/growth/review-mining-for-subscription-apps.md

1.8 **MUST** strip personal data from reviews/posts before pasting them into any AI tool. — https://www.revenuecat.com/blog/growth/review-mining-for-subscription-apps.md

1.9 **MUST** tie every shipped feature to a job story and to at least one mined complaint or teardown gap; features that trace to neither are cut. — https://www.revenuecat.com/blog/growth/review-mining-for-subscription-apps.md (link each insight to a goal) `[synthesis]`

1.10 **SHOULD** pick the single most important number/fact for the user's job and make it the largest thing on screen (e.g. APR for yield, LTV for lending). — https://ethereum.org/content/developers/docs/design-and-ux/heuristics-for-web3/index.md

Sources: Intercom, Paul Adams, 28 Jun 2016 · Lenny's Newsletter / April Dunford, 26 Jan 2021 · NN/g, Tim Neusesser, 5 Jan 2024 · RevenueCat, 2 Oct 2025 · ethereum.org (undated).

---

## 2. Interaction design and craft at the top end

### What leaders actually do (evidence)
- **Linear**: local-first data, optimistic local writes queued and synced in background, property-level reactivity, command palette over local objects, keyboard paths for repeated actions; theming rebuilt on LCH with 3 inputs (base, accent, contrast) instead of 98 variables; Inter Display for headings, Inter for body. — https://linear.app/now/how-we-redesigned-the-linear-ui ; https://dev.to/0xgosu/why-linear-feels-fast-local-data-small-updates-and-product-discipline-1m53 (secondary; cites https://linear.app/changelog/2021-03-31-startup-performance-improvements)
- **Raycast**: Enter = primary action; ⌘K opens all actions for the selection, fuzzy-searchable; every action shows its shortcut; Esc goes back; a single bottom action bar holds title, toasts and contextual actions. — https://manual.raycast.com/action-panel.md ; https://www.raycast.com/blog/a-fresh-look-and-feel.md
- **Superhuman**: one palette shortcut everywhere; every action is a command; central command registry; fuzzy + synonyms; context-boosted ranking. — https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/
- **Things 3**: Magic Plus button dragged to *where* the item should go (position = intent); type-to-search with no dialog on Mac (Type Travel); swipe right to reschedule; tapped task pops into a card while the list recedes. — https://www.macstories.net/reviews/things-3-beauty-and-delight-in-a-task-manager/
- **Stripe**: color system in a perceptually uniform space (CIELAB) so any two colors ≥5 levels apart pass small-text contrast; idempotency keys + backoff + jitter for every mutating call. — https://stripe.com/en-ch/blog/accessible-color-systems ; https://stripe.com/gb/blog/idempotency
- **Family (wallet)**: progressive disclosure via "trays" that overlay the current screen, one action per tray, varying height per step; motion that maps navigation (tab slides toward the tapped tab, "Continue" morphs into "Confirm"); delight inversely proportional to frequency. — https://hn.jakechampion.name/reader/https://benji.org/family-values (reader mirror of benji.org/family-values)
- **Apple HIG (Liquid Glass, iOS 26 era)**: glass is a *functional layer for controls and navigation only*, never content; use sparingly; regular variant for text-heavy UI; add ~35% dimming under clear glass on bright media; concentric corner radii; respect Reduce Transparency / Increase Contrast / Reduce Motion. — https://developer.apple.com/design/human-interface-guidelines/materials.md ; https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass.md
- **Material 3 Expressive**: shape morphing and spring physics as the motion language; components change shape on input; distinct shapes for distinct actions (e.g. cancel vs confirm); variable fonts with weight/width axes. — https://android-developers.googleblog.com/2025/08/introducing-material-3-expressive-for-wear-os.html?hl=en

### Rules — responsiveness and feedback

2.1 **MUST** show visible feedback for every press within **100 ms** (0.1 s is the limit for feeling of direct manipulation; 1 s keeps flow; 10 s loses attention). — https://www.nngroup.com/articles/powers-of-10-time-scales-in-ux/

2.2 **MUST** paint initial visual feedback in the *next frame* even when the result waits on network/chain. — https://web.dev/articles/inp

2.3 **MUST** use optimistic updates for user-owned, reversible mutations, and **MUST** roll back or offer Undo on failure. — https://vercel.com/design/guidelines

2.4 **MUST** give spinners/skeletons a show-delay of ~150–300 ms and a minimum visible time of ~300–500 ms (no flicker). — https://vercel.com/design/guidelines

2.5 **MUST** keep a loading button's original label and add an indicator; end labels that open a follow-up step or represent loading with "…". — https://vercel.com/design/guidelines

2.6 **MUST** make skeletons mirror final layout exactly. — https://vercel.com/design/guidelines

### Rules — undo over confirm

2.7 **MUST** prefer Undo (toast with Undo, ≥ a few seconds) to "Are you sure?" for routine destructive actions; reserve confirmation dialogs for serious/irreversible consequences (money, destroyed work). Frequent confirmations train click-through. — https://www.nngroup.com/articles/confirmation-dialog/

2.8 **MUST** label confirm buttons with the outcome ("Delete draft" / "Keep draft"), never Yes/No; name the item and consequence; no default on the destructive button. — https://www.nngroup.com/articles/confirmation-dialog/

2.9 **SHOULD** trigger destructive gestures only on gesture *end* (finger up), lightweight ones mid-gesture (so the user can peek and reverse). — https://rauno.me/craft/interaction-design

### Rules — keyboard-first and command palette (desktop host)

2.10 **MUST** make all flows keyboard-operable following WAI-ARIA patterns; visible `:focus-visible` rings; focus trapped/moved/returned per pattern. — https://vercel.com/design/guidelines

2.11 **SHOULD** (for any app with >5 actions) ship a command palette opened by one shortcut from anywhere, toggling and restoring prior focus; every action registered in one central registry; fuzzy match + aliases; show each command's shortcut in results. — https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/

2.12 **SHOULD** follow the Raycast action model: Enter = primary action on the selected item; ⌘/Ctrl+K = all actions for it; Esc = back. — https://manual.raycast.com/action-panel.md

2.13 **MUST** show platform-correct shortcut glyphs and localize for non-QWERTY layouts. — https://vercel.com/design/guidelines

2.14 **MUST NOT** animate keyboard-initiated or 100+/day actions (palette open, list navigation). — https://emilkowal.ski/ui/great-animations ; https://rauno.me/craft/interaction-design

### Rules — touch/webview specifics

2.15 **MUST** set hit targets ≥ 24 px (desktop) and ≥ 44 px on touch, even when the visual is smaller. — https://vercel.com/design/guidelines ; https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html

2.16 **MUST** use ≥ 16 px font-size on mobile `<input>` (prevents iOS zoom); **MUST NOT** disable browser zoom. — https://vercel.com/design/guidelines

2.17 **MUST** set `touch-action: manipulation` on controls, `overscroll-behavior: contain` on modals/drawers, respect safe areas with `env(safe-area-inset-*)`. — https://vercel.com/design/guidelines

2.18 **MUST** offer a tap/click and keyboard alternative for every drag/swipe/pinch. — https://vercel.com/design/guidelines ; https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/

2.19 **SHOULD** apply gesture feedback immediately (scale follows finger), then animate once a threshold is passed; keep sliders usable when the finger drifts off them. — https://rauno.me/craft/interaction-design

### Rules — content, microcopy, states

2.20 **MUST** design empty, sparse, dense, loading and error states for every view; every screen offers a next step or recovery path. — https://vercel.com/design/guidelines

2.21 **MUST** write error messages that say how to fix the problem; labels are specific ("Save key", not "Continue"). — https://vercel.com/design/guidelines

2.22 **MUST** put state in the URL (filters, tabs, selected item) so refresh/share/Back work; restore scroll on Back. — https://vercel.com/design/guidelines

2.23 **MUST** use `tabular-nums` for numbers that are compared or update in place (balances, prices, counters). — https://vercel.com/design/guidelines

2.24 **MUST** format dates/numbers/currency with the user's locale (`Intl.*`); **MUST NOT** use color as the only status cue. — https://vercel.com/design/guidelines

2.25 **SHOULD** reveal complexity progressively: fundamentals always visible; advanced options appear in overlays/trays at the moment they become relevant, one action per tray. — https://hn.jakechampion.name/reader/https://benji.org/family-values

### Rules — visual craft

2.26 **SHOULD** use ≥2-layer shadows, combine a semi-transparent border with the shadow, and keep child radius ≤ parent radius and concentric. — https://vercel.com/design/guidelines ; https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass.md

2.27 **MUST** keep glass/blur materials to the navigation/control layer, never the content layer; limit to the most important functional elements; ensure legibility over scrolled content (scroll-edge fade). — https://developer.apple.com/design/human-interface-guidelines/materials.md

2.28 **MUST** give hover/active/focus states more contrast than rest; set `<meta name="theme-color">` to the page background and `color-scheme` per theme. — https://vercel.com/design/guidelines

2.29 **SHOULD** match the top items of a context menu to the item's swipe actions. — https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass.md

2.30 **SHOULD** follow the Delight–Impact Curve: frequent actions get subtle/no flourish; rare milestones (first backup, first transaction) may carry celebratory motion/sound. — https://hn.jakechampion.name/reader/https://benji.org/family-values

Sources: Vercel Web Interface Guidelines (undated, live) · Rauno Freiberg, "Invisible Details of Interaction Design" (undated) · Emil Kowalski "Great animations" · NN/g Nielsen 4 Oct 2009; confirmation dialog 18 Feb 2018 (reviewed 7 Aug 2026) · Linear redesign 28 Mar 2024 · Raycast 19 Jul 2022 · Superhuman 12 Oct 2021 · MacStories Things 3 (2017) · Stripe 15 Oct 2019 & 22 Feb 2017 · Benji Taylor "Family Values" 8 Jul 2024 · Apple HIG Materials (updated 9 Sep 2025) · Android Developers Blog 25 Aug 2025.

---

## 3. Motion

### Reference numbers

| Use | Duration | Easing | Source |
|---|---|---|---|
| Button press feedback | 100–160 ms, `scale(0.97)` (range 0.95–0.98) | ease-out | Emil STANDARDS |
| Tooltip / small popover | 125–200 ms | ease-out | Emil STANDARDS |
| Dropdown / select | 150–250 ms | ease-out | Emil STANDARDS |
| Modal / drawer / sheet | 200–500 ms (NN/g: 200–300 ms) | ease-out / drawer curve | Emil STANDARDS; NN/g |
| Toast | ~400 ms | ease | Emil STANDARDS |
| Simple toggle/checkbox | ~100 ms | — | NN/g |
| Exit vs enter | exit shorter (e.g. 300 in / 200–250 out) | — | NN/g |
| Stagger between list items | 30–80 ms, never blocks input | — | Emil STANDARDS |
| Hard ceiling for UI | < 300 ms default; 500 ms is "a drag" | — | Emil; NN/g |

Custom curves (Emil Kowalski): `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`; `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`; `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`. — https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md

Material 3 tokens (verified, material-components-android Motion.md): easing standard `cubic-bezier(0.2, 0, 0, 1)`, standard-decelerate `(0, 0, 0, 1)`, standard-accelerate `(0.3, 0, 1, 1)`, emphasized-decelerate `(0.05, 0.7, 0.1, 1)`, emphasized-accelerate `(0.3, 0, 0.8, 0.15)`; durations short1–4 = 50/100/150/200 ms, medium1–4 = 250/300/350/400 ms, long1–4 = 450–600 ms, extra-long 700–1000 ms. Springs (standard): fast-spatial damping 0.9 / stiffness 1400; default-spatial 0.9 / 700; slow-spatial 0.9 / 300; effects (opacity/color) damping 1.0 / stiffness 3800, 1600, 800. — https://raw.githubusercontent.com/material-components/material-components-android/master/docs/theming/Motion.md
M3 **Expressive** spatial springs reported as fast 0.6/800, default 0.8/380, slow 0.8/200 — `[unverified]` (the Compose `MotionScheme` page did not render; treat as approximate). Principle that *is* documented: spatial springs (position/size) may overshoot; effects springs (opacity/color) are critically damped (no bounce).

### Rules

3.1 **MUST** animate only `transform` and `opacity` (documented exceptions: `clip-path`, measured height); never `width/height/top/left/margin/padding`. — https://vercel.com/design/guidelines ; https://emilkowal.ski/ui/great-animations

3.2 **MUST NOT** use `transition: all`; list properties explicitly. — https://vercel.com/design/guidelines

3.3 **MUST** keep UI animations < 300 ms unless the element is a modal/drawer/sheet/toast. — https://emilkowal.ski/ui/7-practical-animation-tips ; https://www.nngroup.com/articles/animation-duration/

3.4 **MUST** use ease-out (or a spring) for enter/exit; ease-in-out for on-screen moves; **never ease-in** for UI. — https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md

3.5 **MUST NOT** scale from/to `scale(0)`; enter from 0.9–0.97 with opacity 0. — https://emilkowal.ski/ui/7-practical-animation-tips

3.6 **MUST** set `transform-origin` at the trigger for popovers/menus (modals stay centered). — https://emilkowal.ski/ui/7-practical-animation-tips ; https://vercel.com/design/guidelines

3.7 **MUST** make animations interruptible: use CSS transitions (retarget mid-flight) or WAAPI/springs for rapidly toggled UI, not keyframes that restart from zero. — https://emilkowal.ski/ui/great-animations ; https://rauno.me/craft/interaction-design

3.8 **MUST** prefer CSS → WAAPI → JS library, in that order; JS rAF animations drop frames under main-thread load. — https://vercel.com/design/guidelines ; https://emilkowal.ski/ui/great-animations

3.9 **SHOULD** skip the delay (and animation) on subsequent tooltips once one is open. — https://emilkowal.ski/ui/7-practical-animation-tips ; https://vercel.com/design/guidelines

3.10 **SHOULD** keep spring bounce 0.1–0.3 and reserve bounce for drag-to-dismiss/playful moments; use springs for gestures with momentum (dismiss on flick when velocity > ~0.11 px/ms). — https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md

3.11 **SHOULD** use the View Transitions API (`document.startViewTransition`) for in-app route/view changes and shared-element morphs (`view-transition-name`, unique per frame), with a plain DOM-update fallback when unsupported; use transition *types* (forwards/backwards) for direction. Same-document support: Chrome 111+, classes/types in Chrome/Edge 125, Safari 18–18.2, Firefox 144. — https://developer.chrome.com/docs/web-platform/view-transitions/same-document ; https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API

3.12 **MUST** provide a `prefers-reduced-motion: reduce` variant: remove parallax, zoom, large translations and autoplay; keep opacity/color fades and essential feedback ("reduce, don't eliminate"); in JS, listen for the `matchMedia` `change` event because JS animations don't auto-update. Also neutralize `::view-transition-*` animations or call `skipTransition()` under reduce. — https://web.dev/articles/prefers-reduced-motion ; https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md ; https://developer.chrome.com/docs/web-platform/view-transitions/same-document

3.13 **MUST** gate hover-only transforms with `@media (hover: hover) and (pointer: fine)` (webviews on phones have no hover). — https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md

3.14 **MUST** pause/stop/hide controls for any motion > 5 s that plays alongside content; no autoplay except muted, non-essential loops. — https://vercel.com/design/guidelines

3.15 **SHOULD** use motion to explain spatial relationships (where a view came from / goes to); keep it consistent (same source → same direction). — https://rauno.me/craft/interaction-design ; https://hn.jakechampion.name/reader/https://benji.org/family-values

3.16 **SHOULD** QA every animation at 2–5× slow-motion in DevTools Animations panel and on a real device. — https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md

Sources: Emil Kowalski "Great animations", "7 practical animation tips", review-animations STANDARDS.md (GitHub, read 2026-12-15) · NN/g "Executing UX Animations: Duration" 9 Feb 2020 · material-components-android Motion.md · Chrome for Developers same-document VT (updated 25 Sep 2024) · MDN View Transition API (modified 28 Sep 2026) · web.dev prefers-reduced-motion (11 Mar 2019).

---

## 4. Accessibility beyond basics (WCAG 2.2 AA + APCA)

4.1 **MUST** meet WCAG 2.2 AA. New in 2.2 (all must be checked): 2.4.11 Focus Not Obscured (Minimum, AA); 2.5.7 Dragging Movements (AA); 2.5.8 Target Size Minimum (AA); 3.2.6 Consistent Help (A); 3.3.7 Redundant Entry (A); 3.3.8 Accessible Authentication Minimum (AA). 4.1.1 Parsing is removed. — https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/

4.2 **MUST** (2.5.8) make pointer targets ≥ 24×24 CSS px, or pass the spacing test: a 24 px-diameter circle centred on each undersized target intersects no other target or circle. **SHOULD** aim for 44×44 (2.5.5 AAA) for primary actions in a touch webview. — https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html

4.3 **MUST** (2.4.11) ensure no sticky header, bottom bar, toast or host chrome fully hides the focused element; use `scroll-padding`/`scroll-margin` equal to sticky heights. — https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ ; https://vercel.com/design/guidelines

4.4 **SHOULD** meet 2.4.13 Focus Appearance (AAA) anyway: focus indicator area ≥ a 2 px perimeter of the component with ≥ 3:1 change in contrast. — https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/

4.5 **MUST** (2.5.7) provide a single-pointer non-drag alternative for every drag (reorder via buttons/menu, sliders accept tap on track and arrow keys). — https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/

4.6 **MUST** (3.3.8) avoid cognitive-function tests in sign-in/identity: allow paste and autofill of codes and passwords (`autocomplete="one-time-code"`), never require transcribing a code or seed words character-by-character; WebAuthn/passkeys, email links and OAuth pass. Seed-phrase *verification* quizzes ("pick word #7") are a cognitive test — offer a non-cognitive alternative. — https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html (seed-phrase application is `[synthesis]`)

4.7 **MUST** (3.3.7) never ask again for something entered earlier in the same flow (address, amount, recipient) — prefill or offer to select. — https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/

4.8 **MUST** meet WCAG 2 contrast (4.5:1 text, 3:1 large text/UI) as the compliance floor, and **SHOULD** additionally check text with APCA Bronze Simple: body text Lc ≥ 75 (prefer 90), other content text Lc ≥ 60, large (>36 px) fluent text Lc ≥ 45. APCA is a supplement (WCAG 3 draft), not a replacement for conformance. — https://a11yreadtech.github.io/ARC/tests/bronze-simple-mode ; https://vercel.com/design/guidelines (prefers APCA)

4.9 **MUST** run axe-core in Playwright on every view and state (including opened dialogs/menus — scan after they render) with tags `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`; assert zero violations, or snapshot a fingerprint (rule id + target selectors) rather than full results. — https://playwright.dev/docs/accessibility-testing

4.10 **MUST** add a manual pass (keyboard-only walk, screen reader smoke test with VoiceOver/TalkBack, 200% zoom, Reduce Motion, Increase Contrast / Reduce Transparency) — automated scans find only part of the issues. — https://playwright.dev/docs/accessibility-testing ; https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass.md

4.11 **MUST** announce toasts and inline validation via polite `aria-live`; on submit errors move focus to the first invalid field with the message adjacent. — https://vercel.com/design/guidelines

4.12 **MUST** give icon-only buttons an accessible name; prefer native elements over ARIA; hierarchical headings; skip link. — https://vercel.com/design/guidelines

Sources: W3C "What's new in WCAG 2.2" (5 Oct 2023) · W3C Understanding 2.5.8 and 3.3.8 · ARC "Bronze Simple Mode" (undated) · Playwright accessibility testing docs.

---

## 5. Performance

5.1 **MUST** hit Core Web Vitals "good" at p75: **LCP ≤ 2.5 s** (poor > 4.0 s), **INP ≤ 200 ms** (poor > 500 ms), **CLS ≤ 0.1** (poor > 0.25). — https://web.dev/articles/vitals ; https://web.dev/articles/lcp ; https://web.dev/articles/inp ; https://web.dev/articles/cls

5.2 **MUST** measure INP with `web-vitals` `onINP` (reports on `visibilitychange`, needed in mobile webviews where unload is unreliable); lab tests must actually perform the key interactions. — https://web.dev/articles/inp

5.3 **MUST** keep main-thread tasks < 50 ms; break work with `await scheduler.yield()` (Chrome/Edge 129, Firefox 142) with a `setTimeout` fallback (Safari/WebKit webviews lack it); do user-visible work first, then yield; in loops, yield roughly every 50 ms. — https://web.dev/articles/optimize-long-tasks

5.4 **MUST** move heavy work (SCALE decoding, crypto, proof generation, large sorts) off the main thread into a Web Worker. — https://vercel.com/design/guidelines ; https://web.dev/articles/inp

5.5 **MUST** set a bundle budget. Reference: Alex Russell's 2024 budget for a 3 s load on a ~$350 Android at p75 (7.2 Mbps / 94 ms RTT) is ~365 KiB JS compressed for a JS-heavy app (~75 KiB for markup-centric); 5 s target → 650 KiB. Recommended for these webview apps: **initial JS ≤ 150 KiB gzip/brotli (app code + framework), route chunks ≤ 50 KiB, chain client (e.g. polkadot-api descriptors) lazy-loaded after first paint**, CSS ≤ 30 KiB. — https://www.infrequently.org/page/2/ (budget table); concrete app numbers are `[synthesis]`.

5.6 **MUST** target Lighthouse mobile Performance ≥ 90 (90–100 = good band) and Accessibility = 100, Best Practices ≥ 95; treat the score as a distribution (run 3–5 times, take median). Lighthouse 10 weights: TBT 30%, LCP 25%, CLS 25%, FCP 10%, SI 10%. — https://developer.chrome.com/docs/lighthouse/performance/performance-scoring.md.txt (targets for A11y/BP are `[synthesis]`)

5.7 **MUST** serve fonts as WOFF2 only, subset (`unicode-range` / glyphhanger / subfont), self-hosted, `@font-face` inlined in `<head>`, preload only the 1–2 critical files (`crossorigin`), and use `font-display: optional` for body text (no swap shift) or `swap` for brand display text with a metric-matched fallback (`size-adjust`). Prefer `system-ui` or one variable font with limited axes. — https://web.dev/articles/font-best-practices ; https://vercel.com/design/guidelines

5.8 **MUST** give images explicit dimensions; preload only above-the-fold images; lazy-load the rest; use `content-visibility: auto` or virtualization for long lists. — https://vercel.com/design/guidelines

5.9 **MUST** `preconnect` to RPC/asset origins used on first paint. — https://vercel.com/design/guidelines

5.10 **MUST** complete app-server POST/PATCH/DELETE in < 500 ms (chain writes are covered by optimistic UI, §6/§7). — https://vercel.com/design/guidelines

5.11 **MUST** profile with CPU 4× and network throttling, extensions off, and test on iOS Low Power Mode / WebKit (iOS webviews are always WebKit). — https://vercel.com/design/guidelines

5.12 **SHOULD** show cached local state instantly on warm start (hydrate from IndexedDB/local storage, then sync deltas) — Linear's model. — https://dev.to/0xgosu/why-linear-feels-fast-local-data-small-updates-and-product-discipline-1m53

Sources: web.dev Web Vitals (31 Oct 2024), LCP (4 Sep 2025), INP (2 Sep 2025), CLS (12 Apr 2023), Optimize long tasks (19 Dec 2024), Font best practices (4 Oct 2022) · Alex Russell, Performance Inequality Gap 2024 · Chrome Lighthouse scoring (undated).

---

## 6. Frontend architecture (no-framework / light-framework TypeScript)

Target shape: `domain/` (pure TS, no DOM, no I/O) → `state/` (single store: signals or reducer + machines) → `effects/` (chain client, storage, host bridge) → `ui/` (DOM/components that read selectors and dispatch intents).

6.1 **MUST** keep domain logic pure: functions `(state, input) → newState | Result` with no DOM, time, randomness or network; inject clock/IDs. This makes it property-testable (6.9). `[synthesis]`; supports model-based testing per https://fast-check.dev/docs/advanced/model-based-testing/

6.2 **MUST** have one source of truth: a single store of *normalized* raw state; everything else is a derived selector (`computed`). Never store what can be derived (totals, filtered lists, "isValid"). — reactive primitives per https://unpkg.com/@preact/signals-core@1.14.4/README.md `[synthesis]`

6.3 **SHOULD** use `@preact/signals-core` (≈1.6 KB) for reactivity without a framework: `signal` for raw state, `computed` for selectors (lazy, recomputes only when read and dependencies changed), `effect` for DOM/IO binding (always keep and call the dispose function), `batch` for multi-field writes (one flush), `untracked`/`peek` to read without subscribing. — https://unpkg.com/@preact/signals-core@1.14.4/README.md

6.4 **MUST** model every multi-step async flow (connect → sign → submit → in-block → finalized; onboarding; message send) as an explicit state machine with a finite set of states and typed events — either XState v5 (`setup({types, guards, actions, actors}).createMachine(...)`, `fromPromise` actors, `createActor(...).start()`) or a hand-rolled discriminated-union reducer. Impossible states (e.g. `isLoading && error`) must be unrepresentable. — https://stately.ai/docs/setup

6.5 **MUST** implement optimistic updates as *pending operations layered over confirmed state*: `view = apply(confirmed, pendingOps)`. On success, drop the op and merge the confirmed result; on failure, drop the op (automatic rollback) and surface an inline error with Retry. Never mutate confirmed state optimistically. — rollback requirement: https://vercel.com/design/guidelines ; local-first pattern: https://dev.to/0xgosu/why-linear-feels-fast-local-data-small-updates-and-product-discipline-1m53 ; design `[synthesis]`

6.6 **MUST** attach an idempotency key (client-generated UUID) to every mutating request and retry with exponential backoff + jitter; treat "request sent, no response" as *unknown*, not failed. — https://stripe.com/gb/blog/idempotency ; https://vercel.com/design/guidelines

6.7 **MUST** model connectivity explicitly: `online | offline | reconnecting | degraded(rpc)`; queue writes while offline; show a non-blocking banner; on reconnect replay the queue then resubscribe and reconcile. Keep as much of the app usable while disconnected or on the wrong network as possible. — https://ethereum.org/content/developers/docs/design-and-ux/heuristics-for-web3/index.md ; queueing per https://dev.to/0xgosu/why-linear-feels-fast-local-data-small-updates-and-product-discipline-1m53

6.8 **MUST** have error boundaries per view: wrap each view's render/effects in try/catch, plus global `error` and `unhandledrejection` handlers that render a recoverable error state ("Reload this section"), never a blank page; every screen has a recovery path. — recovery path: https://vercel.com/design/guidelines ; mechanism `[synthesis]`

6.9 **MUST** test pure domain logic with Vitest + fast-check properties (invariants such as "balances never negative", "apply(undo(op)) = identity", "pending ops replay is order-independent where expected"), and test the store/machine with **model-based testing**: `fc.commands` + `fc.modelRun`/`fc.asyncModelRun`, and `fc.scheduledModelRun` to surface async races (e.g. two optimistic writes resolving out of order). — https://fast-check.dev/docs/advanced/model-based-testing/

6.10 **SHOULD** run component/DOM tests in a real browser via Vitest Browser Mode with the Playwright provider (Chromium + WebKit, since iOS webviews are WebKit). — https://vitest.dev/guide/browser/

6.11 **MUST** add Playwright visual regression for each state of each view (empty, loading, error, pending tx, success, dark, reduced-motion) with `toHaveScreenshot()` — animations are disabled by default (finite animations jump to end), caret hidden; `mask` dynamic regions (balances, timestamps, avatars); set a tight `maxDiffPixelRatio`. — https://playwright.dev/docs/api/class-pageassertions

6.12 **MUST** define design tokens in W3C DTCG JSON (`.tokens.json`): every token has `$value`, `$type` set or inherited from group (types: color, dimension, fontFamily, fontWeight, duration, cubicBezier, number, + composites strokeStyle, border, transition, shadow, gradient, typography), aliases as `{group.token}`; generate CSS custom properties from it at build time. Note: latest published DTCG version is 2025.10; the 2026 editor's draft says not to implement drafts — pin to 2025.10. — https://www.designtokens.org/tr/drafts/format/

6.13 **MUST** respect browser semantics: navigation via `<a>`; deep-linkable state (2.22); warn before leaving with unsaved data. — https://vercel.com/design/guidelines

Sources: @preact/signals-core README v1.14.4 · Stately XState v5 setup docs · fast-check model-based testing docs · Vitest Browser Mode (docs v5.1.2) · Playwright PageAssertions · DTCG Format editor's draft (8 Sep 2026, references 2025.10) · Stripe idempotency (22 Feb 2017).

---

## 7. Web3 UX

### Transaction review

7.1 **MUST** practise "what you see is what you sign": before any signature, show in plain language *what the action does, who receives what, and how much* — never raw hex/calldata/SCALE as the primary display. — https://developers.ledger.com/docs/clear-signing/overview

7.2 **MUST** show a review sheet with: action verb + object ("Send 25 USDT to Alice"), recipient (identity name if verified + truncated address, full address on tap/copy), amounts in token **and** fiat, estimated fee and which asset pays it, network/chain, and expected balance changes. Most important fact largest. — https://phantom.com/learn/blog/message-simulation ; https://ethereum.org/content/developers/docs/design-and-ux/heuristics-for-web3/index.md

7.3 **MUST** treat *message* signing with the same care as transactions (signed messages can move funds); show decoded effects or say clearly that effects are unknown. — https://phantom.com/learn/blog/message-simulation ; https://www.ledger.com/academy/series/n3xt/research-transaction-simulation-privacy-tradeoff

7.4 **SHOULD** dry-run/simulate before signing to predict balance changes and failure, and warn *before* signing with a severity level; when the data can't support a prediction, display "unknown" rather than guessing. — https://phantom.com/learn/blog/message-simulation ; https://www.ledger.com/academy/series/n3xt/research-transaction-simulation-privacy-tradeoff ; Polkadot SDK exposes dry-run: https://developers.polkadot.com/apps/product-sdk/tx.md

7.5 **SHOULD** use a morphing primary button ("Continue" → "Confirm") and in-context tray for the review step rather than navigating away; the confirmed amount visibly carries into the confirmation step. — https://hn.jakechampion.name/reader/https://benji.org/family-values

### Pending / optimistic chain state

7.6 **MUST** drive progress UI from explicit lifecycle states. Polkadot product SDK: `signing → broadcasting → in-block → finalized` via `onStatus`; errors are returned, not thrown: `TxSigningRejectedError` (user declined — return to editable state, no error tone), `TxValidityError` (rejected before inclusion), `TxDispatchError` (included but failed on chain), `TxTimeoutError` (default 300 s). Success means `result.ok`. — https://developers.polkadot.com/apps/product-sdk/tx.md

7.7 **MUST** render the user's own action optimistically as soon as it is broadcast (marked "pending"), upgrade to "done" at in-block (best block, the SDK default), and to "final" at finality; roll back with an explanation on validity/dispatch error. — lifecycle: https://developers.polkadot.com/apps/product-sdk/tx.md ; pattern §6.5 `[synthesis]`

7.8 **MUST** treat a timeout as *uncertain* ("Still confirming — we'll update when it lands"), keep watching, and never invite a duplicate submission. — https://developers.polkadot.com/apps/product-sdk/tx.md (inference, flagged as such there) ; https://www.blocknative.com/blog/web3-transaction-lifecycle

7.9 **MUST** show transaction status and a history of the user's actions *in the app*, with an explorer link, rather than relying on the wallet/host. — https://ethereum.org/content/developers/docs/design-and-ux/heuristics-for-web3/index.md

7.10 **MUST** reduce signatures: batch related calls into one signature (Polkadot `Utility.batch_all` — atomic, all-or-nothing) and combine approvals with the action. — https://developers.polkadot.com/apps/product-sdk/tx.md ; https://ethereum.org/content/developers/docs/design-and-ux/heuristics-for-web3/index.md

7.11 **SHOULD** show a pending item where it will live (in the list/feed), and move feedback (e.g. a spinner) to the place the result will appear. — https://hn.jakechampion.name/reader/https://benji.org/family-values

### Fees, gasless and sponsorship

7.12 **MUST** state the fee before signing, in fiat and token, and which asset pays it. On Polkadot Hub, fees can be paid in a non-native asset (e.g. USDT, asset 1984) — swapped to DOT via asset conversion (PAPI: `asset` option on submit) — so users holding only a stablecoin need not acquire DOT. — https://developers.polkadot.com/chain-interactions/send-transactions/pay-fees-with-different-tokens.md

7.13 **SHOULD** sponsor fees for first-run and low-value actions where the platform allows, with spend caps, per-user limits and allow/deny lists to prevent abuse; when sponsored, say "Fee covered by [app]" rather than hiding it entirely. — https://www.alchemy.com/overviews/what-is-a-paymaster (EVM ERC-4337 reference; same policy logic applies to any sponsorship) ; copy `[synthesis]`

7.14 **MUST** use familiar terms, not chain jargon ("Send", "Fee", "Confirming"), avoid coining project terms, and express values in the user's currency. — https://ethereum.org/content/developers/docs/design-and-ux/heuristics-for-web3/index.md

### Onboarding and identity

7.15 **MUST** make the first meaningful action possible before any chain concept appears (read-only browsing, local drafts); introduce account/signing only at the moment it is needed (progressive disclosure). — https://hn.jakechampion.name/reader/https://benji.org/family-values ; https://ethereum.org/content/developers/docs/design-and-ux/heuristics-for-web3/index.md

7.16 **MUST** use non-cognitive authentication (host-provided account, passkeys/WebAuthn) and never force transcription of seed words or codes (WCAG 3.3.8). — https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html

7.17 **MUST** show the connected network/account and let the user act on switching from the main CTA; label which network's data is shown. — https://ethereum.org/content/developers/docs/design-and-ux/heuristics-for-web3/index.md

### Trust and privacy

7.18 **MUST** state plainly what is public on-chain (amounts, addresses, timing, message metadata) versus private/off-chain, at the point of action, not only in a policy page. `[synthesis]` informed by https://www.ledger.com/academy/series/n3xt/research-transaction-simulation-privacy-tradeoff

7.19 **MUST** disclose when a transaction or message is sent to a third-party service (simulation, indexer, relayer) before approval — that service learns the sender, recipient, amount and intent. — https://www.ledger.com/academy/series/n3xt/research-transaction-simulation-privacy-tradeoff

7.20 **SHOULD** surface trust signals prominently (audits, risk disclosures, safety features); warn on suspicious patterns and block known scams. — https://ethereum.org/content/developers/docs/design-and-ux/heuristics-for-web3/index.md ; https://phantom.com/learn/blog/message-simulation

Sources: Ledger Developer Portal clear signing (live) · Phantom "Introducing Message Simulation" (11 Sep 2023) · Ledger Academy simulation privacy study (28 Sep 2026) · ethereum.org Heuristics for Web3 · Blocknative lifecycle (undated) · Polkadot product-sdk tx docs (updated 2 Sep 2026) · Polkadot "Pay fees with different tokens" · Alchemy paymaster overview (14 Oct 2026) · Benji Taylor, Family Values (8 Jul 2024).

---

## 8. Compact per-product design system (build in ~60 minutes)

Principle: generate the system from a few inputs, like Linear's 3-input themes (base, accent, contrast) in a perceptually uniform space, and Stripe's leveled palette where level distance guarantees contrast. — https://linear.app/now/how-we-redesigned-the-linear-ui ; https://stripe.com/en-ch/blog/accessible-color-systems

8.1 **MUST** define color in a perceptually uniform space (OKLCH/LCH in CSS) from ≤3 inputs: neutral hue, accent hue, contrast level; derive a 10–12 step scale per hue with a shared lightness curve so equal steps mean equal contrast across hues. — https://linear.app/now/how-we-redesigned-the-linear-ui ; https://stripe.com/en-ch/blog/accessible-color-systems

8.2 **MUST** document a contrast rule in level distance (Stripe: ≥5 levels apart → small-text safe; ≥4 → icons/large text) and verify with WCAG 2 ratios and APCA Lc (§4.8). — https://stripe.com/en-ch/blog/accessible-color-systems ; https://a11yreadtech.github.io/ARC/tests/bronze-simple-mode

8.3 **MUST** expose semantic tokens only to components (`bg.surface`, `bg.raised`, `fg.default`, `fg.muted`, `border.subtle`, `accent.solid`, `status.danger.fg`, …) aliased to the scale; components never reference raw hues. Ship light, dark, and increased-contrast variants of every semantic color. — https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass.md (light/dark + increased-contrast per custom color) ; https://www.designtokens.org/tr/drafts/format/ (aliases)

8.4 **MUST** use a fluid type scale with `clamp()` in rem: pick min/max viewport (e.g. 320–1240 px for webviews), min/max base size (e.g. 15→17 px) and two ratios (e.g. 1.2 → 1.25); compute `clamp(min, intercept + slope·100vw, max)` where slope = (max−min)/(maxVw−minVw) and intercept = min − minVw·slope. Keep ≤ 6 steps (−1…4). Test at 200% zoom because `clamp()` interacts with text zoom. — https://utopia.fyi/blog/clamp/

8.5 **SHOULD** use one variable typeface (or `system-ui`) with a display cut for headings (Linear: Inter Display for headings, Inter for body) and use weight/width axes for expressive emphasis rather than many files. — https://linear.app/now/how-we-redesigned-the-linear-ui ; https://android-developers.googleblog.com/2025/08/introducing-material-3-expressive-for-wear-os.html?hl=en ; https://web.dev/articles/font-best-practices

8.6 **MUST** use a 4 px base spacing scale (4, 8, 12, 16, 24, 32, 48, 64) and fluid space pairs for section gaps; every element aligns to grid/baseline/edge/optical centre; ±1 px optical adjustments allowed. — alignment: https://vercel.com/design/guidelines ; scale `[synthesis]`

8.7 **MUST** define radii as a concentric system (`inner = outer − padding`), ≤ 4 radius tokens; shadows as ≥ 2-layer tokens per elevation (≤ 3 elevations). — https://vercel.com/design/guidelines ; https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass.md

8.8 **MUST** define motion tokens (durations 100/160/200/300/400 ms; `--ease-out`, `--ease-in-out`, `--ease-drawer`; 2–3 spring presets) as DTCG `duration`/`cubicBezier`/`transition` tokens with a reduced-motion override set. — §3 sources; https://www.designtokens.org/tr/drafts/format/

8.9 **MUST** specify, for each component, all states: rest, hover (pointer:fine only), pressed, focus-visible, disabled, loading, selected, error, and for data views empty/sparse/dense/error. Minimum component set for these apps: Button (primary/secondary/ghost/danger), IconButton, Input + Field (label, hint, error), Select/Segmented, Toggle, Sheet/Tray, Dialog, Toast (with Undo), Menu/Command palette, List row, Skeleton, Badge/Status pill, Amount/Address/Identity display, Transaction review sheet, Tx status timeline. — states: https://vercel.com/design/guidelines ; tray pattern: https://hn.jakechampion.name/reader/https://benji.org/family-values ; set `[synthesis]`

8.10 **SHOULD** give distinct actions distinct shapes/emphasis (M3 Expressive: different shapes for cancel vs confirm; components may morph on press). — https://android-developers.googleblog.com/2025/08/introducing-material-3-expressive-for-wear-os.html?hl=en

8.11 **MUST** keep the token file small and generated: one `tokens.json` (DTCG 2025.10) → build step → `tokens.css` custom properties; no hard-coded colors/durations in components (lint for raw hex/ms). `[synthesis]` on https://www.designtokens.org/tr/drafts/format/

Minimal DTCG sketch:
```json
{
  "color": {
    "$type": "color",
    "neutral": { "1": { "$value": "oklch(0.99 0.003 260)" }, "12": { "$value": "oklch(0.21 0.01 260)" } },
    "accent":  { "9":  { "$value": "oklch(0.62 0.19 330)" } }
  },
  "semantic": {
    "$type": "color",
    "fg-default": { "$value": "{color.neutral.12}" },
    "accent-solid": { "$value": "{color.accent.9}" }
  },
  "motion": {
    "duration-fast": { "$type": "duration", "$value": { "value": 160, "unit": "ms" } },
    "ease-out": { "$type": "cubicBezier", "$value": [0.23, 1, 0.32, 1] }
  }
}
```
(OKLCH-string color values are illustrative; DTCG 2025.10 specifies a structured color object with colorSpace/components — check the spec's color section before generating.)

Sources: Linear redesign (28 Mar 2024) · Stripe accessible color systems (15 Oct 2019) · Utopia, Trys Mudford (25 Sep 2020) · DTCG draft · Apple Adopting Liquid Glass · Android Developers Blog M3E (25 Aug 2025).

---

## Reviewer quick checklist (top items)

- [ ] Job stories + positioning doc trace every feature (1.1–1.9)
- [ ] Press feedback ≤ 100 ms; optimistic + rollback/Undo (2.1–2.3)
- [ ] Undo over confirm; outcome-labelled confirm buttons (2.7–2.8)
- [ ] Command palette / Enter-⌘K model on desktop (2.11–2.12)
- [ ] All states designed: empty/loading/error/pending/offline (2.20, 6.7)
- [ ] transform/opacity only; < 300 ms; ease-out; no scale(0); interruptible (3.1–3.7)
- [ ] prefers-reduced-motion variant incl. view transitions (3.12)
- [ ] Targets ≥ 24 px (44 touch); focus not obscured; drag alternatives; no cognitive auth (4.2–4.6)
- [ ] axe in Playwright with wcag22aa = 0 violations + manual pass (4.9–4.10)
- [ ] LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1; Lighthouse mobile ≥ 90; JS ≤ 150 KiB initial (5.1–5.6)
- [ ] WOFF2 subset fonts, `optional`/`swap` with metric fallback (5.7)
- [ ] Pure domain + single store + machines; idempotent retries (6.1–6.6)
- [ ] fast-check model-based tests + visual snapshots of every state (6.9–6.11)
- [ ] DTCG tokens → CSS vars; no raw values in components (6.12, 8.11)
- [ ] Clear-signing review sheet: verb, recipient, amount, fee+asset, balance change (7.1–7.2)
- [ ] Lifecycle states signing→broadcasting→in-block→finalized; timeout = uncertain (7.6–7.8)
- [ ] Batch signatures; pay fee in held asset or sponsor (7.10–7.13)
- [ ] Privacy statement at point of action; third-party disclosure (7.18–7.19)

# Lessons

Look here when something breaks or before the live review. Rules that live in another `recipe/ref/` file are not repeated.

## Page

- Add `[hidden] { display: none !important; }` to the stylesheet.
- Give every grid column `minmax(0, 1fr)` and every input `width: 100%; min-width: 0`. No fixed-width element sets the page width.
- Don't rebuild the whole screen on a tap: photos reload and nothing can animate. Keep persistent nodes and animate from remembered positions after each render (`apps/2026-12-18-reserved/src/ui/motion.ts`).

## Host and signing

- "Sign in first", "not enough for the fee" or `Invalid: Payment` for somebody who is signed in: `recipe/ref/signed-in.md`.
- Load nothing that signs on the home page: it asks for the send permission at once.
- A person may hold both roles, such as an owner who books their own restaurant. Decide the role from the action, not from the account alone.

## Chat

- Key the worker's memory by contract address, so a redeploy does not mix old and new records.

## Live review

- Review at `https://<label>.paseo.li` inside the host frame, phone width first (390 to 500 px), then about 1280 px.
- CI screenshots run with reduced motion: judge animation live and in the filmstrips.
- Give the demo controls that skip ahead: every state must be reachable from inside the page.

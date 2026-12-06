# Settle Tab: design brief

## Who and what
For a group of friends after a dinner, trip or shared house bill. One job: get everyone square with as few payments as possible, then let each person pay their part in PAS from the Polkadot app without doubt about what they are signing.

Tone: warm, a little playful, completely clear about money. It should feel like the receipt on the table after a good meal.

## Screens and their one job
1. **Summary (top):** answer "where do I stand?" in one big number. Green when you are owed, red when you owe, neutral when square.
2. **The receipt:** every expense as a line item with dotted leaders, the total and the fair share each. Adding an expense starts with the amount.
3. **People:** who is on the tab, as initial avatars. A Paseo address is validated as you type.
4. **Settle up:** each payment as payer avatar → arrow → payee avatar with the amount. Your own payments stand out and have the Pay button.
5. **Review sheet:** before the Polkadot app asks you to approve, show exactly what will be signed: network, from (your app account), each recipient with name and shortened address, each amount, the total, and that a small network fee applies. Cancel is always visible.
6. **Result:** plain-language confirmation ("Paid 14.17 PAS to Ana") with a PAID stamp on those settle-up rows, or a clear error with Try again.

## Key flows
- First run: an empty receipt with a one-tap "Try a sample tab" and a short three-step explainer.
- Add expense: amount (focused first, large mono digits), what for, who paid (avatar chips). Enter submits.
- Pay: choose "I am…" once (auto-picked when your app address is on the tab), tap Pay, review sheet, approve in the Polkadot app, see the result.
- Share: copy link. The whole tab lives in the link.

## Research findings used
- Green for owed, red for owe is a learned convention; use it for balances. (Pratt IxD critique of Splitwise, 2026: https://ixd.prattsi.org/2026/02/design-critique-splitwise-mobile-app/)
- Settle-up as payer and payee avatars either side of an arrow reads instantly. (same)
- Amount field gets focus first in quick add; settle all of one person's debts in one go. (Aubergine Splitwise concept: https://www.aubergine.co/insights/the-art-of-spending-helping-splitwise-split-right)
- Review screen starts with an intent line naming the action and network; field order From, Amount, To, Fees; explicit labels; reject always visible; don't claim "sent" before it is on chain. (Ledger transaction design guidelines: https://developers.ledger.com/docs/device-app/integration/design-guidelines/transactions)
- Show decoded meaning, the sender account and the network, never opaque data. (Brave Wallet safer signing: https://brave.com/blog/safer-signing/)
- Show the total before commit and confirm in plain words with amount and recipient; validate identifiers live. (Mind the Product, fintech trust: https://www.mindtheproduct.com/ux-that-builds-trust-what-top-fintechs-get-right/)
- Tabular figures for amounts; a typeface where I, l and 1 differ for addresses. (Telerik, fintech fonts: https://www.telerik.com/blogs/font-strategies-fintech-websites-apps)

## Visual identity: "Receipt"
- **Type:** Instrument Serif for display (the big balance, headings), IBM Plex Mono for every amount, address and line item (tabular, I/l/1 distinct), system sans for body copy. All self-hosted.
- **Palette:** light: paper #f3ede2 page, receipt #fffcf5, ink #22201c, muted #77706a, owed #1c7a4c, owe #b3361f, stamp Polkadot pink #e6007a. Dark: page #12110f, receipt #1d1a16, ink #efe7da, muted #a59c90, owed #5fc792, owe #f08a75, stamp #ff4fa6.
- **Layout:** a single receipt column (max 560px) with a zig-zag torn edge, sections divided by dashed rules like a till slip. On desktop the receipt floats centred on the paper background with a soft shadow.
- **Iconography:** no icon set; initial avatars in muted tints, an arrow glyph, and a rotated rubber-stamp PAID mark.
- **Motion:** new line items print in (short slide and fade); the PAID stamp lands with a small scale-down thump. All motion off under prefers-reduced-motion.

## Critique log (live, v1.1.0 → v1.2.0)
- Quick-add form overflowed sideways at 500px: the amount input's natural width blew out the grid. Fixed with `minmax(0,1fr)` columns and full-width inputs.
- "Add me" showed before any account was shared: a `display` rule beat `hidden`. Fixed with a global `[hidden]` rule.
- The host asked for the payment permission the moment the page loaded, before anyone wanted to pay. Now it's asked right before the first payment.
- With no account shared, the chip now says to sign in with Polkadot at the top right.
- Settle rows had 6 items on a 5-column grid, so amounts wrapped to a new line. Fixed the column count.

## Layouts (v1.3.0)
- **Phone (up to 719px):** one column. The receipt (total, who's in, items) comes first, then the add-item card right under the item list, then Settle up and sharing. The add form sits where new lines land, like writing the next line on a receipt.
- **720 to 959px:** the same column, widened to 640px.
- **Desktop (960px and up):** two columns, capped at 1120px. The receipt sits on the left (7 parts); on the right (5 parts) a sticky rail holds Add an item, Settle up and sharing, so the actions stay in view while the receipt grows. Top padding of 88px clears the host's floating bar.
- Desktop review: the rail first got its own inner scrollbar when it was taller than the screen. Now it is sticky only on screens tall enough to show it whole. The sample button in the empty state now sits on its own line.

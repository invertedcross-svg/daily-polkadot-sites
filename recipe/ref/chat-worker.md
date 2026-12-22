# Chat worker and the other app surfaces

Read this when building the chat: a room in the app's Chats, run by the site's `worker`. No AI needed.

## What the chat must do

1. Let the person finish the core action there. The page sends people to the room at the right moment.
2. Post each event that changes what someone should do, once, in plain words.
3. Give every next step as a button or option, and let small steps finish there (join, confirm, approve, pay, sign).
4. Open the page in the right state for anything bigger (`navigateTo` or a `deeplink`).
5. Answer every typed message with a short line and the options that apply.
6. Keep working after a restart.

A single-person tool has a room too.

## What changed, and the proven fallback

Left: changed with host 0.38.1, not yet confirmed on a phone. Right: proven on a phone (16 to 18 Dec 2026, Android, host 0.37.2). The starter keeps the left side off in `starter/src/chain/switches.ts`. Turn a switch on, test it on a phone, then keep it or turn it back.

| Now | Fallback |
|---|---|
| `icon` is an `ImageSource`: `Inline` (PNG, JPEG or WebP, at most 64 KiB), `Bulletin` or `Archive`. No codec swap | Register again with no `icon`. A string icon got no room. Host 0.37.2 needs the codec swap in `apps/2026-12-20-the-usual/build-worker.mjs`. iOS source still takes a string |
| Buttons are `Button` nodes in a `Custom` card. Both apps refuse `Actions` (Android: proven on a phone, 16 Dec 2026), `RichText`, `File` and reactions | `Text` with numbered options. A typed number, or the option's words, is the press |
| The app may stop the worker when no room is open and no message is in flight | The worker polled every 15 s while the app was alive |

## Build the worker

Start from `starter/src/worker/`. Full example: `apps/2026-12-18-reserved/src/worker/`.

1. **Get the chat:** `const chat = await getChatManager()`. Outside the app it is `null`: return.
2. **Register the home room first**, before the chain or the account: "Proceed in chat" opens the first room.

```ts
const { roomId } = await chat.registerRoom({
  roomIdSource: "<slug>/home", name: "<Site name>",
  icon: { tag: "Inline", value: pngHex },
  config: { productSource: false, reactionDetails: false },
});
```

3. **Rooms:** Android refuses any other `config` (host 0.37.2 also sent `reportSeen: false`). The same `roomIdSource` always gives the same room. Use one per group (`<slug>/<id>`). Save the returned `roomId` to host storage for later calls and for the page. Several rooms per worker: proven on a phone (18 Dec 2026). `registerBot` is refused on both apps.
4. **Send:** `chat.sendMessage(roomId, payload, { alt })`, with `{ tag: "Text", value: { text } }` or `{ tag: "Custom", value: { messageType, payload } }`.
   - Always give `alt`, the chat list's preview, as one plain line: the app refuses line breaks and control characters in it (proven on a phone, 18 Dec 2026).
   - Limits: text 16 KiB, custom payload 256 KiB (from the SDK source).
5. **Draw cards:** `chat.onCustomMessageRenderingRequest(req => ...)` returns a source of renderer trees; `req.subscribeActions((actionId, payload) => ...)` receives presses. Redraw the card in place while sending, done and failed. Ours are untested; Mandate's ran on the same phone.
   - Run `assertFaceValid(json, { host: androidLimits })` from `@parity/product-sdk-renderer` in tests for every state: a misspelled prop is ignored in silence.
   - `Column` and `Row` have no gap: use margins and name all four edges. Set `Image` fit to `Cover` or `Contain`, or it stretches. Sizes are whole numbers.
   - Prefer `Primary` buttons: iOS draws `Secondary` white on white (from docs).
6. **Footer** (one action that matters now; both apps accept it, from docs, untested by us): `(await getTruApi()).chat.setRoomFooter({ roomId, footer: { tag: "Card", value: { messageType, payload } } })`, and draw it with `(await getRendererManager()).draw("ChatRoomFooter", (request, send) => ...)`. Set it back to `TextInput` when done, or typing stays blocked.
7. **Receive:** `chat.subscribeAction(a => ...)`; `a.payload.tag` is `MessagePosted`, `ActionTriggered` or `Command`. Typed messages: proven on a phone (17 Dec 2026).
8. **Numbered options:** keep each room's last options in host storage, so a number means what the person saw. A later plain message closes them. Code: `optionsText` and `pick` in `apps/2026-12-16-sign-off/src/worker/logic.ts`.
9. **Act and pay:** the worker signs with `getProductAccount("<label>.paseo", 0)`, as the page does: proven on a phone (18 Dec 2026), with the app's prompt. When money moves or something is given up, show the review sheet's words first and take a separate confirming tap or reply (`engineering.md`, "Transactions"); the starter's bot does this whenever a reply has `review`.
10. **Remember** room ids, posted events and card states in `getHostLocalStorage()` (`readJSON`, `writeJSON`). Write through one promise chain, right after each post.
11. **Catch up:** on start, read the contract and post what was missed. Poll every 15 s while running and post only changes. Schedule deadline notifications ahead: the worker may be stopped by then.
12. **Never leave a rejected promise.** It appears to end the worker silently (seen on a phone, 16 Dec 2026; the cause is inferred). Newer hosts may restart it (from docs). Keep these rules anyway:
    - Timeouts clear their timer and settle once, as `within` does in `apps/2026-12-18-reserved/src/worker/main.ts`. Never use `Promise.race` with a sleep that throws.
    - Give every fire-and-forget promise a `.catch`, and call `main().catch(() => undefined)`. Add `globalThis.addEventListener?.("unhandledrejection", e => e.preventDefault?.())`. Put a timeout on every host call.
13. **Report on itself:** there are no visible logs. Keep one status line in the home room, posted only when it changes: signed in or not, groups seen, rooms open, messages sent, last problem with its time, build stamp, app version from `system.info()`. On a new build post "Bot updated (build ...)" once. Never report a start-up problem with a notification: on dot.li it opens a permission sheet over the page (seen 17 Dec 2026).
14. **Bundle** with `starter/build-worker.mjs`: esbuild, minified, `charset: "ascii"`, failing on any byte over 127, because the app reads worker code as Latin-1.
15. **Declare it** in `polkadot-app-deploy.config.ts` (`deploy.md`) and add a `build:worker` script. The build stage's exit check requires that script and a test file in `src/worker/`.
16. **Test** against a fake chat: posts for each chain change, each press and typed answer, recovery after a restart.

### Link from the page to a room (Android, untested on a phone)

```ts
const id = `ChatExtension:ProductBot_${productId}:${roomId}`; // productId from system.getProductContext()
const hex = [...new TextEncoder().encode(id)].map(b => b.toString(16).padStart(2, "0")).join("");
await navigateTo(`polkadotapp://chat?chatId=${hex}`);
```

Show the button only when the worker has saved a room id. Fallback: `polkadotapp://chats` (the Chats tab), or words: "go to Chats and look for ...". On iOS use words. From a worker, `navigateTo` works only while the person is looking at that chat.

## Prove it in the app

Ask the owner to open the site in the app, go to its room and send a screenshot or recording. On a nightly build, add the worker by hand: Settings, Debug menu, Product bots, Add product: `https://worker.<label>.paseo/worker.js`. For a new build, remove the bot and add it again. Save the capture as `apps/<app>/proof/app-chat.<png|jpg|webp|mp4|webm|mov>`. Until then the chat is unproven. Never draw a mock chat as if it were the app.

## Other surfaces

Raw calls are on `await getTruApi()`. "Parity 1107" is defined in `stack.md`. None is tested by our sites.

| Surface | Call | Facts | Evidence |
|---|---|---|---|
| Notifications | `(await getNotificationManager()).push({ text, deeplink, scheduledAt })`, `cancel(id)` | `scheduledAt`: `bigint`, Unix ms. All products share one queue of 64. Our `title` is ignored: start the text with the site's name | Send, cancel: Parity 1107. Scheduling: untested |
| Payments | `(await getPaymentManager()).requestPayment({ id, amount, destination })`, `subscribePaymentStatus(id, cb)` | Pays an account, never a contract. A reused 32-byte `id` is refused: derive it from your state. Ends in `Completed`, `Failed` or `ClaimedPartially` (less arrived). Balance needs `BalanceAccess` | Untested; try a small amount first |
| Pocket card | `getPocketManager()`, `drawPocketCard(pocket, id, <Card />)` (react-renderer) | Config: `includes: { pocket: true }`, `pocket: { cards: [{ id, title, preview }] }`; `preview` is a JSON face in the worker archive. Always dark and shown offline: write "Closes Friday 18:00", not "2 hours left". Add link: `polkadotapp://pocket/add?product=<label>.paseo&card=<id>` | from the SDK source and docs; iOS unproven |
| Contacts | raw `contacts.pick({})` | An opaque handle: no name, no account. It can't invite or pay anyone. Invite with links or QR codes | from the SDK source |
| Scanner | raw `scanner.scan({ formats: ["Qr"], hint })` | No camera permission needed. dot.li answers `Unsupported`: keep a paste field | from docs |
| Storage | raw `localStorage.subscribe({ request: { key } })` | Page and worker share storage: a worker's write can update an open page | from the SDK source |
| Theme | `(await getThemeProvider()).subscribeTheme(cb)` | Light or dark, and a name | Parity 1107 |
| Trusted products | `trustedProducts: { "<other label>": ["storage"] }` in the deploy config | Bare label. Never grant `context` or `all`: the other site could sign as this one | from docs |

// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
// The worker is the bread club's chat (src/worker): a room per bakery for each regular (this
// week, skip, spares, receipts, out of the oven) and one for the baker (orders closed, buy the
// usuals, the bake list and dough, collect), built by `npm run build:worker`.
export default {
  domain: "the-usual-dec20.paseo",
  displayName: "The Usual",
  description: "A standing order for your Saturday loaf: it buys itself every Thursday at the cutoff, inside your limit, and the receipt lands in Chats.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 0] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 0], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

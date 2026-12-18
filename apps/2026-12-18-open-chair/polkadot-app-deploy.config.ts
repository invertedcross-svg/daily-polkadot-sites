// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
// The worker is the product chat (src/worker): a room per chair in Chats, built by `npm run build:worker`.
export default {
  domain: "open-chair-dec18.paseo",
  displayName: "Open Chair",
  description: "A barber's chair booked from Chats with a show-up deposit: back the moment you cancel in time or check in at the chair, and a freed slot passes down the waitlist, 15 minutes each.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 0] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 0], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

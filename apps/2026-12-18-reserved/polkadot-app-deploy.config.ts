// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
// The worker is the booking chat (src/worker): a room per restaurant for guests and a bookings
// room for each restaurant's owner, built by `npm run build:worker`.
export default {
  domain: "reserved-dec18.paseo",
  displayName: "Reserved",
  description: "Table bookings for any restaurant. Guests book in a few taps, and each booking gets its own chat in the Polkadot app to change it, say they're running late or ask a question.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 0] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 0], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

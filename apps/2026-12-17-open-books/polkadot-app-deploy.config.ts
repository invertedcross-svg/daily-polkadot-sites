// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
// The worker is the product chat (src/worker): a room per fund in Chats, built by `npm run build:worker`.
export default {
  domain: "open-books-dec17.paseo",
  displayName: "Open Books",
  description: "Spend a fund that OpenGov voted for the way voters were promised: budget lines fixed before the vote, two different real people sign every payout from Chats, and anyone can see every line drain.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 2] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 2], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

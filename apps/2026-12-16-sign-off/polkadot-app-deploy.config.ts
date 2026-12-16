// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
// The worker is the product chat (src/worker): a room per job in Chats, built by `npm run build:worker`.
export default {
  domain: "sign-off-dec16.paseo",
  displayName: "Sign Off",
  description: "Get paid for the work you deliver: your client locks the money before you start, and if they sign off or say nothing until the review date, it's paid to you by itself.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 0] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 0], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

// Product manifest for the Polkadot app, read by polkadot-app-deploy at deploy time.
// Keep domain, displayName and description equal to site.json. icon.png is 256 by 256.
export default {
  domain: "one-each-dec28.paseo",
  displayName: "One Each",
  description: "Give anything out by link, one to a person. If too many people come, a draw picks, and whoever missed out goes first next time.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 0] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 0], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

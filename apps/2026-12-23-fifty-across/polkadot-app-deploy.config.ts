// Product manifest for the Polkadot app, read by polkadot-app-deploy at deploy time.
// Keep domain, displayName and description equal to site.json. icon.png is 256 by 256.
export default {
  domain: "fifty-across-dec23.paseo",
  displayName: "Fifty Across",
  description: "One crossword at a time: the top half is free, the rest is 50 cents, straight to its maker.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 5] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 5], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
// The worker is the product chat (src/worker), built by `npm run build:worker`.
export default {
  domain: "fair-shake-dec16.paseo",
  displayName: "Fair Shake",
  description: "Fair sign-ups for weekly drop-in games: no racing for spots, whoever missed out goes first next week, fees held and refunded automatically, and balanced teams.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 1] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 1], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

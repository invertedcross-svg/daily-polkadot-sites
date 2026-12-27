// Product manifest for the Polkadot app, read by polkadot-app-deploy at deploy time.
// Keep domain, displayName and description equal to site.json. icon.png is 256 by 256.
export default {
  domain: "by-the-minute-dec27.paseo",
  displayName: "By the Minute",
  description: "Set a price for your time and share one link. The money runs while you're both there, and either of you can stop it.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 10] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 10], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

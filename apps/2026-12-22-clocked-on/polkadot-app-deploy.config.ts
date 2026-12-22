// Product manifest for the Polkadot app, read by polkadot-app-deploy at deploy time.
// Keep domain, displayName and description equal to site.json. icon.png is 256 by 256.
export default {
  domain: "clocked-on-dec22.paseo",
  displayName: "Clocked On",
  description: "Send \"no lunch\" when you work through it, and check your pay stub against your own record.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 2] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 2], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

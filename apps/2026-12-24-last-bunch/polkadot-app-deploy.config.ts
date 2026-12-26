// Product manifest for the Polkadot app, read by polkadot-app-deploy at deploy time.
// Keep domain, displayName and description equal to site.json. icon.png is 256 by 256.
export default {
  domain: "last-bunch-dec24.paseo",
  displayName: "Last Bunch",
  description: "One falling price for the last bunches on a market stall. Everyone who says yes pays the last price.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 11] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 11], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

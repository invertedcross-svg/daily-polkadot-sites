// Product manifest for the Polkadot app, read by polkadot-app-deploy at deploy time.
// Keep domain, displayName and description equal to site.json. icon.png is 256 by 256.
export default {
  domain: "best-offer-jan01.paseo",
  displayName: "Best Offer",
  description: "Sell one thing to whoever offers most. Every offer stays shut until the same second, with the money already in.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 0] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 0], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

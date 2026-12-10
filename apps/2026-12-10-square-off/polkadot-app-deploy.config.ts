// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "square-off-dec10.paseo",
  displayName: "Square Off",
  description: "Play a slow game of dots and boxes with friends: start a board, share the link, and take turns from the Polkadot app.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 1] }],
};

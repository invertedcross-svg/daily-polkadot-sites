// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "same-page-dec13.paseo",
  displayName: "Same Page",
  description: "Read a book with friends without spoilers: everyone keeps a bookmark in the Polkadot app, and notes past yours stay folded until you get there.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 3] }],
};

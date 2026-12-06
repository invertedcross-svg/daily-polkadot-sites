// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "settle-tab-dec06.paseo",
  displayName: "Settle Tab",
  description: "Split a shared bill and settle it in the fewest PAS payments.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 2, 0] }],
};

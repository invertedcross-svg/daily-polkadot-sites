// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "show-of-hands-dec08.paseo",
  displayName: "Show of Hands",
  description: "Settle a group decision in minutes: ask one question, share the link, and everyone raises one hand from the Polkadot app.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 1] }],
};

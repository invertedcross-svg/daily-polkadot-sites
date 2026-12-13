// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "arrivals-board-dec12.paseo",
  displayName: "Arrivals",
  description: "Get a group to the same place: start a trip board, share the link, and everyone posts when and how they arrive and leave from the Polkadot app, so people can share rides.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 1] }],
};

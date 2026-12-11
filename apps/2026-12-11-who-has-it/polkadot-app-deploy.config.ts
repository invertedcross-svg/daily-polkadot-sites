// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "who-has-it-dec11.paseo",
  displayName: "Who Has It",
  description: "Lend things to your neighbours and always know who has them: start a shelf, share the link, and check things out and in from the Polkadot app.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 0] }],
};

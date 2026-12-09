// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "habit-pact-dec09.paseo",
  displayName: "Habit Pact",
  description: "Keep a small daily habit with friends: start a pact, share the link, and everyone marks each day from the Polkadot app.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 4] }],
};

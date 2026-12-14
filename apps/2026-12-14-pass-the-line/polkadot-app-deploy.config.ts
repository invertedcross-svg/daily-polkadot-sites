// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "pass-the-line-dec14.paseo",
  displayName: "Pass the Line",
  description: "Write a poem with friends one line at a time: each person sees only the line before theirs, and the whole poem unfolds when the last line is in.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 1] }],
};

// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "witness-mark-dec07.paseo",
  displayName: "Witness Mark",
  description: "Prove a file existed today without sharing it: its fingerprint is sealed on Paseo and you keep a certificate.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 0] }],
};

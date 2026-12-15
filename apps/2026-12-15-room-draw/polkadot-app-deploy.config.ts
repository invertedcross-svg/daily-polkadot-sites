// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
export default {
  domain: "room-draw-dec15.paseo",
  displayName: "Room Draw",
  description: "Split the rent fairly, room by room: everyone seals what each room is worth to them, and Room Draw sets prices nobody would swap.",
  icon: { path: "./icon.png", format: "png" },
  executables: [{ kind: "app", path: "./dist", appVersion: [1, 0, 1] }],
};

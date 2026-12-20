// Product manifest for the Polkadot app. Read by polkadot-app-deploy at deploy time.
// The worker is the quiz chat (src/worker): a room per quiz for each team (answer, hand in,
// results, collect) and for the host (sheets coming in, pens down, ready to mark), built by
// `npm run build:worker`.
export default {
  domain: "pens-down-dec19.paseo",
  displayName: "Pens Down",
  description: "A weekly pub quiz run from one phone per team: answers sealed at pens down, marked in piles, the pot paid by the rules.",
  icon: { path: "./icon.png", format: "png" },
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 0] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 0], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};

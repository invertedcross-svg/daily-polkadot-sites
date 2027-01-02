// EXAMPLE, rewrite it: what this product's chat says and offers. Every line in [brackets] is a
// placeholder for the product's own words. script.look() must be a pure reading of the contract,
// because it runs every 15 seconds and before every answer.

import type { Failure } from "../chain/errors.ts";
import { putCall, readJar, takeCall } from "../chain/example.ts";
import { formatCash, parseCash } from "../domain/cash.ts";
import { LABEL } from "../site.ts";
import type { Script, Words } from "./bot.ts";

/** The product's own room. Registered first, because "Proceed in chat" opens the first room it finds. */
/**
 * The worker's own room. `acts: false`: it only reports status, and each group gets a room of its
 * own. `acts: true`, for a product with one room: what a person types here goes to `read` (give
 * `look` a view whose source is HOME.source), and typing "status" gets the status line.
 */
export const HOME: { source: string; name: string; acts: boolean } = { source: `${LABEL}/home`, name: "[Product name]", acts: false };

export interface Status { signedIn: boolean; account: boolean; rooms: number; problem: string | null; build: string; app: string }
export const homeWords = {
  hello: "[Hello: what this chat does, in one line]",
  updated: (build: string) => `[Updated: build ${build}]`,
  status: (s: Status) => `[Status: ${s.signedIn ? "signed in" : s.account ? "reading only" : "no account yet"}, rooms ${s.rooms}, build ${s.build}, ${s.app}${s.problem ? `, last problem: ${s.problem}` : ""}]`,
};

const failed: Record<Failure["code"], string> = {
  "no-host": "[Not inside the app]",
  "no-account": "[Not signed in]",
  "not-allowed": "[The app was not allowed to send]",
  declined: "[You turned it down]",
  timeout: "[The network took too long]",
  reverted: "[The contract refused it]",
  "cash-short": "[Not enough CASH]",
  photo: "[The file did not save]",
  "fees-short": "[The app gave no credit for the fee yet]",
  "not-deployed": "[The contract is not deployed yet]",
  "no-contract": "[The contract is not answering]",
  "dry-run": "[The network could not check it]",
  dispatch: "[It landed and failed]",
  unconfirmed: "[Not confirmed yet]",
  "already-sent": "[Already sent]",
  submit: "[It was not accepted]",
  unexpected: "[Something went wrong]",
};

const words: Words = {
  ask: "[Reply with a number:]",
  yes: "[Yes, send it]",
  no: "[No]",
  dropped: "[Dropped, nothing sent]",
  sending: "[Approve it in the app]",
  expired: "[That no longer applies]",
  busy: "[Still waiting for the last one]",
  offline: "[Cannot reach the network]",
  noAccount: "[Open the page and sign in]",
  failure: (f, sent) => failed[f.code] + (sent === "unknown" ? " [It may still go through: check before trying again]" : " [Nothing changed]"),
};

export const script: Script = {
  words,
  async look(contract) {
    const jar = await readJar(contract);
    return [{
      source: `${LABEL}/jar`,
      name: "[Jar]",
      events: [
        { key: "ready", text: "[The jar is ready. Type an amount to put in]", catchUp: true },
        ...(jar.total >= 10_000_000n ? [{ key: "ten", text: "[The jar reached 10 CASH]", catchUp: false, notify: "[Product name: the jar reached 10 CASH]" }] : []),
      ],
      options: [
        { id: "see", title: "[See the jar]" },
        ...(jar.mine > 0n ? [{ id: "take", title: `[Take out ${formatCash(jar.mine)}]` }] : []),
      ],
    }];
  },
  async act(contract, _me, _room, option) {
    const jar = await readJar(contract);
    if (option.id === "take") return { call: takeCall(), review: `[Take out ${formatCash(jar.mine)} CASH?]`, done: `[Took out ${formatCash(jar.mine)}]` };
    return { say: `[The jar holds ${formatCash(jar.total)}, yours ${formatCash(jar.mine)}]` };
  },
  async read(_contract, _me, _room, text) {
    const amount = parseCash(text);
    if (amount === null || amount === 0n) return { say: "[Type an amount, like 5]" };
    return { call: putCall(amount), review: `[Put in ${formatCash(amount)} CASH? You can take it out later]`, done: `[Put in ${formatCash(amount)}]` };
  },
};

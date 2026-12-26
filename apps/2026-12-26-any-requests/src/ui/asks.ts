// What each sheet says before anything is signed.

import { backCall, closeCall, notPlayedCall, openCall, settleCall, takeOffCall, type Tonight } from "../chain/requests.ts";
import { formatCash } from "../domain/cash.ts";
import { clockPm, money } from "../domain/words.ts";
import type { Ask } from "./sheet.ts";

type Done = () => void;
const cash = (u: bigint) => `${formatCash(u)} CASH, test money`;
const SEEN = "Your account, the song and the amount, on Paseo, a public test network";
const FEE = "Paid from the app’s free allowance";

export function backAsk(n: Tonight, song: number, amount: bigint, name: { value: string }, done: Done): Ask {
  const title = n.songs[song] ?? "";
  return {
    title: `Put ${money(amount)} on ${title}?`,
    name: { label: `Name ${n.name} sees`, value: name.value, keep: (v) => { name.value = v; } },
    rows: [
      ["Now", `${cash(amount)}, held by the contract`],
      [`If ${n.name} plays it`, "Paid out 10 minutes later"],
      [`If not by ${clockPm(n.closesAt)}`, "All of it is yours again"],
      ["Changed your mind", `Take it off until ${n.name} starts the song`],
      ["Everyone can see", SEEN],
      ["Network fee", FEE],
    ],
    button: `Put ${money(amount)} on it`,
    call: (c) => backCall(c, n.id, song, amount, name.value),
    done,
  };
}

export const takeOffAsk = (n: Tonight, pile: number, song: number, amount: bigint, over: boolean, done: Done): Ask => ({
  title: over ? `Take your ${money(amount)} back?` : `Take ${money(amount)} off ${n.songs[song] ?? "it"}?`,
  rows: [["Back to you", cash(amount)], ...(over ? [] : [["The song", "Drops down the line"] as const]), ["Network fee", FEE]],
  button: over ? `Take ${money(amount)} back` : `Take ${money(amount)} off`,
  call: () => takeOffCall(n.id, pile),
  done,
});

export const wrongAsk = (n: Tonight, pile: number, song: number, amount: bigint, total: bigint, done: Done): Ask => ({
  title: `Wasn’t that ${n.songs[song] ?? "your song"}?`,
  rows: [
    ["If most of the money agrees", `All ${money(total)} goes back to the people who put it there`],
    ["Your part of it", `${money(amount)} of ${money(total)}`],
    ["If it goes back", "You can’t put money down again tonight"],
    [`${n.name} sees`, "That you said so"],
    ["Network fee", FEE],
  ],
  button: "Say it wasn’t",
  call: () => notPlayedCall(n.id, pile),
  done,
});

export const closeAsk = (n: Tonight, waiting: number, done: Done): Ask => ({
  title: "Close the night?",
  rows: [["Songs still waiting", waiting ? `${waiting}. Their money goes back.` : "None"], ["Undo", "No. You can open another night."], ["Network fee", FEE]],
  button: "Close the night",
  call: () => closeCall(n.id),
  done,
});

export const settleAsk = (n: Tonight, d: { played: number[]; unplayed: number[]; earned: bigint }, back: bigint, done: Done): Ask => ({
  title: d.earned > 0n ? `Collect ${money(d.earned)}?` : `Send ${money(back)} back?`,
  rows: [
    ...(d.earned > 0n ? [["To you", cash(d.earned)] as const] : []),
    ...(d.unplayed.length ? [["Not played", `${money(back)} goes back to the people who put it there`] as const] : []),
    ["Undo", "No"], ["Network fee", FEE],
  ],
  button: d.earned > 0n ? `Collect ${money(d.earned)}` : "Send it back",
  call: () => settleCall(n.id, d.played, d.unplayed),
  done,
});

export const openAsk = (o: { name: string; place: string; closesAt: number; songs: readonly string[]; same: boolean }, done: Done): Ask => ({
  title: `Open until ${clockPm(o.closesAt)}?`,
  rows: [
    ["Songs", `${o.songs.length}`],
    ["When you start a song", "Its money is yours 10 minutes later"],
    ["What you don’t play", "Goes back to the people who asked"],
    ["Everyone can see", "Your name, the place, your songs and what you earn, on Paseo, a public test network"],
    ["Network fee", FEE],
  ],
  button: "Open the night",
  call: () => openCall(o.name, o.place, o.closesAt, o.same ? [] : o.songs),
  done,
});

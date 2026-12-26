// What each sheet says before anything is signed.

import { backCall, closeCall, notPlayedCall, openCall, settleCall, takeOffCall, type Tonight } from "../chain/requests.ts";
import { clockPm, money } from "../domain/words.ts";
import type { Ask } from "./sheet.ts";

type Done = () => void;
const TO = "Your account, in test money";
const FEE = ["Fee", "The app pays it"] as const;

export function backAsk(n: Tonight, song: number, amount: bigint, name: { value: string }, done: Done): Ask {
  const title = n.songs[song] ?? "";
  return {
    title: `Put ${money(amount)} on ${title}?`,
    name: { label: `Name ${n.name} sees`, value: name.value, keep: (v) => { name.value = v; } },
    rows: [
      ["Where it waits", `In a contract, not with ${n.name}. It’s test money`],
      [`If ${n.name} plays it`, "Paid out 10 minutes later"],
      [`If not by ${clockPm(n.closesAt)}`, "All of it is yours again"],
      ["Changed your mind", `Take it off until ${n.name} starts the song`],
      ["Everyone can see", "Your name here, your account, the song and the amount"],
      FEE,
    ],
    button: `Put ${money(amount)} on it`,
    call: (c) => backCall(c, n.id, song, amount, name.value),
    done,
  };
}

export const takeOffAsk = (n: Tonight, pile: number, song: number, amount: bigint, over: boolean, done: Done): Ask => ({
  title: over ? `Take your ${money(amount)} back?` : `Take ${money(amount)} off ${n.songs[song] ?? "it"}?`,
  rows: [["Goes to", TO], ...(over ? [] : [["The song", "Drops down the line"] as const]), FEE],
  button: over ? `Take ${money(amount)} back` : `Take ${money(amount)} off`,
  call: () => takeOffCall(n.id, pile),
  done,
});

export const wrongAsk = (n: Tonight, pile: number, song: number, amount: bigint, total: bigint, done: Done): Ask => ({
  title: `Wasn’t that ${n.songs[song] ?? "your song"}?`,
  rows: [
    ["If others say so too", `With more than half the ${money(total)}, everyone gets theirs back`],
    ["You have", `${money(amount)} of it`],
    ["If it goes back", "No more money from you tonight, so nobody says it for fun"],
    [`${n.name} sees`, "That you said so"],
    FEE,
  ],
  button: "That wasn’t it",
  call: () => notPlayedCall(n.id, pile),
  done,
});

export const closeAsk = (n: Tonight, waiting: number, done: Done): Ask => ({
  title: "Close the night?",
  rows: [["Songs with money waiting", waiting ? `${waiting}, and it goes back` : "None"], ["After this", "You can’t reopen it, only open another night"], FEE],
  button: "Close the night",
  call: () => closeCall(n.id),
  done,
});

export const settleAsk = (n: Tonight, d: { played: number[]; unplayed: number[]; earned: bigint }, back: bigint, done: Done): Ask => ({
  title: d.earned > 0n ? `Collect ${money(d.earned)}?` : `Send ${money(back)} back?`,
  rows: [
    ...(d.earned > 0n ? [["Goes to", TO] as const] : []),
    ...(d.unplayed.length ? [["Not played", `${money(back)} goes back to the guests`] as const] : []),
    ["After this", "The night is settled for good"], FEE,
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
    ["Everyone can see", "Your name, the place, your songs and what you earn"],
    FEE,
  ],
  button: `Open until ${clockPm(o.closesAt)}`,
  call: () => openCall(o.name, o.place, o.closesAt, o.same ? [] : o.songs),
  done,
});

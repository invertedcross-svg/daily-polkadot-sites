// What each sheet says before anything is signed.

import { backCall, closeCall, notPlayedCall, openCall, settleCall, takeOffCall, type Tonight } from "../chain/requests.ts";
import { clockPm, money } from "../domain/words.ts";
import type { Stop } from "../domain/night.ts";
import type { Ask } from "./sheet.ts";

type Done = () => void;
const TO = ["Goes to", "Your account, in test money. No fee"] as const;

export function backAsk(n: Tonight, song: number, amount: bigint, name: { value: string }, done: Done): Ask {
  const title = n.songs[song] ?? "";
  return {
    title: `Put ${money(amount)} on ${title}?`,
    name: { label: `Name ${n.name} sees`, value: name.value, keep: (v) => { name.value = v; } },
    promise: `Not played by ${clockPm(n.closesAt)}? All of it comes back.`,
    rows: [
      ["It costs", `${money(amount)} in test money, no fee`],
      [`If ${n.name} plays it`, `${n.name} gets it 10 minutes later`],
      ["Until it starts", "A contract holds it. You can still take it off"],
      ["Everyone can see", "This name, your account, the song and the amount"],
    ],
    button: `Put ${money(amount)} on it`,
    call: (c) => backCall(c, n.id, song, amount, name.value),
    done,
  };
}

export const takeOffAsk = (n: Tonight, pile: number, song: number, amount: bigint, over: boolean, done: Done): Ask => ({
  title: over ? `Take your ${money(amount)} back?` : `Take ${money(amount)} off ${n.songs[song] ?? "it"}?`,
  rows: [TO, ...(over ? [] : [["The song", "Drops down the line"] as const])],
  button: over ? `Take ${money(amount)} back` : `Take ${money(amount)} off`,
  call: () => takeOffCall(n.id, pile),
  done,
});

export const wrongAsk = (n: Tonight, pile: number, song: number, amount: bigint, total: bigint, done: Done): Ask => ({
  title: `Wasn’t that ${n.songs[song] ?? "your song"}?`,
  rows: [
    ["It all goes back if", `Guests with more than half the ${money(total)} say so`],
    ["You have", `${money(amount)} of it`],
    ["Then", "This was your last paid song tonight"],
    [`${n.name} sees`, "That you said so"],
  ],
  button: "That wasn’t it",
  call: () => notPlayedCall(n.id, pile),
  done,
});

export const closeAsk = (n: Tonight, waiting: readonly Stop[], done: Done): Ask => ({
  title: "Close the night?",
  rows: [["Goes back to guests", waiting.length ? `${money(waiting.reduce((x, s) => x + s.total, 0n))}, on ${waiting.length} ${waiting.length === 1 ? "song" : "songs"}` : "Nothing"], ["After this", "You can’t reopen it, only open another night"]],
  button: "Close the night",
  call: () => closeCall(n.id),
  done,
});

export const settleAsk = (n: Tonight, d: { played: number[]; unplayed: number[]; earned: bigint }, back: bigint, done: Done): Ask => ({
  title: d.earned > 0n ? `Collect ${money(d.earned)}?` : `Send ${money(back)} back?`,
  rows: [
    ...(d.earned > 0n ? [TO] : []),
    ...(d.unplayed.length ? [["Not played", `${money(back)} goes back to the guests`] as const] : []),
  ],
  button: d.earned > 0n ? `Collect ${money(d.earned)}` : "Send it back",
  call: () => settleCall(n.id, d.played, d.unplayed),
  done,
});

export const openAsk = (o: { name: string; place: string; closesAt: number; songs: readonly string[]; same: boolean }, done: Done): Ask => ({
  title: `Open until ${clockPm(o.closesAt)}?`,
  rows: [
    ["Everyone can see", "Your name, the place, your songs and what you earn"],
    ["Songs", `${o.songs.length}`],
    ["When you start a song", "Its money is yours 10 minutes later"],
    ["What you don’t play", "Goes back to the people who asked"],
  ],
  button: `Open until ${clockPm(o.closesAt)}`,
  call: () => openCall(o.name, o.place, o.closesAt, o.same ? [] : o.songs),
  done,
});

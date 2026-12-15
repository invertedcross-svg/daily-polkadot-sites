// What the draw page should show and offer, worked out from the chain's state alone.
// Pure, so every phase and role can be tested without a browser or a chain.

import type { Phase } from "../chain/types.ts";

export interface PersonState {
  who: string;
  name: string; // decrypted, or a fallback like "Someone"
  hasSealed: boolean;
  revealed: boolean;
  agreed: boolean;
  disagreed: boolean; // signed a different result than the first one
}

export interface ViewInput {
  phase: Phase;
  rooms: number;
  round: number;
  host: string;
  sealBy: number;
  revealBy: number;
  now: number;
  me: string | null; // null outside the Polkadot app or before sign-in
  people: PersonState[];
  hasLocalBid: boolean; // this device holds my sealed bid, so I can reveal it
  canSign: boolean; // inside the Polkadot app with an account
}

export type Action =
  | "join" | "open-in-app" | "bid" | "change-bid" | "reveal" | "lost-bid" | "agree"
  | "wait" | "reopen" | "extend" | "done" | "none";

export type StepState = "done" | "current" | "todo" | "stuck";
export interface Step { key: "join" | "seal" | "reveal" | "sign"; label: string; state: StepState }

export interface View {
  role: "outsider" | "member" | "host";
  action: Action;
  headline: string;
  detail: string;
  steps: Step[];
  deadline: { at: number; label: string } | null;
  waitingOn: string[]; // names
  seatsLeft: number;
}

const list = (names: string[]) =>
  names.length <= 1 ? names.join("") : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export function deriveView(v: ViewInput): View {
  const me = v.me?.toLowerCase() ?? null;
  const mine = me ? v.people.find((p) => p.who === me) ?? null : null;
  const role: View["role"] = !mine ? "outsider" : mine.who === v.host ? "host" : "member";
  const seatsLeft = Math.max(0, v.rooms - v.people.length);
  const full = seatsLeft === 0;
  const sealed = v.people.filter((p) => p.hasSealed);
  const revealed = v.people.filter((p) => p.revealed);
  const agreed = v.people.filter((p) => p.agreed);

  const stepStates = (): Step[] => {
    const order: Step["key"][] = ["join", "seal", "reveal", "sign"];
    const at: Record<Phase, number> = { none: 0, sealing: full ? 1 : 0, revealing: 2, agreeing: 3, signed: 4, disputed: 3, lapsed: v.revealBy ? 2 : full ? 1 : 0 };
    const cur = at[v.phase];
    const labels = { join: "Join", seal: "Seal bids", reveal: "Reveal", sign: "Sign" };
    return order.map((key, i) => ({
      key, label: labels[key],
      state: i < cur ? "done" : i === cur ? (v.phase === "lapsed" || v.phase === "disputed" ? "stuck" : v.phase === "signed" ? "done" : "current") : "todo",
    }));
  };

  const base = { role, steps: stepStates(), seatsLeft };
  const out = (action: Action, headline: string, detail: string, deadline: View["deadline"] = null, waitingOn: string[] = []): View =>
    ({ ...base, action, headline, detail, deadline, waitingOn });

  switch (v.phase) {
    case "none":
      return out("none", "This draw doesn't exist", "Check the link, or ask for a new one.");
    case "sealing": {
      const deadline = { at: v.sealBy, label: "Bids close" };
      if (!mine) {
        if (!full) {
          if (!v.canSign) return out("open-in-app", "You're invited", "Open this link in the Polkadot app to join and place your bid.", deadline);
          return out("join", "You're invited", `${seatsLeft === 1 ? "One room is" : `${seatsLeft} rooms are`} still free. Join to place your bid.`, deadline);
        }
        return out("none", "This draw is full", "Every room has someone. You can follow along, but you can't join.", deadline);
      }
      if (!mine.hasSealed) {
        const missing = full ? "" : ` ${seatsLeft === 1 ? "One more person" : `${seatsLeft} more people`} still need to join.`;
        return out("bid", "Say what each room is worth to you", `Your bid stays sealed until everyone has placed theirs.${missing}`, deadline);
      }
      const waiting = v.people.filter((p) => !p.hasSealed).map((p) => p.name);
      if (!full) {
        return out("change-bid", "Your bid is sealed", `${sealed.length} of ${v.rooms} sealed. Waiting for ${seatsLeft === 1 ? "one more person" : `${seatsLeft} more people`} to join${waiting.length ? ` and for ${list(waiting)} to bid` : ""}.`, deadline, waiting);
      }
      return out("change-bid", "Your bid is sealed", `${sealed.length} of ${v.rooms} sealed. Waiting for ${list(waiting)}. You can change your bid until the last one is in.`, deadline, waiting);
    }
    case "revealing": {
      const deadline = { at: v.revealBy, label: "Reveals close" };
      const waiting = v.people.filter((p) => !p.revealed).map((p) => p.name);
      if (!mine) return out("none", "Everyone has bid", `Bids are being revealed. ${revealed.length} of ${v.rooms} open so far.`, deadline, waiting);
      if (!mine.revealed) {
        if (!v.hasLocalBid) return out("lost-bid", "Everyone has bid, but your sealed bid isn't on this device", "Open Room Draw on the phone or computer you bid from to reveal it. If you can't, the host can start a new round once this one lapses.", deadline, waiting);
        return out("reveal", "Everyone has bid. Reveal yours", "One tap opens your sealed bid. Nobody can change a bid now.", deadline, waiting);
      }
      return out("wait", "Your bid is open", `${revealed.length} of ${v.rooms} revealed. Waiting for ${list(waiting)}.`, deadline, waiting);
    }
    case "agreeing": {
      const waiting = v.people.filter((p) => !p.agreed).map((p) => p.name);
      if (!mine) return out("none", "The rooms are drawn", `${agreed.length} of ${v.rooms} have signed.`, null, waiting);
      if (!mine.agreed) return out("agree", "The rooms are drawn", "Check your room and price, then sign to settle it. Anyone can object instead.", null, waiting);
      return out("wait", "You've signed", `${agreed.length} of ${v.rooms} signed. Waiting for ${list(waiting)}.`, null, waiting);
    }
    case "signed":
      return out("done", "Settled", `Signed by all ${v.rooms}. This is the record of what everyone agreed.`);
    case "disputed": {
      const odd = v.people.filter((p) => p.disagreed).map((p) => p.name);
      const why = odd.length ? `${list(odd)}'s site worked out a different result, so the draw stopped.` : "Someone objected to the result, so the draw stopped.";
      if (role === "host") return out("reopen", "The draw was stopped", `${why} You can start a new round; everyone bids again.`);
      return out("none", "The draw was stopped", `${why} The host can start a new round.`);
    }
    case "lapsed": {
      const inReveal = v.revealBy > 0;
      const late = v.people.filter((p) => (inReveal ? !p.revealed : !p.hasSealed)).map((p) => p.name);
      const why = inReveal
        ? `The time to reveal ran out before ${list(late)} revealed.`
        : full ? `Bids closed before ${list(late)} bid.` : `Bids closed before every room had someone.`;
      if (role === "host") return out(inReveal ? "reopen" : "extend", "The draw ran out of time", `${why} ${inReveal ? "Start a new round to bid again." : "Give everyone more time to finish."}`, null, late);
      return out("none", "The draw ran out of time", `${why} The host can ${inReveal ? "start a new round" : "give more time"}.`, null, late);
    }
  }
}

/** "in 3 days", "in 5 hours", "in 12 minutes", "now". */
export function until(at: number, now: number): string {
  const s = at - now;
  if (s <= 0) return "now";
  const m = Math.round(s / 60);
  if (m < 60) return `in ${Math.max(1, m)} minute${m === 1 ? "" : "s"}`;
  const h = Math.round(s / 3600);
  if (h < 48) return `in ${h} hour${h === 1 ? "" : "s"}`;
  const d = Math.round(s / 86400);
  return `in ${d} days`;
}

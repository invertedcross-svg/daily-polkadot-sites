// What one person sees of one job, worked out once and used by the page, the chat worker and the
// demo: whose move it is, the one clock, where the money is, and what they can do now, in words.

import { FILES_KEPT, refundOf, restOf, type Job, type Person, type Step } from "../domain/job.ts";
import { dollars } from "../domain/money.ts";
import { elsewhere, progress, relative, when, days as dayCount } from "../domain/clock.ts";
import { firstName, type ClientWords, type Words } from "../domain/words.ts";

export type Role = "freelancer" | "client" | "invitee" | "visitor";
export type Tone = "open" | "held" | "review" | "amber" | "ready" | "paid" | "back" | "ended";

export type ActId =
  | "share" | "cancel" | "lock" | "deliver" | "signOff" | "askChanges" | "flag" | "collect"
  | "reclaim" | "giveBack" | "files" | "reshare" | "remind";

export interface Act {
  id: ActId;
  title: string; // the button
  primary?: boolean;
  danger?: boolean;
  money?: bigint; // CASH base units that move when it's done
  /** What happens, in one or two sentences: the review sheet and the chat's confirm card. */
  words: string;
  /** True when it signs something on Paseo. */
  signs: boolean;
}

export interface Clock {
  label: string; // "Review until Wed 16 Dec, 15:00"
  other: string | null; // "09:00 in Toronto"
  whose: "freelancer" | "client";
  start: number;
  end: number;
  left: string; // "in 4 days"
  then: string; // what happens when it runs out
  ratio: number; // 0 to 1, how much has run
  days: number;
  over: boolean;
}

export interface MoneyView {
  total: bigint;
  toFreelancer: bigint; // already paid to her
  held: bigint; // in the contract, still to be decided
  toClient: bigint; // returned, or waiting for the client to take back
  waitingBack: boolean;
}

export interface TrailRow { at: number; block: number; text: string; when: string }

export interface JobView {
  job: Job;
  role: Role;
  words: Words | null;
  freelancer: string; // first names, or neutral words when sealed
  client: string;
  title: string;
  tone: Tone;
  status: string; // one line: whose move, in words
  next: string; // what happens next
  clock: Clock | null;
  money: MoneyView;
  acts: Act[];
  trail: TrailRow[];
  checklist: string[];
  people: { freelancer: Person; client: Person };
  /** Words for the people badges. */
  personWords: (p: Person) => string;
}

export interface ViewInput {
  job: Job;
  trail: Step[];
  me: string | null;
  now: number;
  words: Words | null;
  clientWords: ClientWords | null;
  hasLink: boolean; // this device holds the link key
  hasSecret: boolean; // this device holds the freelancer's secret
  tz?: string; // the reader's zone (defaults to the device's)
}

export const personWords = (p: Person) => (p === 2 ? "Verified person" : p === 1 ? "Verified person (lite)" : p === 0 ? "Not verified" : "Not checked");

export function roleOf(job: Job, me: string | null, hasLink: boolean): Role {
  const m = me?.toLowerCase() ?? null;
  if (m && m === job.freelancer) return "freelancer";
  if (m && job.client && m === job.client) return "client";
  if (job.phase === "open" && hasLink) return "invitee";
  return "visitor";
}

export function stepText(s: Step, f: string, c: string, checklist: string[]): string {
  switch (s.kind) {
    case 1: return `${f} wrote the job`;
    case 2: return `${c} locked the money`;
    case 3: return s.detail === 1 ? `${f} delivered the fix` : `${f} delivered`;
    case 4: return `${c} asked for changes (round ${s.detail})`;
    case 5: return `${c} said something's missing${checklist[s.detail - 1] ? `: "${checklist[s.detail - 1]}"` : ` (line ${s.detail})`}`;
    case 6: return `${c} signed off`;
    case 7: return `${f} collected, and the files unlocked`;
    case 8: return [`The fix didn't settle it, so the rest went back to ${c}`, "", `${f} gave the job back`, "The delivery date passed", "The files weren't collected in time"][s.detail - 1] ?? "The money went back";
    case 9: return `${c} took the money back`;
    case 10: return `${f} shared the files again`;
    case 11: return `${f} withdrew the job`;
  }
}

export function view(i: ViewInput): JobView {
  const { job: j, now } = i;
  const role = roleOf(j, i.me, i.hasLink);
  const w = i.words;
  const f = w ? firstName(w.from) : "The freelancer";
  const c = i.clientWords ? firstName(i.clientWords.name) : w ? firstName(w.to) : "The client";
  const you = (r: Role) => role === r;
  const F = you("freelancer") ? "you" : f;
  const C = you("client") ? "you" : c;
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const tz = i.tz;
  const otherTz = you("freelancer") ? i.clientWords?.tz : w?.tz;
  const at = (t: number) => when(t, tz);
  const rest = restOf(j);
  const lockedAt = i.trail.find((s) => s.kind === 2)?.at ?? j.createdAt;
  const lastChange = [...i.trail].reverse().find((s) => s.kind === 4 || s.kind === 5)?.at ?? lockedAt;
  const filesUntil = j.deliveredAt + FILES_KEPT;
  const title = w?.title ?? (role === "visitor" ? "A private job" : `Job ${j.id}`);
  const checklist = w?.checklist ?? Array.from({ length: j.items }, (_, n) => `Checklist line ${n + 1}`);

  // money
  const toFreelancer = (j.kickoffPaid ? j.kickoff : 0n) + (j.phase === "paid" ? rest : 0n);
  const toClient = j.phase === "refunded" ? refundOf(j) : 0n;
  const locked = j.client ? j.amount : 0n;
  const money: MoneyView = {
    total: j.amount, toFreelancer, toClient, waitingBack: j.phase === "refunded" && !j.refundTaken,
    held: j.phase === "refunded" ? (j.refundTaken ? 0n : toClient) : locked - toFreelancer,
  };

  const clockOf = (label: string, whose: "freelancer" | "client", start: number, end: number, then: string): Clock => ({
    label: `${label} ${at(end)}`, other: elsewhere(end, tz, otherTz), whose, start, end, left: relative(end, now), then,
    ratio: progress(start, end, now), days: dayCount(start, end), over: now > end,
  });

  const acts: Act[] = [];
  const add = (a: Act) => acts.push(a);
  let tone: Tone = "held";
  let status = "";
  let next = "";
  let clock: Clock | null = null;
  const kickoffLine = j.kickoff > 0n ? `${dollars(j.kickoff)} of it is ${F === "you" ? "yours" : `${f}'s`} on an on-time delivery` : "Nothing is paid before the work is signed off";

  switch (j.phase) {
    case "open": {
      tone = "open";
      if (role === "freelancer") {
        status = `Waiting for ${c} to lock ${dollars(j.amount)}`;
        next = `Send ${c} the link. Nothing starts until the money is locked, and ${c} can lock it until ${at(j.deliverBy)}.`;
        add({ id: "share", title: `Send ${c} the link`, primary: true, words: "Copies the job's link. It's the only way to open the job's words and lock it.", signs: false });
        add({ id: "cancel", title: "Withdraw the job", danger: true, words: "Withdraws the job before anyone locks money in it. The link stops working.", signs: true });
      } else if (role === "invitee") {
        status = `${f} wrote this job for you`;
        next = `Lock ${dollars(j.amount)} to start. ${cap(kickoffLine)}; the rest waits for your sign-off, and you get it back if ${f} misses a deadline.`;
        add({ id: "lock", title: `Lock ${dollars(j.amount)}`, primary: true, money: j.amount, words: `Sends ${dollars(j.amount)} into the Sign Off contract on Paseo, held by its rules, not by ${f}. ${cap(kickoffLine)}. The rest is ${f}'s when you sign off or say nothing for ${j.reviewDays} days after a delivery. If ${f} misses the delivery date or gives the job back, it all comes back to you.`, signs: true });
      } else {
        status = i.hasLink ? "This job has already been taken" : "This job is private";
        next = i.hasLink ? "Someone else locked it first." : "Only the person with its link can read it or lock it.";
      }
      clock = null;
      break;
    }
    case "locked": case "changes": case "flagged": {
      const late = now > j.deliverBy;
      const what = j.phase === "locked" ? "Deliver" : j.phase === "changes" ? `Deliver round ${j.roundsUsed} of changes` : "Deliver the fix";
      const start = j.phase === "locked" ? lockedAt : lastChange;
      tone = j.phase === "locked" ? "held" : "amber";
      const missing = j.flaggedItem ? checklist[j.flaggedItem - 1] : "";
      const reason = j.phase === "changes" ? `${cap(C)} asked for changes (${j.roundsUsed} of ${j.rounds}).` : j.phase === "flagged" ? `${cap(C)} said "${missing}" is missing. This is the one fix.` : "";
      if (late) {
        tone = "back";
        status = `The delivery date passed`;
        next = role === "client" ? `You can take back ${dollars(refundOf(j))} now.` : `${cap(C)} can take back ${dollars(refundOf(j))}.`;
        if (role === "client") add({ id: "reclaim", title: `Take back ${dollars(refundOf(j))}`, primary: true, money: refundOf(j), words: `Sends ${dollars(refundOf(j))} back to you from the contract. ${j.kickoffPaid ? `The ${dollars(j.kickoff)} kickoff stays with ${f}, as agreed.` : ""}`.trim(), signs: true });
      } else {
        clock = clockOf(`${what} by`, "freelancer", start, j.deliverBy, `If ${F} miss${F === "you" ? "" : "es"} it, ${C === "you" ? "you" : c} can take back ${dollars(refundOf(j))}.`);
        status = role === "freelancer" ? (reason || `${cap(c)} locked ${dollars(j.amount)}. Over to you.`) : role === "client" ? (reason ? `${reason} ${f} is on it.` : `${f} is working on it`) : `${f} is working on it`;
        next = role === "freelancer" ? `Deliver by ${at(j.deliverBy)}.${!j.kickoffPaid && j.kickoff > 0n ? ` ${dollars(j.kickoff)} is yours the moment you do.` : ""}` : `Due ${at(j.deliverBy)}. If it doesn't come, you can take back ${dollars(refundOf(j))}.`;
        if (role === "freelancer") {
          add({ id: "deliver", title: j.phase === "flagged" ? "Deliver the fix" : j.phase === "changes" ? "Deliver the changes" : "Deliver", primary: true, money: j.kickoffPaid ? undefined : j.kickoff || undefined, words: `Uploads previews ${c} can see now and the full files, locked until you collect. ${!j.kickoffPaid && j.kickoff > 0n ? `${dollars(j.kickoff)} is paid to you at once. ` : ""}${c} then has ${j.reviewDays} days to review.`, signs: true });
          if (role === "freelancer") add({ id: "remind", title: "Remind me the day before", words: "A reminder from the Polkadot app a day before the deadline.", signs: false });
        }
      }
      if (role === "freelancer") add({ id: "giveBack", title: "Give the job back", danger: true, words: `Ends the job and lets ${c} take back ${dollars(refundOf(j))}.${j.kickoffPaid ? ` The ${dollars(j.kickoff)} kickoff stays yours.` : ""} This can't be undone.`, signs: true });
      break;
    }
    case "delivered": {
      const over = now >= j.reviewEnds;
      tone = "review";
      const kept = now > filesUntil;
      if (kept) {
        tone = "back";
        status = "The files weren't collected in time";
        next = role === "client" ? `You can take back ${dollars(rest)}.` : `${cap(C)} can take back ${dollars(rest)}.`;
        if (role === "client") add({ id: "reclaim", title: `Take back ${dollars(rest)}`, primary: true, money: rest, words: `Sends ${dollars(rest)} back to you. ${f} kept the ${dollars(j.kickoff)} kickoff.`, signs: true });
        break;
      }
      if (!over) {
        clock = clockOf("Review until", "client", j.deliveredAt, j.reviewEnds, `If ${C === "you" ? "you don't" : `${c} doesn't`} answer, ${F === "you" ? "you're" : `${f} is`} paid ${dollars(rest)}.`);
        if (role === "client") {
          status = j.isFix ? `${f} delivered the fix` : `${f} delivered. Your move.`;
          next = `Sign off to pay ${dollars(rest)} and unlock the files. If you say nothing, ${f} is paid when the review time ends.`;
          add({ id: "signOff", title: `Sign off and pay ${dollars(rest)}`, primary: true, money: rest, words: `Releases ${dollars(rest)} to ${f}. The files unlock when ${f} collects. This can't be undone.`, signs: true });
          if (!j.isFix && j.roundsUsed < j.rounds) {
            add({ id: "askChanges", title: `Ask for changes (${j.roundsUsed + 1} of ${j.rounds})`, words: `Uses round ${j.roundsUsed + 1} of ${j.rounds}. ${f} has ${j.turnaroundDays} days to deliver the changes, and the review clock starts again then. Tell ${f} what to change in the chat.`, signs: true });
          } else {
            add({ id: "flag", title: "Something's missing", danger: true, words: j.isFix
              ? `Says the fix still misses a checklist line. ${dollars(rest)} goes straight back to you, ${f} keeps the ${dollars(j.kickoff)} kickoff, and the files stay locked.`
              : `The agreed rounds of changes are used. Pick the checklist line that's missing: ${f} gets one fix, ${j.turnaroundDays} days, and if it still misses it, ${dollars(rest)} comes back to you.`, signs: true });
          }
        } else if (role === "freelancer") {
          status = j.isFix ? `${cap(c)} is checking the fix` : `${cap(c)} is reviewing`;
          next = `If ${c} doesn't answer, you're paid ${dollars(rest)} ${at(j.reviewEnds)}.`;
          add({ id: "remind", title: "Remind me when it ends", words: "A reminder from the Polkadot app when the review time ends.", signs: false });
        } else {
          status = `${cap(c)} is reviewing`;
          next = "";
        }
      } else {
        tone = "ready";
        clock = clockOf("Collect by", "freelancer", j.reviewEnds, filesUntil, `After that the files may be gone from Bulletin, and ${C === "you" ? "you" : c} can take ${dollars(rest)} back.`);
        status = role === "freelancer" ? `${cap(c)} didn't answer, so ${dollars(rest)} is yours` : role === "client" ? "The review time ended" : "The review time ended";
        next = role === "freelancer" ? "Collect it. Collecting publishes your key, and the files unlock for the link holders." : `${f} can collect ${dollars(rest)} now, and the files unlock when ${f} does.`;
        if (role === "freelancer") add({ id: "collect", title: `Collect ${dollars(rest)}`, primary: true, money: rest, words: `Pays ${dollars(rest)} to you and publishes the key that unlocks the files for ${c}.${i.hasSecret ? "" : " This device doesn't hold your key: open Sign Off on the device you delivered from, or use your saved key link."}`, signs: true });
      }
      if (role === "freelancer") add({ id: "giveBack", title: "Give the job back", danger: true, words: `Ends the job and lets ${c} take back ${dollars(rest)}. The ${dollars(j.kickoff)} kickoff stays yours. This can't be undone.`, signs: true });
      break;
    }
    case "released": {
      tone = "ready";
      const kept = now > filesUntil;
      if (kept) {
        tone = "back";
        status = "The files weren't collected in time";
        next = role === "client" ? `You can take back ${dollars(rest)}.` : `${cap(C)} can take back ${dollars(rest)}.`;
        if (role === "client") add({ id: "reclaim", title: `Take back ${dollars(rest)}`, primary: true, money: rest, words: `Sends ${dollars(rest)} back to you.`, signs: true });
        break;
      }
      clock = clockOf("Collect by", "freelancer", j.reviewEnds > now ? j.deliveredAt : j.reviewEnds, filesUntil, `After that ${C === "you" ? "you" : c} can take ${dollars(rest)} back.`);
      status = role === "freelancer" ? `${cap(c)} signed off. ${dollars(rest)} is yours` : role === "client" ? `You signed off. ${f} collects next` : `${cap(c)} signed off`;
      next = role === "freelancer" ? "Collect it. Collecting publishes your key, and the files unlock for the link holders." : `The files unlock when ${f} collects ${dollars(rest)}.`;
      if (role === "freelancer") add({ id: "collect", title: `Collect ${dollars(rest)}`, primary: true, money: rest, words: `Pays ${dollars(rest)} to you and publishes the key that unlocks the files for ${c}.${i.hasSecret ? "" : " This device doesn't hold your key: open Sign Off on the device you delivered from, or use your saved key link."}`, signs: true });
      break;
    }
    case "paid": {
      tone = "paid";
      status = role === "freelancer" ? `Paid ${dollars(j.amount)} in full` : `Paid. The files are yours`;
      const gone = now > filesUntil;
      next = role === "client" ? (gone ? `Bulletin may no longer hold the files. Ask ${f} to share them again.` : `Download them by ${at(filesUntil)}, while Bulletin keeps them.`) : (gone ? `If ${c} still needs the files, share them again.` : `${c} can download the files until ${at(filesUntil)}.`);
      if (role === "client" || (role === "visitor" && i.hasLink)) add({ id: "files", title: "Download the files", primary: true, words: "Fetches the files from Bulletin and opens them with the published key and your link.", signs: false });
      if (role === "freelancer") add({ id: "reshare", title: "Share the files again", words: "Uploads the files again with the same key, for another two weeks on Bulletin.", signs: true });
      break;
    }
    case "refunded": {
      tone = "back";
      const amt = refundOf(j);
      if (!j.refundTaken) {
        status = role === "client" ? `${dollars(amt)} is back to collect` : `${dollars(amt)} goes back to ${c}`;
        next = role === "client" ? "Take it back to your account." : j.kickoffPaid ? `The ${dollars(j.kickoff)} kickoff stays ${F === "you" ? "yours" : `${f}'s`}.` : "";
        if (role === "client") add({ id: "reclaim", title: `Take back ${dollars(amt)}`, primary: true, money: amt, words: `Sends ${dollars(amt)} back to you from the contract.`, signs: true });
      } else {
        status = role === "client" ? `${dollars(amt)} came back to you` : `${dollars(amt)} went back to ${c}`;
        next = j.kickoffPaid && j.kickoff > 0n ? `${cap(F)} kept the ${dollars(j.kickoff)} kickoff.` : "";
      }
      break;
    }
    case "cancelled": {
      tone = "ended";
      status = role === "freelancer" ? "You withdrew this job" : `${f} withdrew this job`;
      next = "No money was locked.";
      break;
    }
  }

  const trail = i.trail.map((s) => ({ at: s.at, block: s.block, when: at(s.at), text: cap(stepText(s, F === "you" ? "You" : f, C === "you" ? "You" : c, checklist)) }));

  return {
    job: j, role, words: w, freelancer: f, client: c, title, tone, status, next, clock, money, acts, trail, checklist,
    people: { freelancer: j.freelancerPerson, client: j.clientPerson }, personWords,
  };
}

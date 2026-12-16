// What the job's room in Chats says and offers, worked out from the same JobView the page uses.
// Pure functions only: bot.ts feeds in what it read from Paseo, and posts what comes out.
//
// Rules for the room (RECIPE.md section 4c; Mandate's worker; the UX rules of
// Shawntabrizi/polkadot-chat-agents, MIT): post each change that alters someone's next move once,
// in plain words, with the clock and what happens when it runs out; every next step is a button;
// anything that moves money or can't be undone gets a confirm card with the page's own words; a
// typed message always gets a short answer and the buttons that apply.

import { dollars } from "../domain/money.ts";
import type { Act, JobView } from "../state/view.ts";

export interface ChatAction { actionId: string; title: string }
export interface Post { key: string; text: string; alt: string; actions: ChatAction[] }

/** What the worker remembers between restarts. */
export interface Memory {
  rooms: Record<string, string>; // job id -> roomId
  posted: Record<string, number>; // event key -> when it was posted
}
export const emptyMemory = (): Memory => ({ rooms: {}, posted: {} });

export const roomSource = (jobId: number) => `sign-off/job/${jobId}`;

/** Acts done on the page, not in the room: they need files or the clipboard. */
const ON_PAGE = new Set(["deliver", "files", "share", "reshare"]);

export type Parsed =
  | { kind: "act"; act: Act["id"]; jobId: number; stamp: number; confirmed: boolean }
  | { kind: "flag"; jobId: number; item: number; stamp: number; confirmed: boolean }
  | { kind: "page"; jobId: number }
  | { kind: "dismiss" };

const ACTS: readonly Act["id"][] = ["cancel", "lock", "signOff", "askChanges", "flag", "collect", "reclaim", "giveBack", "remind"];

/** Every button carries the job and how long its history was, so an old button can't act on a newer state. */
export function parseAction(id: string): Parsed | null {
  if (id === "no") return { kind: "dismiss" };
  const p = id.split(":");
  const int = (s: string | undefined) => (s !== undefined && /^\d{1,9}$/.test(s) ? Number(s) : NaN);
  if (p[0] === "page" && p.length === 2 && Number.isInteger(int(p[1]))) return { kind: "page", jobId: int(p[1]) };
  const confirmed = p[0] === "ok";
  const r = confirmed ? p.slice(1) : p;
  if (r[0] === "item" && r.length === 4) {
    const [j, it, st] = [int(r[1]), int(r[2]), int(r[3])];
    if ([j, it, st].some((n) => !Number.isInteger(n)) || it < 1 || it > 8) return null;
    return { kind: "flag", jobId: j, item: it, stamp: st, confirmed };
  }
  if (r.length !== 3 || !ACTS.includes(r[0] as Act["id"])) return null;
  const [j, st] = [int(r[1]), int(r[2])];
  if (!Number.isInteger(j) || !Number.isInteger(st)) return null;
  return { kind: "act", act: r[0] as Act["id"], jobId: j, stamp: st, confirmed };
}

const stamp = (v: JobView) => v.trail.length;

/** The buttons for a job: its acts, then the page. At most a handful, as chat-agents advises. */
export function actionsFor(v: JobView): ChatAction[] {
  const out: ChatAction[] = [];
  const id = v.job.id;
  for (const a of v.acts) {
    if (ON_PAGE.has(a.id)) out.push({ actionId: `page:${id}`, title: a.id === "deliver" ? `${a.title} on the page` : a.title });
    else out.push({ actionId: `${a.id}:${id}:${stamp(v)}`, title: a.title });
  }
  if (!out.some((a) => a.actionId === `page:${id}`)) out.push({ actionId: `page:${id}`, title: "Open the job" });
  return out.slice(0, 5);
}

/** Acts that move money or can't be undone get a confirm card first. */
export const needsConfirm = (a: Act) => a.signs && a.id !== "remind";

export function confirmCard(v: JobView, a: Act): Post {
  const head = `${v.title}: ${a.title.charAt(0).toLowerCase()}${a.title.slice(1)}?`;
  return {
    key: `confirm:${a.id}:${v.job.id}`,
    text: `${head}\n${a.words} The Polkadot app will ask you to approve it.`,
    alt: a.title,
    actions: [{ actionId: `ok:${a.id}:${v.job.id}:${stamp(v)}`, title: a.money ? `Yes, ${a.title.charAt(0).toLowerCase()}${a.title.slice(1)}` : "Yes, go ahead" }, { actionId: "no", title: "Not now" }],
  };
}

/** "Something's missing": one button per checklist line. */
export function flagPicker(v: JobView): Post {
  return {
    key: `pick:${v.job.id}:${stamp(v)}`,
    text: `Which line of the checklist is missing? ${v.freelancer} gets one fix; if it still misses it, ${dollars(v.job.amount - v.job.kickoff)} comes back to you.`,
    alt: "Pick the missing line",
    actions: [...v.checklist.slice(0, 7).map((line, n) => ({ actionId: `item:${v.job.id}:${n + 1}:${stamp(v)}`, title: line.length > 40 ? line.slice(0, 39) + "…" : line })), { actionId: "no", title: "Not now" }],
  };
}

export function flagConfirm(v: JobView, item: number): Post {
  const line = v.checklist[item - 1] ?? `line ${item}`;
  const rest = dollars(v.job.amount - v.job.kickoff);
  const what = v.job.isFix
    ? `The fix still misses "${line}", so ${rest} goes straight back to you and the files stay locked.`
    : `${v.freelancer} gets ${v.job.turnaroundDays} days to deliver "${line}". If the fix still misses it, ${rest} comes back to you.`;
  return {
    key: `confirm:flag:${v.job.id}`,
    text: `Say "${line}" is missing?\n${what} The Polkadot app will ask you to approve it.`,
    alt: "Say a line is missing",
    actions: [{ actionId: `ok:item:${v.job.id}:${item}:${stamp(v)}`, title: "Yes, it's missing" }, { actionId: "no", title: "Not now" }],
  };
}

function clockLine(v: JobView): string {
  const c = v.clock;
  if (!c || c.over) return v.next;
  return `${c.label}${c.other ? ` (${c.other})` : ""}, ${c.left}. ${c.then}`;
}

/** The events worth a message since last time, oldest first. Each key is posted once. */
export function newPosts(v: JobView, mem: Memory, now: number): Post[] {
  const out: Post[] = [];
  const id = v.job.id;
  const add = (key: string, text: string, alt: string, withActions = true) => {
    if (mem.posted[key]) return;
    out.push({ key, text, alt, actions: withActions ? actionsFor(v) : [] });
  };
  const hello = `${id}:hello`;
  const firstTime = !mem.posted[hello];
  if (firstTime) {
    const who = v.role === "freelancer" ? `you and ${v.client}` : v.role === "client" ? `you and ${v.freelancer}` : `${v.freelancer} and ${v.client}`;
    add(hello, `This room follows "${v.title}" between ${who}: ${dollars(v.job.amount)}, ${v.job.rounds} round${v.job.rounds === 1 ? "" : "s"} of changes, ${v.job.reviewDays} review days. I'll post here whenever it's someone's move, and remind you before a clock runs out. Type a question any time.`, `Room for ${v.title}`, false);
  }
  // History steps: on the first visit only the latest one, after that each new one.
  const steps = v.trail;
  const from = firstTime ? Math.max(0, steps.length - 1) : 0;
  for (let n = 0; n < steps.length; n++) {
    const key = `${id}:t${n}`;
    if (n < from) { mem.posted[key] = mem.posted[key] || now; continue; }
    if (mem.posted[key]) continue;
    const last = n === steps.length - 1;
    // The newest step is posted as the job's status, which already says what just happened.
    add(key, last ? `${v.status}. ${clockLine(v)}`.replace(/\.\./g, ".").trim() : `${steps[n].text}.`, steps[n].text, last);
  }
  // A clock about to run out, for the person whose move it is.
  const c = v.clock;
  const mine = c && ((c.whose === "client" && v.role === "client") || (c.whose === "freelancer" && v.role === "freelancer"));
  if (c && mine && !c.over && c.end - now <= 24 * 3600) {
    add(`${id}:soon:${c.end}`, `${c.label}: ${c.left}. ${c.then}`, "A clock runs out soon");
  }
  // The review ran out with no answer: the freelancer can collect.
  if (v.job.phase === "delivered" && now >= v.job.reviewEnds && v.tone === "ready") {
    add(`${id}:silence:${v.job.reviewEnds}`, v.role === "freelancer" ? `${v.client} didn't answer in ${v.job.reviewDays} days, so ${dollars(v.job.amount - v.job.kickoff)} is yours to collect.` : `The review time ended without an answer, so ${v.freelancer} can collect ${dollars(v.job.amount - v.job.kickoff)}.`, "Review time ended");
  }
  return out;
}

/** The answer to anything typed in the room: where things stand and the buttons that apply. */
export function answer(v: JobView, text: string, now: number): Post {
  const t = text.trim().toLowerCase();
  const rest = dollars(v.job.amount - v.job.kickoff);
  let line: string;
  if (/^(help|\?|what is|how does)/.test(t)) {
    line = `Sign Off holds the job's money in a contract on Paseo, not with either of you. ${v.freelancer} delivers, ${v.client} has ${v.job.reviewDays} days to sign off, ask for one of ${v.job.rounds} rounds of changes or say something's missing, and if nobody answers, ${v.freelancer} is paid. Every deadline works both ways, so nobody can freeze the money.`;
  } else if (/money|paid|pay|refund|back|where/.test(t)) {
    const m = v.money;
    line = `Of ${dollars(m.total)}: ${dollars(m.toFreelancer)} paid to ${v.role === "freelancer" ? "you" : v.freelancer}, ${dollars(m.held)} held by the contract${m.toClient ? `, ${dollars(m.toClient)} back to ${v.role === "client" ? "you" : v.client}` : ""}. ${v.next}`;
  } else if (/change|round|missing/.test(t)) {
    line = `${v.job.roundsUsed} of ${v.job.rounds} rounds of changes used.${v.job.roundsUsed >= v.job.rounds ? ` After that, if a checklist line is missing, there's one fix, then ${rest} goes back.` : ""}`;
  } else if (/file|download|unlock|key/.test(t)) {
    line = v.job.phase === "paid" ? "The files are unlocked: open the job to download them." : `The full files unlock when ${v.freelancer} collects. Previews are on the page now${v.job.previewCid ? "" : " once delivered"}.`;
  } else {
    line = `${v.status}. ${clockLine(v)}`;
  }
  return { key: `answer:${now}`, text: line.replace(/\.\./g, ".").trim(), alt: v.status, actions: actionsFor(v) };
}

/** One line for each act's result. */
export function doneWords(a: Act["id"], v: JobView): string {
  switch (a) {
    case "lock": return `Done: ${dollars(v.job.amount)} is locked. ${v.freelancer} can start.`;
    case "signOff": return `Done: you signed off. ${v.freelancer} collects ${dollars(v.job.amount - v.job.kickoff)} next, and that unlocks your files.`;
    case "askChanges": return `Done: round ${v.job.roundsUsed} of changes asked. Tell ${v.freelancer} what to change.`;
    case "flag": return v.job.phase === "refunded" ? "Done: the money is back in your account." : `Done: ${v.freelancer} has until ${v.clock?.label.replace(/^Deliver the fix by /, "") ?? "the new deadline"} to fix it.`;
    case "collect": return `Done: ${dollars(v.job.amount - v.job.kickoff)} is in your account, and the files are unlocked for ${v.client}.`;
    case "reclaim": return "Done: the money is back in your account.";
    case "giveBack": return `Done: the job is ended, and ${v.client} can take the money back.`;
    case "cancel": return "Done: the job is withdrawn.";
    default: return "Done.";
  }
}

// ---------------------------------------------------------------- options as plain text
// Android build 1100 shows only plain text from a product (no Actions, and a Custom card stopped the
// worker), so the worker writes a post's buttons as numbered options and reads a typed reply back.

export type Option = { actionId: string; title: string };

export const optionsText = (text: string, actions: Option[]) =>
  [text, actions.length ? "Reply with a number:\n" + actions.map((a, i) => `${i + 1}. ${a.title}`).join("\n") : ""].filter(Boolean).join("\n\n");

/** Which offered option a typed reply picks: "2", "2.", "lock", "Lock $300". */
export function pick(typed: string, actions: Option[]): Option | null {
  const t = typed.trim().toLowerCase().replace(/[.)!]+$/, "");
  if (/^\d{1,2}$/.test(t)) return actions[Number(t) - 1] ?? null;
  if (t.length < 3) return null;
  return actions.find((a) => a.title.toLowerCase() === t) ?? actions.find((a) => a.title.toLowerCase().startsWith(t)) ?? null;
}

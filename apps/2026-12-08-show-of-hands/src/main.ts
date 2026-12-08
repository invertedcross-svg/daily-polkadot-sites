import "./style.css";
import { SignerManager, HostProvider, DevProvider, type SignerAccount } from "@parity/product-sdk-signer";
import { requestPermission } from "@parity/product-sdk-host";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { submitAndWatch } from "@parity/product-sdk-tx";
import { ss58ToH160 } from "@parity/product-sdk-address";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi, type Hex } from "viem";
import site from "../site.json";
import artifact from "../contracts/build/ShowOfHands.json";
import book from "../contracts/deployments.json";
import {
  type Poll, type Summary, type Draft, DURATIONS, LIMITS, ERROR_WORDS,
  byteLength, checkDraft, toArgs, percentages, leaders, isOpen, timeLeft, elapsed, verdict,
  pollIdFromHash, shortAddr, samplePoll, applyHand,
} from "./poll";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ABI = artifact.abi as Abi;
const CONTRACT = book.contracts.ShowOfHands.address as Hex;
/** Who reads when nobody is signed in: the public dev account, for dry runs only. */
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const PLANCK = 10n ** 10n;

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;
let chain: Chain | null = null;
let me: SignerAccount | null = null;
let myH160: string | null = null;
let free: bigint | null = null;
let canSubmit = false;
let busy = false;
let hostState: "looking" | "browser" | "no-account" | "ready" | "error" = "looking";

// ── Contract calls ──
class ContractError extends Error {}
function plainRevert(data: Hex): string {
  try {
    const e = decodeErrorResult({ abi: ABI, data });
    return ERROR_WORDS[e.errorName] ?? "Paseo turned the request down.";
  } catch { return "Paseo turned the request down."; }
}
interface DryRun { data: Hex; weight: { ref_time: bigint; proof_size: bigint }; deposit: bigint }
async function dryRun(fn: string, args: unknown[], origin = me?.address ?? READER): Promise<DryRun> {
  if (!chain) throw new ContractError("Not connected to Paseo yet.");
  const input = encodeFunctionData({ abi: ABI, functionName: fn, args });
  const r = await chain.assetHub.apis.ReviveApi.call(origin, CONTRACT, 0n, undefined, undefined, hexToBytes(input) as never);
  if (!r.result.success) throw new ContractError("Paseo couldn't run the request. Try again in a moment.");
  const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
  const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
  if (out.flags & 1) throw new ContractError(plainRevert(data));
  const dep = r.max_storage_deposit as { type: string; value: bigint };
  return { data, weight: r.weight_required, deposit: dep.type === "Charge" ? dep.value : 0n };
}
async function read<T>(fn: string, args: unknown[]): Promise<T> {
  const { data } = await dryRun(fn, args);
  return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
}

async function fetchPoll(id: number): Promise<Poll> {
  const r = await read<[string, bigint, bigint, bigint, number, string, string[], number[]]>("getPoll", [BigInt(id)]);
  return {
    id, creator: r[0], opensAt: Number(r[1]), closesAt: Number(r[2]), now: Number(r[3]),
    voters: Number(r[4]), question: r[5], options: [...r[6]], counts: r[7].map(Number),
  };
}
async function fetchRecent(limit = 8): Promise<{ list: Summary[]; now: number }> {
  const r = await read<[bigint[], string[], bigint[], number[], string[], bigint]>("recent", [0n, BigInt(limit)]);
  return {
    list: r[0].map((id, i) => ({ id: Number(id), question: r[1][i], closesAt: Number(r[2][i]), voters: Number(r[3][i]), creator: r[4][i] })),
    now: Number(r[5]),
  };
}
async function fetchHand(id: number): Promise<number | null> {
  if (!myH160) return null;
  const h = await read<number>("handOf", [BigInt(id), myH160]);
  return h ? h - 1 : null;
}

// ── State ──
type View = "ask" | "poll" | "loading" | "missing";
let view: View = "ask";
let current: Poll | null = null;
let readAt = 0; // Date.now() when `current` was read
let myHand: number | null = null; // the answer my hand is on
let picked: number | null = null; // the answer selected on screen
let sample = false;
let recent: Summary[] | null = null;
let recentNow = 0;
let recentAt = 0;

const chainNow = () => (current ? current.now + Math.floor((Date.now() - readAt) / 1000) : 0);
const live = () => (current ? { ...current, now: chainNow() } : null);

// ── Ask form ──
const draftOpts: string[] = ["", ""];
let minutes: number = DURATIONS[1].minutes;
let showErrors = false;

function renderDurations() {
  $("durations").innerHTML = DURATIONS.map((d) =>
    `<label><input type="radio" name="dur" value="${d.minutes}" ${d.minutes === minutes ? "checked" : ""}/>${d.label}</label>`).join("");
}
function renderOpts(focusIndex?: number) {
  const check = checkDraft(draft());
  $("opts").innerHTML = draftOpts.map((o, i) => {
    const err = showErrors || o ? check.options[i] : "";
    return `<li class="opt"><span class="opt-n" aria-hidden="true">${String.fromCharCode(65 + i)}</span>
      <input type="text" id="opt-${i}" value="${esc(o)}" maxlength="120" placeholder="${["The Thai place", "Tacos by the harbour", "Pizza in the office", "Salad bar", "Somewhere new", "Skip it this week"][i]}" aria-label="Answer ${String.fromCharCode(65 + i)}" ${err ? `aria-invalid="true" aria-describedby="opt-err-${i}"` : ""} autocomplete="off" />
      ${draftOpts.length > LIMITS.minOptions ? `<button type="button" class="icon-btn" data-remove="${i}" aria-label="Remove answer ${String.fromCharCode(65 + i)}"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>` : "<span></span>"}
      ${err ? `<p class="opt-err" id="opt-err-${i}">${esc(err)}</p>` : ""}</li>`;
  }).join("");
  $<HTMLButtonElement>("add-opt").hidden = draftOpts.length >= LIMITS.maxOptions;
  if (focusIndex !== undefined) $(`opt-${focusIndex}`)?.focus();
}
const draft = (): Draft => ({ question: $<HTMLTextAreaElement>("q").value, options: draftOpts, minutes });

function renderAskState() {
  const q = $<HTMLTextAreaElement>("q");
  const n = byteLength(q.value.replace(/\s+/g, " ").trim());
  $("q-count").textContent = String(n);
  const check = checkDraft(draft());
  const qn = $("q-note");
  const qErr = (showErrors || n > LIMITS.questionBytes) && check.question;
  qn.classList.toggle("err", !!qErr);
  qn.innerHTML = qErr ? esc(check.question!) : `<span id="q-count">${n}</span> of ${LIMITS.questionBytes} characters`;
  q.setAttribute("aria-invalid", qErr ? "true" : "false");
  const st = $("ask-status");
  const post = $<HTMLButtonElement>("post");
  if (busy) return;
  post.disabled = !me || !chain;
  st.className = "note";
  if (showErrors && check.form) { st.className = "note err"; st.textContent = check.form; return; }
  if (hostState === "looking") st.textContent = "";
  else if (hostState === "browser") st.textContent = "Posting needs the Polkadot app. Open this page there to post; you can draft it here.";
  else if (hostState === "no-account") st.textContent = "Use Sign in with Polkadot on the Polkadot bar to post.";
  else if (hostState === "error") st.textContent = "Couldn't reach Paseo right now. Try again in a moment.";
  else if (free === 0n) st.textContent = "Your account has no PAS for the network fee yet. Add some test PAS, then post.";
  else st.textContent = "";
}
function autosize(t: HTMLTextAreaElement) { t.style.height = "auto"; t.style.height = `${t.scrollHeight + 4}px`; }

$("q").addEventListener("input", (e) => { autosize(e.target as HTMLTextAreaElement); renderAskState(); });
$("opts").addEventListener("input", (e) => {
  const t = e.target as HTMLInputElement;
  const i = Number(t.id.replace("opt-", ""));
  if (Number.isInteger(i)) {
    draftOpts[i] = t.value;
    const check = checkDraft(draft());
    const li = t.closest("li")!;
    const err = check.options[i];
    t.toggleAttribute("aria-invalid", !!err);
    let p = li.querySelector<HTMLElement>(".opt-err");
    if (err && !p) { p = document.createElement("p"); p.className = "opt-err"; p.id = `opt-err-${i}`; li.append(p); t.setAttribute("aria-describedby", p.id); }
    if (p) { if (err) p.textContent = err; else { p.remove(); t.removeAttribute("aria-describedby"); } }
    renderAskState();
  }
});
$("opts").addEventListener("keydown", (e) => {
  const t = e.target as HTMLInputElement;
  if ((e as KeyboardEvent).key !== "Enter" || !t.id.startsWith("opt-")) return;
  e.preventDefault();
  const i = Number(t.id.replace("opt-", ""));
  if (i < draftOpts.length - 1) $(`opt-${i + 1}`).focus();
  else if (draftOpts.length < LIMITS.maxOptions) { draftOpts.push(""); renderOpts(i + 1); }
});
$("opts").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-remove]");
  if (!b) return;
  const i = Number(b.dataset.remove);
  draftOpts.splice(i, 1);
  renderOpts(Math.min(i, draftOpts.length - 1));
  renderAskState();
});
$("add-opt").addEventListener("click", () => {
  if (draftOpts.length >= LIMITS.maxOptions) return;
  draftOpts.push("");
  renderOpts(draftOpts.length - 1);
});
$("durations").addEventListener("change", (e) => { minutes = Number((e.target as HTMLInputElement).value); });

$("ask").addEventListener("submit", (e) => {
  e.preventDefault();
  showErrors = true;
  renderOpts();
  renderAskState();
  const check = checkDraft(draft());
  if (!check.ok) {
    if (check.question) $("q").focus();
    else { const bad = check.options.findIndex(Boolean); if (bad >= 0) $(`opt-${bad}`).focus(); }
    return;
  }
  if (!me || !chain) return;
  void reviewCreate();
});

// ── Review sheet ──
type Pending = { kind: "create"; args: NonNullable<ReturnType<typeof toArgs>>; dry: DryRun; expectId: number }
  | { kind: "vote"; poll: Poll; option: number; prev: number | null; dry: DryRun };
let pending: Pending | null = null;

const fmtPas = (v: bigint, digits = 4) => {
  const whole = v / PLANCK;
  const frac = (v % PLANCK).toString().padStart(10, "0").slice(0, digits).replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""} PAS`;
};
const row = (k: string, v: string, sub = "") => `<div><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ""}</dd></div>`;

const FEE = "A small network fee in PAS, shown when you approve";
function buildTx(fn: string, args: unknown[], dry: DryRun) {
  const pad = (n: bigint) => (n * 13n) / 10n + 1n;
  return chain!.assetHub.tx.Revive.call({
    dest: CONTRACT as never,
    value: 0n,
    data: hexToBytes(encodeFunctionData({ abi: ABI, functionName: fn, args })) as never,
    weight_limit: { ref_time: pad(dry.weight.ref_time), proof_size: pad(dry.weight.proof_size) },
    storage_deposit_limit: pad(dry.deposit),
  });
}

async function reviewCreate() {
  const args = toArgs(draft());
  if (!args) return;
  const st = $("ask-status");
  st.className = "note"; st.textContent = "Checking the poll with Paseo…";
  try {
    const dry = await dryRun("createPoll", [args.question, args.options, args.minutes]);
    const expectId = Number(decodeFunctionResult({ abi: ABI, functionName: "createPoll", data: dry.data }) as bigint);
    pending = { kind: "create", args, dry, expectId };
    const fee = FEE;
    const dur = DURATIONS.find((d) => d.minutes === args.minutes)?.label ?? `${args.minutes} minutes`;
    $("review-intent").textContent = "Review new poll · Paseo Asset Hub";
    $("review-h").textContent = args.question;
    $("review-list").innerHTML =
      row("From", `Your account ${esc(shortAddr(me!.address, 6))}`, "product account") +
      row("Contract", `Show of Hands contract ${esc(shortAddr(CONTRACT))}`) +
      row("Does", `Posts this poll with ${args.options.length} answers`, esc(args.options.join(" · "))) +
      row("Closes", `In ${dur}`) +
      row("PAS sent", "None") +
      row("Fees", esc(fee), dry.deposit > 0n ? `Plus a storage deposit of up to ${esc(fmtPas((dry.deposit * 13n) / 10n))} for keeping the poll on Paseo` : "");
    $("review-note").textContent = "Polls are public and can't be edited or deleted once posted.";
    $("review-go").innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-hand"/></svg>Post the poll`;
    st.textContent = "";
    $<HTMLDialogElement>("review").showModal();
  } catch (e) {
    st.className = "note err";
    st.textContent = `The poll can't be posted yet: ${(e as Error).message}`;
  }
}

async function reviewVote() {
  const p = current;
  if (!p || picked === null || !me || !chain) return;
  const st = $("vote-status");
  st.className = "note"; st.textContent = "Checking with Paseo…";
  try {
    const dry = await dryRun("vote", [BigInt(p.id), picked]);
    pending = { kind: "vote", poll: p, option: picked, prev: myHand, dry };
    const fee = FEE;
    const to = p.options[picked];
    $("review-intent").textContent = "Review your hand · Paseo Asset Hub";
    $("review-h").textContent = myHand === null ? `Raise your hand for “${to}”` : `Move your hand to “${to}”`;
    $("review-list").innerHTML =
      row("Poll", esc(p.question), `Poll #${p.id}`) +
      row("From", `Your account ${esc(shortAddr(me.address, 6))}`, "product account") +
      row("Contract", `Show of Hands contract ${esc(shortAddr(CONTRACT))}`) +
      row("Does", myHand === null ? `Adds your hand to “${esc(to)}”` : `Moves your hand from “${esc(p.options[myHand])}” to “${esc(to)}”`) +
      row("PAS sent", "None") +
      row("Fees", esc(fee), dry.deposit > 0n ? `Plus a storage deposit of up to ${esc(fmtPas((dry.deposit * 13n) / 10n))}` : "");
    $("review-note").textContent = "Hands are public on Paseo. You can move yours until the poll closes; after that the count is final.";
    $("review-go").innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-hand"/></svg>${myHand === null ? "Raise my hand" : "Move my hand"}`;
    st.textContent = "";
    $<HTMLDialogElement>("review").showModal();
  } catch (e) {
    st.className = "note err";
    st.textContent = `Your hand can't be raised: ${(e as Error).message}`;
  }
}

$("review").addEventListener("close", () => {
  const d = $<HTMLDialogElement>("review");
  const go = d.returnValue === "go";
  d.returnValue = "";
  const p = pending;
  pending = null;
  if (go && p) void send(p);
  else ($(p?.kind === "create" ? "post" : "raise") as HTMLButtonElement).focus();
});

async function send(p: Pending) {
  if (!me || !chain || busy) return;
  const st = $(p.kind === "create" ? "ask-status" : "vote-status");
  const btn = $<HTMLButtonElement>(p.kind === "create" ? "post" : "raise");
  busy = true; btn.disabled = true; st.className = "note";
  if (p.kind === "vote") renderBars();
  try {
    if (!canSubmit) {
      st.textContent = "Allow Show of Hands to send transactions in the Polkadot app.";
      const perm = await requestPermission({ tag: "ChainSubmit", value: undefined });
      if (!perm.ok || !perm.value) throw Object.assign(new Error("sending wasn't allowed in the Polkadot app"), { nothingSent: true });
      canSubmit = true;
    }
    st.textContent = "Approve in the Polkadot app.";
    const tx = p.kind === "create"
      ? buildTx("createPoll", [p.args.question, p.args.options, p.args.minutes], p.dry)
      : buildTx("vote", [BigInt(p.poll.id), p.option], p.dry);
    const res = await submitAndWatch(tx, me.getSigner(), {
      waitFor: "finalized",
      onStatus: (s) => {
        if (s === "broadcasting") st.textContent = "Sending to Paseo…";
        if (s === "in-block") st.textContent = "Included in a block. Waiting for it to be final…";
      },
    });
    if (!res.ok) throw Object.assign(new Error(res.error.message), { nothingSent: true });
    if (!res.value.ok) throw new Error("Paseo rejected it. Nothing changed in the poll");
    const block = res.value.block.number;
    busy = false;
    void refreshBalance();
    if (p.kind === "create") {
      let id = p.expectId;
      try {
        const { list } = await fetchRecent(10);
        const mine = list.find((s) => s.creator.toLowerCase() === myH160 && s.question === p.args.question);
        if (mine) id = mine.id;
      } catch { /* fall back to the dry run's id */ }
      resetAsk();
      toast(`Poll #${id} posted in block #${block}. Share the link.`);
      location.hash = `#p=${id}`;
    } else {
      myHand = p.option;
      picked = p.option;
      try { current = await fetchPoll(p.poll.id); readAt = Date.now(); }
      catch { current = applyHand(p.poll, p.prev, p.option); }
      renderPoll(true);
      st.className = "note ok";
      st.textContent = `Hand ${p.prev === null ? "raised" : "moved"} for “${p.poll.options[p.option]}” in block #${block}.`;
      void loadRecent();
    }
  } catch (e) {
    busy = false;
    const err = e as Error & { nothingSent?: boolean };
    st.className = "note err";
    st.textContent = `${p.kind === "create" ? "The poll wasn't posted" : "Your hand wasn't counted"}: ${err.message}. ${err.nothingSent ? "Nothing was sent. " : ""}You can try again.`;
    if (p.kind === "create") renderAskState(); else renderPoll();
  }
}

function resetAsk() {
  $<HTMLTextAreaElement>("q").value = "";
  autosize($<HTMLTextAreaElement>("q"));
  draftOpts.splice(0, draftOpts.length, "", "");
  showErrors = false;
  renderOpts();
  renderAskState();
}

// ── Poll view ──
function renderBars() {
  const p = live();
  if (!p) return;
  const open = isOpen(p);
  const pct = percentages(p.counts);
  const lead = leaders(p.counts);
  const canPick = open && !busy;
  $("bars").innerHTML = p.options.map((o, i) => {
    const checked = picked === i;
    const isLead = lead.includes(i);
    const tags = [
      myHand === i ? `<span class="tag mine"><svg class="ic" aria-hidden="true"><use href="#i-hand"/></svg>Your hand</span>` : "",
      isLead && lead.length === 1 ? `<span class="tag lead">${open ? "Leading" : "Decided"}</span>` : isLead ? `<span class="tag lead">Tied</span>` : "",
    ].join("");
    const n = p.counts[i];
    return `<button type="button" class="bar${isLead ? " lead" : ""}" role="radio" aria-checked="${checked}" tabindex="${(picked ?? myHand ?? 0) === i ? 0 : -1}" data-i="${i}" ${canPick ? "" : "disabled"}
      aria-label="${esc(o)}: ${n} ${n === 1 ? "hand" : "hands"}, ${pct[i]} percent${myHand === i ? ", your hand" : ""}${isLead ? (lead.length === 1 ? (open ? ", leading" : ", decided") : ", tied") : ""}">
      <span class="fill" style="width:${pct[i]}%"></span>
      <span class="bar-label">${open ? `<span class="radio" aria-hidden="true"></span>` : ""}<span>${esc(o)}</span><span class="bar-tags">${tags}</span></span>
      <span class="bar-num" aria-hidden="true"><span class="bar-pct">${pct[i]}%</span><span class="bar-count">${n} ${n === 1 ? "hand" : "hands"}</span></span>
    </button>`;
  }).join("");
}

function renderRaise() {
  const p = live();
  const btn = $<HTMLButtonElement>("raise"), txt = $("raise-text"), st = $("vote-status");
  if (!p) return;
  const open = isOpen(p);
  btn.hidden = !open;
  if (busy) { btn.disabled = true; return; }
  const target = picked;
  const changed = target !== null && target !== myHand;
  txt.textContent = target === null ? "Pick an answer" : myHand === null ? "Raise my hand" : changed ? "Move my hand here" : "Your hand is here";
  if (sample) { btn.disabled = !changed; if (!st.classList.contains("ok")) st.textContent = ""; return; }
  btn.disabled = !changed || !me || !chain;
  if (st.classList.contains("ok") || st.classList.contains("err")) return;
  if (!open) st.textContent = "";
  else if (hostState === "no-account") st.textContent = "Use Sign in with Polkadot on the Polkadot bar to raise your hand.";
  else if (free === 0n) st.textContent = "Your account has no PAS for the network fee yet. Add some test PAS first.";
  else if (target === null && myHand === null) st.textContent = "Tap an answer, then raise your hand.";
  else st.textContent = "";
}

function renderFacts() {
  const p = live();
  if (!p) return;
  const open = isOpen(p);
  const secs = p.closesAt - p.now;
  $("poll-num").textContent = sample ? "Sample" : `Poll #${p.id}`;
  const left = $("poll-left");
  left.textContent = timeLeft(secs);
  left.classList.toggle("closed", !open);
  $("f-hands").textContent = String(p.voters);
  $("f-hands-k").textContent = p.voters === 1 ? "hand raised" : "hands raised";
  if (open) {
    const m = Math.ceil(secs / 60);
    const [n, k] = m < 60 ? [m, m === 1 ? "minute left" : "minutes left"] : m < 48 * 60 ? [Math.floor(m / 60), Math.floor(m / 60) === 1 ? "hour left" : "hours left"] : [Math.floor(m / 1440), "days left"];
    $("f-left").textContent = String(n); $("f-left-k").textContent = k;
  } else { $("f-left").textContent = "0"; $("f-left-k").textContent = "closed, count is final"; }
  const used = Math.round(elapsed(p) * 100);
  $("f-meter").setAttribute("aria-valuenow", String(used));
  ($("f-meter").firstElementChild as HTMLElement).style.width = `${used}%`;
  $("f-closes").textContent = new Date(p.closesAt * 1000).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  $("f-creator").textContent = sample ? "Sample" : myH160 && p.creator.toLowerCase() === myH160 ? `You (${shortAddr(p.creator)})` : shortAddr(p.creator);
  $("f-contract").textContent = sample ? "Nothing, it's a sample" : `Show of Hands contract ${shortAddr(CONTRACT)}`;
  $("copy-link").hidden = sample;
  $("refresh").hidden = sample;
}

function renderPoll(pop = false) {
  const p = live();
  if (!p) return;
  $("poll-q").textContent = p.question;
  $("verdict").textContent = verdict(p);
  $("sample-band").hidden = !sample;
  renderBars();
  renderFacts();
  renderRaise();
  if (pop) {
    const tag = $("bars").querySelector(".tag.mine");
    tag?.classList.add("pop");
  }
}

$("bars").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".bar");
  if (!b || b.disabled) return;
  pick(Number(b.dataset.i));
});
$("bars").addEventListener("keydown", (e) => {
  const k = (e as KeyboardEvent).key;
  const p = current;
  if (!p || !["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", " "].includes(k)) return;
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".bar");
  if (!b || b.disabled) return;
  e.preventDefault();
  const i = Number(b.dataset.i);
  if (k === " ") { pick(i); return; }
  const n = p.options.length;
  const next = (i + (k === "ArrowDown" || k === "ArrowRight" ? 1 : -1) + n) % n;
  pick(next, true);
});
function pick(i: number, focus = false) {
  picked = i;
  const st = $("vote-status");
  if (!busy) { st.className = "note"; st.textContent = ""; }
  renderBars();
  renderRaise();
  if (focus) $("bars").querySelector<HTMLElement>(`[data-i="${i}"]`)?.focus();
}

$("raise").addEventListener("click", () => {
  if (sample && current && picked !== null) {
    const prev = myHand;
    current = applyHand(current, myHand, picked);
    myHand = picked;
    renderPoll(true);
    const st = $("vote-status");
    st.className = "note ok";
    st.textContent = `In a real poll, the Polkadot app would ask you to approve this. Your hand is now on “${current.options[picked]}”.${prev !== null ? " It moved, so the count stayed fair." : ""}`;
    return;
  }
  void reviewVote();
});

$("copy-link").addEventListener("click", async () => {
  const url = location.href;
  try { await navigator.clipboard.writeText(url); toast("Link copied. Send it to the room."); }
  catch { prompt("Copy this link", url); }
});
$("refresh").addEventListener("click", () => { if (current && !sample) void loadPoll(current.id, true); });

// ── Recent polls ──
function renderBoard() {
  const list = $("board-list");
  $("board-h").textContent = "On Paseo now";
  if (hostState === "looking" || (chain && recent === null)) {
    list.innerHTML = `<li class="board-skel" aria-hidden="true"></li><li class="board-skel" aria-hidden="true"></li><li class="board-skel" aria-hidden="true"></li>`;
    $("board-count").textContent = "";
    return;
  }
  if (!chain || !recent) {
    list.innerHTML = `<li class="board-empty">${hostState === "error" ? "Couldn't load polls from Paseo right now." : "Open this page in the Polkadot app to see the polls people are running."}</li>`;
    $("board-count").textContent = "";
    return;
  }
  if (!recent.length) {
    list.innerHTML = `<li class="board-empty">No polls yet. Yours could be the first.</li>`;
    return;
  }
  const now = recentNow + Math.floor((Date.now() - recentAt) / 1000);
  const openCount = recent.filter((s) => s.closesAt > now).length;
  $("board-count").textContent = openCount ? `${openCount} open` : "";
  list.innerHTML = recent.map((s) => {
    const open = s.closesAt > now;
    const mine = myH160 && s.creator.toLowerCase() === myH160;
    return `<li><a class="board-item" href="#p=${s.id}" ${current?.id === s.id && view === "poll" && !sample ? 'aria-current="page"' : ""}>
      <span class="bi-q">${esc(s.question)}</span>
      <span class="bi-sub">#${s.id} · ${open ? timeLeft(s.closesAt - now) : "Closed"}${mine ? " · yours" : ""}</span>
      <span class="bi-hands">${s.voters}<small>${s.voters === 1 ? "hand" : "hands"}</small></span>
    </a></li>`;
  }).join("");
}
async function loadRecent() {
  if (!chain) { renderBoard(); return; }
  try { const r = await fetchRecent(8); recent = r.list; recentNow = r.now; recentAt = Date.now(); }
  catch { recent = recent ?? []; }
  renderBoard();
}

// ── Routing ──
function show(v: View) {
  view = v;
  $("ask").hidden = v !== "ask";
  $("poll").hidden = v !== "poll";
  $("poll-state").hidden = v !== "loading" && v !== "missing";
  $("poll-skeleton").hidden = v !== "loading";
  $("poll-state-body").hidden = v !== "missing";
  $("facts").hidden = v !== "poll";
  $("how").hidden = v === "poll" && !sample;
  $("try-sample").hidden = v === "poll" && sample;
}
function missing(h: string, p: string) {
  $("poll-state-h").textContent = h;
  $("poll-state-p").textContent = p;
  show("missing");
}

let loadJob = 0;
async function loadPoll(id: number, quiet = false) {
  const job = ++loadJob;
  if (!chain) {
    if (hostState === "looking") { show("loading"); return; }
    missing(`Poll #${id}`, hostState === "error" ? "Couldn't reach Paseo right now. Try again in a moment." : "This poll lives on Paseo. Open this link in the Polkadot app to see the count and raise your hand.");
    return;
  }
  if (!quiet) show("loading");
  try {
    const [p, hand] = await Promise.all([fetchPoll(id), fetchHand(id).catch(() => null)]);
    if (job !== loadJob) return;
    const first = !current || current.id !== p.id || sample;
    current = p; readAt = Date.now(); sample = false;
    myHand = hand;
    if (first) picked = hand;
    show("poll");
    renderPoll();
    renderBoard();
    if (first && !quiet) $("poll").classList.add("arrive");
  } catch (e) {
    if (job !== loadJob) return;
    if (quiet && view === "poll") { toast("Couldn't refresh the count. Try again in a moment."); return; }
    missing(`Poll #${id}`, (e as Error).message);
  }
}

function route() {
  const hash = location.hash;
  $("poll").classList.remove("arrive");
  const st = $("vote-status"); st.className = "note"; st.textContent = "";
  if (hash === "#sample") {
    sample = true;
    current = samplePoll(Math.floor(Date.now() / 1000)); readAt = Date.now();
    myHand = null; picked = null;
    show("poll");
    renderPoll();
    renderBoard();
    $("poll").classList.add("arrive");
    return;
  }
  sample = false;
  const id = pollIdFromHash(hash);
  if (id !== null) { void loadPoll(id); return; }
  if (hash && hash !== "#") { missing("No poll here", "This link doesn't point to a poll. Check that the whole link was copied."); return; }
  current = null;
  show("ask");
  renderAskState();
  renderBoard();
}
window.addEventListener("hashchange", () => { route(); $("stage").focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "smooth" }); });

// Keep the countdown and the count fresh.
setInterval(() => {
  if (document.hidden) return;
  if (view === "poll" && current) { renderFacts(); if (!isOpen(live()!) && !$("raise").hidden) renderPoll(); }
}, 15_000);
setInterval(() => {
  if (document.hidden || !chain || busy) return;
  if (view === "poll" && current && !sample && !$<HTMLDialogElement>("review").open) void loadPoll(current.id, true);
  void loadRecent();
}, 30_000);

// ── Toast ──
let toastTimer = 0;
function toast(msg: string) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el.classList.remove("show"), 2600);
}

// ── Polkadot app ──
function setChip(state: "on" | "off" | "err", text: string) {
  const c = $("host");
  c.classList.toggle("on", state === "on"); c.classList.toggle("err", state === "err");
  c.querySelector(".chip-text")!.textContent = text;
}
async function refreshBalance() {
  if (!me || !chain) return;
  try {
    const info = await chain.assetHub.query.System.Account.getValue(me.address);
    free = info.data.free;
    setChip("on", `Connected · ${fmtPas(free, 2)}`);
  } catch { /* keep the chip as is */ }
  renderAskState(); renderRaise();
}
function rerender() {
  if (view === "ask") renderAskState();
  if (view === "poll") renderPoll();
  renderBoard();
}
async function connectHost() {
  // Ask for the transaction permission only when someone posts or votes, not on load.
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: "show-of-hands", hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: "show-of-hands", requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 }),
  });
  const res = await manager.connect();
  if (!res.ok) {
    hostState = "browser";
    setChip("off", "In a browser · open in the Polkadot app to vote");
    route(); return;
  }
  hostState = "no-account";
  setChip("off", "Polkadot app · sign in to vote");
  try { chain = await openChain(); }
  catch { hostState = "error"; setChip("err", "Couldn't reach Paseo"); route(); return; }
  const acct = await manager.getProductAccount(site.name, 0);
  if (acct.ok) {
    me = acct.value;
    try { myH160 = ss58ToH160(me.address).toLowerCase(); } catch { myH160 = null; }
    hostState = "ready";
    setChip("on", "Connected to the Polkadot app");
  }
  route();
  void loadRecent();
  void refreshBalance();
}

// ── Start ──
renderDurations();
renderOpts();
route();
connectHost().catch((e) => {
  hostState = "error";
  setChip("err", `Polkadot app connection failed: ${(e as Error).message}`);
  rerender();
  route();
});

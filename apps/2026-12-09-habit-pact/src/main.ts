import "./style.css";
import { SignerManager, HostProvider, DevProvider, type SignerAccount } from "@parity/product-sdk-signer";
import { requestPermission } from "@parity/product-sdk-host";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { submitAndWatch } from "@parity/product-sdk-tx";
import { ss58ToH160 } from "@parity/product-sdk-address";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi, type Hex } from "viem";
import site from "../site.json";
import artifact from "../contracts/build/HabitPact.json";
import book from "../contracts/deployments.json";
import {
  type Pact, type Row, type Draft, LENGTHS, ERROR_WORDS, THREADS,
  checkDraft, checkName, toArgs, deviceOffset, offsetLabel, dayIndex, isOver, lastOpenDay, isDone,
  standings, doneCount, currentStreak, dayDate, fmtDay, weeks, secondsToNextDay, fmtWait, verdict,
  pactIdFromHash, shortAddr, samplePact, applyMark, bits,
} from "./pact";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ABI = artifact.abi as Abi;
const CONTRACT = book.contracts.HabitPact.address as Hex;
/** Who reads when nobody is signed in: the public dev account, for dry runs only. */
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const PLANCK = 10n ** 10n;
const SITE_URL = `https://${site.name.replace(/\.paseo$/, "")}.paseo.li/`;
const OFFSET = deviceOffset();

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;
let chain: Chain | null = null;
let me: SignerAccount | null = null;
let myH160: string | null = null;
let free: bigint | null = null;
let canSubmit = false;
let busy = false;
let hostState: "looking" | "browser" | "no-account" | "ready" | "error" = "looking";

// ── Remembered name (only on this device) ──
const NAME_KEY = "habit-pact:name";
const savedName = () => { try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; } };
const saveName = (n: string) => { try { localStorage.setItem(NAME_KEY, n); } catch { /* storage off */ } };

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

type RawPact = [string, number, number, number, number, bigint, string, readonly string[], readonly string[], readonly bigint[]];
async function fetchPact(id: number): Promise<Pact> {
  const r = await read<RawPact>("getPact", [BigInt(id)]);
  return {
    id, creator: r[0], offsetMinutes: Number(r[1]), startDay: Number(r[2]), length: Number(r[3]), today: Number(r[4]),
    now: Number(r[5]), habit: r[6],
    members: r[7].map((a, i) => ({ address: a, name: r[8][i], marks: r[9][i] })),
  };
}
type RawRow = { id: bigint; habit: string; length: number; dayIndex: number; marks: bigint; members: number };
async function fetchMine(): Promise<Row[]> {
  if (!myH160) return [];
  const [rows] = await read<[readonly RawRow[], bigint]>("pactsOf", [myH160, 0n, 12n]);
  return rows.map((r) => ({ id: Number(r.id), habit: r.habit, length: Number(r.length), dayIndex: Number(r.dayIndex), marks: r.marks, members: Number(r.members) }));
}

// ── State ──
type View = "home" | "pact" | "loading" | "missing";
let view: View = "home";
let current: Pact | null = null;
let readAt = 0;
let sample = false;
let mine: Row[] | null = null;
let popDay: { member: number; day: number } | null = null;

const meIndex = () => {
  if (!current) return -1;
  if (sample) return current.members.length - 1;
  if (!myH160) return -1;
  return current.members.findIndex((m) => m.address.toLowerCase() === myH160);
};
const chainNow = () => (current ? current.now + Math.floor((Date.now() - readAt) / 1000) : Math.floor(Date.now() / 1000));

// ── Start form ──
let days: number = LENGTHS[2].days;
let showErrors = false;

function renderLengths() {
  $("lengths").innerHTML = LENGTHS.map((l) =>
    `<label><input type="radio" name="len" value="${l.days}" ${l.days === days ? "checked" : ""}/><span><b>${l.label.split(" ")[0]}</b> <small>${l.label.split(" ")[1]}</small></span></label>`).join("");
}
const draft = (): Draft => ({ habit: $<HTMLInputElement>("habit").value, days, name: $<HTMLInputElement>("me-name").value });
const NOTES = { habit: "Small enough to do on a bad day.", name: "Friends see this next to your stitches." };

function renderStartState() {
  const check = checkDraft(draft());
  for (const k of ["habit", "name"] as const) {
    const input = $<HTMLInputElement>(k === "habit" ? "habit" : "me-name");
    const note = $(`${k}-note`);
    const err = (showErrors || (k === "habit" && input.value.length > 50)) ? check[k] : undefined;
    note.textContent = err ?? NOTES[k];
    note.classList.toggle("err", !!err);
    input.setAttribute("aria-invalid", err ? "true" : "false");
  }
  if (busy) return;
  const st = $("start-status");
  const btn = $<HTMLButtonElement>("start-btn");
  btn.disabled = !me || !chain;
  st.className = "note";
  if (hostState === "looking") st.textContent = "";
  else if (hostState === "browser") st.textContent = "Starting a pact needs the Polkadot app. Open this page there; you can try the sample here.";
  else if (hostState === "no-account") st.textContent = "Use Sign in with Polkadot in the Polkadot bar to start a pact.";
  else if (hostState === "error") st.textContent = "Couldn't reach Paseo right now. Try again in a moment.";
  else if (free === 0n) st.textContent = "Your account has no PAS for the network fee yet. Add some test PAS, then start.";
  else st.textContent = `Day one is today. Days turn at midnight your time (${offsetLabel(OFFSET)}).`;
}
$("habit").addEventListener("input", renderStartState);
$("me-name").addEventListener("input", renderStartState);
$("lengths").addEventListener("change", (e) => { days = Number((e.target as HTMLInputElement).value); });
$("start").addEventListener("submit", (e) => {
  e.preventDefault();
  showErrors = true;
  renderStartState();
  const check = checkDraft(draft());
  if (!check.ok) { $(check.habit ? "habit" : "me-name").focus(); return; }
  if (!me || !chain) return;
  void reviewCreate();
});

// ── Review sheet ──
type Pending =
  | { kind: "create"; args: ReturnType<typeof toArgs>; dry: DryRun }
  | { kind: "join"; pact: Pact; name: string; dry: DryRun }
  | { kind: "mark"; pact: Pact; dry: DryRun };
let pending: Pending | null = null;

const fmtPas = (v: bigint, digits = 4) => {
  const whole = v / PLANCK;
  const frac = (v % PLANCK).toString().padStart(10, "0").slice(0, digits).replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""} PAS`;
};
const row = (k: string, v: string, sub = "") => `<div><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ""}</dd></div>`;
const feeRow = (dry: DryRun) => row("Fees", "A small network fee in PAS, shown when you approve",
  dry.deposit > 0n ? `Plus a storage deposit of up to ${esc(fmtPas((dry.deposit * 13n) / 10n))} for keeping this on Paseo` : "");
const contractRow = () => row("Contract", `Habit Pact contract ${esc(shortAddr(CONTRACT))}`);
const fromRow = () => row("From", `Your account ${esc(shortAddr(me!.address, 6))}`, "product account");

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
function openReview(intent: string, title: string, rows: string, note: string, go: string, icon: string) {
  $("review-intent").textContent = intent;
  $("review-h").textContent = title;
  $("review-list").innerHTML = rows;
  $("review-note").textContent = note;
  $("review-go").innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg>${esc(go)}`;
  $<HTMLDialogElement>("review").showModal();
}

async function reviewCreate() {
  const args = toArgs(draft(), OFFSET);
  const st = $("start-status");
  st.className = "note"; st.textContent = "Checking the pact with Paseo…";
  try {
    const dry = await dryRun("createPact", [args.habit, args.days, args.offset, args.name]);
    pending = { kind: "create", args, dry };
    const label = LENGTHS.find((l) => l.days === args.days)?.label ?? `${args.days} days`;
    const end = new Date(Date.now() + (args.days - 1) * 86400_000);
    openReview("Review new pact · Paseo Asset Hub", args.habit,
      fromRow() + contractRow() +
      row("Does", `Starts a ${esc(label)} pact today and adds you as “${esc(args.name)}”`, `Runs to ${esc(end.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }))}, days turn at midnight ${esc(offsetLabel(args.offset))}`) +
      row("PAS sent", "None") + feeRow(dry),
      "Pacts are public on Paseo. The habit, length and names can't be changed once it starts.",
      "Start the pact", "needle");
    st.textContent = "";
  } catch (e) {
    st.className = "note err";
    st.textContent = `The pact can't start yet: ${(e as Error).message}`;
  }
}

async function reviewJoin(name: string) {
  const p = current;
  if (!p || !me || !chain) return;
  const st = $("today-status");
  st.className = "note"; st.textContent = "Checking with Paseo…";
  try {
    const dry = await dryRun("join", [BigInt(p.id), name]);
    pending = { kind: "join", pact: p, name, dry };
    openReview("Review joining · Paseo Asset Hub", `Join “${p.habit}”`,
      row("Pact", esc(p.habit), `Pact #${p.id}, day ${dayIndex(p) + 1} of ${p.length}`) + fromRow() + contractRow() +
      row("Does", `Adds you to the pact as “${esc(name)}”`, dayIndex(p) > 0 ? "Days before today stay empty" : "") +
      row("PAS sent", "None") + feeRow(dry),
      "Your name and marks are public on Paseo. You can't leave a pact or rename yourself later.",
      "Join the pact", "join");
    st.textContent = "";
  } catch (e) {
    st.className = "note err";
    st.textContent = `You can't join yet: ${(e as Error).message}`;
  }
}

async function reviewMark() {
  const p = current;
  if (!p || !me || !chain) return;
  const st = $("today-status");
  st.className = "note"; st.textContent = "Checking with Paseo…";
  try {
    const dry = await dryRun("markToday", [BigInt(p.id)]);
    pending = { kind: "mark", pact: p, dry };
    const t = dayIndex(p);
    openReview("Review today's mark · Paseo Asset Hub", `Mark day ${t + 1} kept`,
      row("Pact", esc(p.habit), `Pact #${p.id}`) + fromRow() + contractRow() +
      row("Does", `Marks ${esc(fmtDay(dayDate(p, t)))} as kept for ${esc(p.members[meIndex()]?.name ?? "you")}`) +
      row("PAS sent", "None") + feeRow(dry),
      "Marks are public and can't be taken back. You can mark only today, once.",
      "Stitch today's mark", "cross");
    st.textContent = "";
  } catch (e) {
    st.className = "note err";
    st.textContent = `Today can't be marked: ${(e as Error).message}`;
  }
}

$("review").addEventListener("close", () => {
  const d = $<HTMLDialogElement>("review");
  const go = d.returnValue === "go";
  d.returnValue = "";
  const p = pending;
  pending = null;
  if (go && p) void send(p);
  else $(p?.kind === "create" ? "start-btn" : p?.kind === "join" ? "join-btn" : "stitch").focus();
});

async function send(p: Pending) {
  if (!me || !chain || busy) return;
  const st = $(p.kind === "create" ? "start-status" : "today-status");
  busy = true; st.className = "note";
  renderBusy();
  try {
    if (!canSubmit) {
      st.textContent = "Allow Habit Pact to send transactions in the Polkadot app.";
      const perm = await requestPermission({ tag: "ChainSubmit", value: undefined });
      if (!perm.ok || !perm.value) throw Object.assign(new Error("sending wasn't allowed in the Polkadot app"), { nothingSent: true });
      canSubmit = true;
    }
    st.textContent = "Approve in the Polkadot app.";
    const tx = p.kind === "create"
      ? buildTx("createPact", [p.args.habit, p.args.days, p.args.offset, p.args.name], p.dry)
      : p.kind === "join"
        ? buildTx("join", [BigInt(p.pact.id), p.name], p.dry)
        : buildTx("markToday", [BigInt(p.pact.id)], p.dry);
    const res = await submitAndWatch(tx, me.getSigner(), {
      waitFor: "finalized",
      onStatus: (s) => {
        if (s === "broadcasting") st.textContent = "Sending to Paseo…";
        if (s === "in-block") st.textContent = "Included in a block. Waiting for it to be final…";
      },
    });
    if (!res.ok) throw Object.assign(new Error(res.error.message), { nothingSent: true });
    if (!res.value.ok) throw new Error("Paseo rejected it, so nothing changed");
    const block = res.value.block.number;
    busy = false;
    void refreshBalance();
    if (p.kind === "create") {
      saveName(p.args.name);
      let id: number | null = null;
      try { mine = await fetchMine(); id = mine.find((r) => r.habit === p.args.habit)?.id ?? null; } catch { /* below */ }
      resetStart();
      if (id) { toast(`Pact started in block #${block}. Share the link with friends.`); location.hash = `#p=${id}`; }
      else { st.className = "note ok"; st.textContent = `Pact started in block #${block}. It's under Your pacts.`; renderStartState(); void loadMine(); }
    } else if (p.kind === "join") {
      saveName(p.name);
      await reloadPact(p.pact.id);
      st.className = "note ok";
      st.textContent = `You're in, as ${p.name}. Now stitch today's mark.`;
      $("stitch").focus();
      void loadMine();
    } else {
      const day = dayIndex(p.pact);
      await reloadPact(p.pact.id);
      popDay = { member: meIndex(), day };
      renderPact();
      st.className = "note ok";
      st.textContent = `Day ${day + 1} stitched in block #${block}.`;
      void loadMine();
    }
  } catch (e) {
    busy = false;
    const err = e as Error & { nothingSent?: boolean };
    st.className = "note err";
    const what = p.kind === "create" ? "The pact didn't start" : p.kind === "join" ? "You weren't added" : "Today wasn't marked";
    st.textContent = `${what}: ${err.message}. ${err.nothingSent ? "Nothing was sent. " : ""}You can try again.`;
    if (p.kind === "create") renderStartState(); else renderPact();
  }
}
function renderBusy() {
  for (const id of ["start-btn", "join-btn", "stitch"]) $<HTMLButtonElement>(id).disabled = busy || $<HTMLButtonElement>(id).disabled;
}
function resetStart() {
  $<HTMLInputElement>("habit").value = "";
  showErrors = false;
  renderStartState();
}

async function reloadPact(id: number) {
  try { current = await fetchPact(id); readAt = Date.now(); }
  catch { /* keep the last copy */ }
  renderPact();
}

// ── Pact view ──
const initial = (name: string) => (Array.from(name.trim())[0] ?? "?").toLocaleUpperCase();
const weekday = (p: Pact, d: number) => fmtDay(dayDate(p, d), { weekday: "narrow" });

function renderCloth() {
  const p = current!;
  const t = dayIndex(p), over = isOver(p);
  const st = standings(p);
  $("cloth-grid").innerHTML = weeks(p.length).map((wk, wi) => {
    const from = fmtDay(dayDate(p, wk[0]), { day: "numeric", month: "short" });
    const to = fmtDay(dayDate(p, wk[wk.length - 1]), { day: "numeric", month: "short" });
    const head = `<span class="c-who"></span>` + wk.map((d) =>
      `<span class="c-day${d === t && !over ? " is-today" : ""}" title="${esc(fmtDay(dayDate(p, d)))}">${esc(weekday(p, d))}</span>`).join("");
    const rows = p.members.map((m, i) => {
      const thread = THREADS[i % THREADS.length];
      return `<span class="c-who t-${thread}" title="${esc(m.name)}">${esc(initial(m.name))}</span>` + wk.map((d) => {
        const done = isDone(m.marks, d);
        const cls = done ? `c done t-${thread}${popDay && popDay.member === i && popDay.day === d ? " pop" : ""}`
          : d === t && !over ? "c now" : d > t ? "c future" : "c open";
        return `<span class="${cls}"></span>`;
      }).join("");
    }).join("");
    const passed = wk.filter((d) => d <= Math.min(t, p.length - 1)).length;
    const summary = passed === 0 ? "These days are still to come." : p.members.map((m, i) => {
      const kept = wk.filter((d) => d <= Math.min(t, p.length - 1) && isDone(m.marks, d)).length;
      return `${st[i].name}: ${kept} of ${passed} days kept`;
    }).join("; ");
    return `<div class="week" role="group" aria-label="Week ${wi + 1}, ${esc(from)} to ${esc(to)}">
      <p class="week-h" aria-hidden="true"><span>Week ${wi + 1}</span><span>${esc(from)}${wk.length > 1 ? ` – ${esc(to)}` : ""}</span></p>
      <div class="week-grid" style="--n:${wk.length}" aria-hidden="true">${head}${rows}</div>
      <p class="sr">${esc(summary)}</p>
    </div>`;
  }).join("");
  popDay = null;
}

function renderToday() {
  const p = current!;
  const t = dayIndex(p), over = isOver(p), idx = meIndex();
  const body = $("today-body"), join = $("join"), stitch = $<HTMLButtonElement>("stitch"), st = $("today-status");
  $("today-date").textContent = over ? `Ended ${fmtDay(dayDate(p, p.length - 1))}` : `Day ${t + 1} of ${p.length} · ${fmtDay(dayDate(p, t))}`;
  $("today-h").textContent = over ? "The pact is over" : "Today";
  join.hidden = true; stitch.hidden = true;
  const keepStatus = st.classList.contains("ok") || st.classList.contains("err");
  const say = (s: string) => { if (!keepStatus && !busy) { st.className = "note"; st.textContent = s; } };

  if (idx >= 0) {
    const m = p.members[idx];
    const last = lastOpenDay(p);
    const kept = doneCount(m.marks, last);
    const streak = currentStreak(m.marks, last, over);
    const tally = `<div class="tally">
      <div><b>${streak}</b><span>${streak === 1 ? "day in a row" : "days in a row"}</span></div>
      <div><b>${kept}<i>/${last + 1}</i></b><span>days kept so far</span></div></div>`;
    if (over) {
      body.innerHTML = tally + `<p class="today-line">You kept ${kept} of ${p.length} days. <a href="#">Start another pact</a></p>`;
      say("");
    } else if (isDone(m.marks, t)) {
      const wait = fmtWait(secondsToNextDay(chainNow(), p.offsetMinutes));
      body.innerHTML = `<div class="done-today"><span class="big-stitch t-${THREADS[idx % THREADS.length]}" aria-hidden="true"></span><p><strong>Done for today.</strong> Day ${t + 2} opens in <span class="nowrap">${esc(wait)}</span>.</p></div>` + tally;
      if (t + 1 >= p.length) body.querySelector("p")!.innerHTML = "<strong>Done for today.</strong> That was the last day.";
      say("");
    } else {
      body.innerHTML = tally;
      stitch.hidden = false;
      stitch.disabled = busy || (!sample && (!me || !chain));
      $("stitch-text").textContent = "Stitch today's mark";
      if (sample) say("");
      else if (hostState === "no-account") say("Use Sign in with Polkadot in the Polkadot bar to mark today.");
      else if (free === 0n) say("Your account has no PAS for the network fee yet. Add some test PAS first.");
      else say(`Today closes at midnight ${offsetLabel(p.offsetMinutes)}, in ${fmtWait(secondsToNextDay(chainNow(), p.offsetMinutes))}.`);
    }
    return;
  }
  if (over) { body.innerHTML = `<p class="today-line">This pact has ended. <a href="#">Start a new one</a> and share it with the same friends.</p>`; say(""); return; }
  if (p.members.length >= 8) { body.innerHTML = `<p class="today-line">This pact is full: eight people is the most it holds. <a href="#">Start your own</a>.</p>`; say(""); return; }
  const invite = `<p class="today-line">${p.members.length === 1 ? `${esc(p.members[0].name)} started this pact` : `${p.members.length} people are in`} and you're invited. Join to stitch your days next to theirs.</p>`;
  if (hostState === "browser") { body.innerHTML = invite; say("Joining needs the Polkadot app. Open this link there."); return; }
  if (hostState === "no-account") { body.innerHTML = invite; say("Use Sign in with Polkadot in the Polkadot bar to join."); return; }
  body.innerHTML = invite;
  join.hidden = false;
  const input = $<HTMLInputElement>("join-name");
  if (!input.value) input.value = savedName();
  $<HTMLButtonElement>("join-btn").disabled = busy || !me || !chain;
  say("");
}

function renderPeople() {
  const p = current!;
  const idx = meIndex(), over = isOver(p);
  $("people-list").innerHTML = standings(p).map((s, i) => `<li>
      <span class="swatch t-${s.thread}" aria-hidden="true"></span>
      <span class="who"><span class="who-name">${esc(s.name)}${i === idx ? ` <em>you</em>` : ""}</span>
      <span class="who-meta">${s.done}/${lastOpenDay(p) + 1} days kept${s.streak > 1 ? ` · ${s.streak} in a row` : ""}</span></span>
      ${over ? "" : s.today ? `<span class="tag ok"><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Done today</span>` : `<span class="tag">Not yet</span>`}
    </li>`).join("");
  $("share").hidden = over;
}

function renderFacts() {
  const p = current!;
  $("f-runs").textContent = `${fmtDay(dayDate(p, 0))} to ${fmtDay(dayDate(p, p.length - 1))} · ${p.length} days`;
  $("f-turn").textContent = `At midnight ${offsetLabel(p.offsetMinutes)}${p.offsetMinutes !== OFFSET ? ", the starter's time" : ""}`;
  $("f-contract").textContent = sample ? "Nothing, it's a sample" : `Habit Pact contract ${shortAddr(CONTRACT)}`;
}

function renderPact() {
  if (!current) return;
  const p = current;
  $("pact-kicker").textContent = `${sample ? "Sample" : `Pact #${p.id}`} · ${isOver(p) ? "Ended" : `Day ${dayIndex(p) + 1} of ${p.length}`}`;
  $("pact-habit").textContent = p.habit;
  $("verdict").textContent = verdict(p);
  $("sample-band").hidden = !sample;
  renderCloth();
  renderToday();
  renderPeople();
  renderFacts();
}

$("stitch").addEventListener("click", () => {
  if (!current || busy) return;
  if (sample) {
    const i = meIndex();
    const day = dayIndex(current);
    current = applyMark(current, i);
    popDay = { member: i, day };
    renderPact();
    const st = $("today-status");
    st.className = "note ok";
    st.textContent = "Stitched. In a real pact this mark is kept on Paseo.";
    return;
  }
  void reviewMark();
});
$("join").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $<HTMLInputElement>("join-name");
  const err = checkName(input.value);
  const box = $("join-err");
  box.hidden = !err; box.textContent = err ?? "";
  input.setAttribute("aria-invalid", err ? "true" : "false");
  if (err) { input.focus(); return; }
  void reviewJoin(input.value.replace(/\s+/g, " ").trim());
});
$("share").addEventListener("click", async () => {
  if (!current) return;
  const link = `${SITE_URL}#p=${current.id}`;
  try { await navigator.clipboard.writeText(link); toast("Invite link copied. Send it to your friends."); }
  catch { toast(`Copy this link: ${link}`, 8000); }
});

// ── Home lists ──
function renderMine() {
  const box = $("mine");
  if (!mine || !mine.length) { box.hidden = true; return; }
  box.hidden = false;
  $("mine-list").innerHTML = mine.map((r) => {
    const over = r.dayIndex >= r.length;
    const today = !over && isDone(r.marks, r.dayIndex);
    const tag = over ? `<span class="tag">Ended</span>` : today ? `<span class="tag ok"><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Done today</span>` : `<span class="tag due">Not yet today</span>`;
    return `<li><a href="#p=${r.id}"><span class="mine-habit">${esc(r.habit)}</span>
      <span class="mine-meta">${over ? `${r.length} days` : `Day ${r.dayIndex + 1} of ${r.length}`} · ${r.members} ${r.members === 1 ? "person" : "people"}</span>${tag}</a></li>`;
  }).join("");
}
async function loadMine() {
  if (!chain || !myH160) { renderMine(); return; }
  try { mine = await fetchMine(); } catch { mine = mine ?? []; }
  renderMine();
}
function renderMini() {
  const rows = [bits("1111011"), bits("1101111"), bits("0111110")];
  const threads = ["madder", "indigo", "moss"];
  $("mini-cloth").innerHTML = rows.map((m, i) =>
    Array.from({ length: 7 }, (_, d) => `<span class="${isDone(m, d) ? `c done t-${threads[i]}` : d === 6 ? "c now" : "c open"}"></span>`).join("")).join("");
}

// ── Routing ──
function show(v: View) {
  view = v;
  $("home").hidden = v !== "home";
  $("pact").hidden = v !== "pact";
  $("state").hidden = v !== "loading" && v !== "missing";
  $("skeleton").hidden = v !== "loading";
  $("state-body").hidden = v !== "missing";
}
function missing(h: string, p: string) {
  $("state-h").textContent = h;
  $("state-p").textContent = p;
  show("missing");
}
let loadJob = 0;
async function loadPact(id: number, quiet = false) {
  const job = ++loadJob;
  if (!chain) {
    if (hostState === "looking") { show("loading"); return; }
    missing(`Pact #${id}`, hostState === "error" ? "Couldn't reach Paseo right now. Try again in a moment." : "This pact lives on Paseo. Open this link in the Polkadot app to see everyone's days and stitch yours.");
    return;
  }
  if (!quiet) show("loading");
  try {
    const p = await fetchPact(id);
    if (job !== loadJob) return;
    const first = !current || current.id !== p.id || sample;
    current = p; readAt = Date.now(); sample = false;
    show("pact");
    renderPact();
    if (first && !quiet) $("pact").classList.add("arrive");
  } catch (e) {
    if (job !== loadJob) return;
    if (quiet && view === "pact") return;
    missing(`Pact #${id}`, (e as Error).message);
  }
}
function route() {
  const hash = location.hash;
  $("pact").classList.remove("arrive");
  const st = $("today-status"); st.className = "note"; st.textContent = "";
  if (hash === "#sample") {
    sample = true;
    current = samplePact(Math.floor(Date.now() / 1000), OFFSET); readAt = Date.now();
    show("pact");
    renderPact();
    $("pact").classList.add("arrive");
    return;
  }
  sample = false;
  const id = pactIdFromHash(hash);
  if (id !== null) { void loadPact(id); return; }
  if (hash && hash !== "#") { missing("No pact here", "This link doesn't point to a pact. Check that the whole link was copied."); return; }
  current = null;
  show("home");
  renderStartState();
  renderMine();
}
window.addEventListener("hashchange", () => { route(); $("stage").focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "smooth" }); });

// Keep the countdown and the marks fresh.
setInterval(() => {
  if (document.hidden || busy) return;
  if (view === "pact" && current && !sample) {
    if (localDayChanged()) void loadPact(current.id, true); else renderToday();
  }
}, 30_000);
setInterval(() => {
  if (document.hidden || !chain || busy || $<HTMLDialogElement>("review").open) return;
  if (view === "pact" && current && !sample) void loadPact(current.id, true);
  if (view === "home") void loadMine();
}, 60_000);
function localDayChanged() {
  if (!current) return false;
  return Math.floor((chainNow() + current.offsetMinutes * 60) / 86400) !== current.today;
}

// ── Toast ──
let toastTimer = 0;
function toast(msg: string, ms = 2800) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el.classList.remove("show"), ms);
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
  rerender();
}
function rerender() {
  if (view === "home") { renderStartState(); renderMine(); }
  if (view === "pact") renderPact();
}
async function connectHost() {
  // Ask for the transaction permission only when someone starts, joins or marks, not on load.
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: "habit-pact", hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: "habit-pact", requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 }),
  });
  const res = await manager.connect();
  if (!res.ok) {
    hostState = "browser";
    setChip("off", "In a browser · open in the Polkadot app to join");
    route(); return;
  }
  hostState = "no-account";
  setChip("off", "Polkadot app · sign in to stitch");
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
  void loadMine();
  void refreshBalance();
}

// ── Start ──
renderLengths();
renderMini();
$<HTMLInputElement>("me-name").value = savedName();
route();
connectHost().catch((e) => {
  hostState = "error";
  setChip("err", `Polkadot app connection failed: ${(e as Error).message}`);
  route();
});

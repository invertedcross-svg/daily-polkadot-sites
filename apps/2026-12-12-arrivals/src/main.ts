import "@fontsource/b612/latin-400.css";
import "@fontsource/b612/latin-700.css";
import "@fontsource/b612-mono/latin-400.css";
import "@fontsource/b612-mono/latin-700.css";
import "./style.css";
import { SignerManager, HostProvider, DevProvider, type SignerAccount } from "@parity/product-sdk-signer";
import { requestPermission } from "@parity/product-sdk-host";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { submitAndWatch } from "@parity/product-sdk-tx";
import { ss58ToH160 } from "@parity/product-sdk-address";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi, type Hex } from "viem";
import site from "../site.json";
import artifact from "../contracts/build/Arrivals.json";
import book from "../contracts/deployments.json";
import {
  type Board, type Person, type Leg, type Kind, ZERO, SAMPLE_ME, MODES, ERROR_WORDS, LIFT, CAR, STATUS_WORDS,
  clean, checkTitle, checkName, checkPlace, checkDetail, shortAddr, boardIdFromHash, listWords, validZone,
  zonedToUnix, dateInput, timeInput, fmtTime, fmtDay, zoneAbbr, zoneCity, dayWords, relWords, legOf, statusOf,
  rows, missingTimes, byDay, rides, counts, summary, knownPoints, sampleBoard, modeOf, byteLength, MAX_TITLE, MAX_PERSON,
} from "./board";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ABI = artifact.abi as Abi;
const CONTRACT = ((book.contracts as Record<string, { address: string }>).Arrivals?.address ?? ZERO) as Hex;
/** Who reads when nobody is signed in: the public dev account, for dry runs only. */
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const PLANCK = 10n ** 10n;
const SITE_URL = `https://${site.name.replace(/\.paseo$/, "")}.paseo.li/`;
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const nowSec = () => Math.floor(Date.now() / 1000);

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;
let chain: Chain | null = null;
let me: SignerAccount | null = null;
let myH160: string | null = null;
let free: bigint | null = null;
let canSubmit = false;
let busy = false;
let hostState: "looking" | "browser" | "no-account" | "ready" | "error" = "looking";

// ── This device ──
const KEY = "arrivals:";
const load = (k: string) => { try { return localStorage.getItem(KEY + k) ?? ""; } catch { return ""; } };
const store = (k: string, v: string) => { try { localStorage.setItem(KEY + k, v); } catch { /* storage off */ } };
type Seen = { id: number; title: string };
const seenList = (): Seen[] => { try { const v = JSON.parse(load("seen") || "[]") as Seen[]; return Array.isArray(v) ? v.slice(0, 12) : []; } catch { return []; } };
const remember = (id: number, title: string) => store("seen", JSON.stringify([{ id, title }, ...seenList().filter((s) => s.id !== id)].slice(0, 12)));

// ── Contract calls ──
class ContractError extends Error { constructor(m: string, public code?: string) { super(m); } }
function plainRevert(data: Hex): ContractError {
  try {
    const e = decodeErrorResult({ abi: ABI, data });
    return new ContractError(ERROR_WORDS[e.errorName] ?? "Paseo turned the request down.", e.errorName);
  } catch { return new ContractError("Paseo turned the request down."); }
}
interface DryRun { data: Hex; weight: { ref_time: bigint; proof_size: bigint }; deposit: bigint }
async function dryRun(fn: string, args: unknown[], origin = me?.address ?? READER): Promise<DryRun> {
  if (!chain) throw new ContractError("Not connected to Paseo yet.");
  const input = encodeFunctionData({ abi: ABI, functionName: fn, args });
  const r = await chain.assetHub.apis.ReviveApi.call(origin, CONTRACT, 0n, undefined, undefined, hexToBytes(input) as never, { at: "best" });
  if (!r.result.success) throw new ContractError("Paseo couldn't run the request. Try again in a moment.");
  const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
  const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
  if (out.flags & 1) throw plainRevert(data);
  const dep = r.max_storage_deposit as { type: string; value: bigint };
  return { data, weight: r.weight_required, deposit: dep.type === "Charge" ? dep.value : 0n };
}
async function read<T>(fn: string, args: unknown[]): Promise<T> {
  const { data } = await dryRun(fn, args);
  return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
}
type RawLeg = { at: bigint; mode: number; by: string; point: string };
type RawEntry = { who: string; name: string; arrive: RawLeg; leave: RawLeg; flags: number; postedAt: bigint; updatedAt: bigint; here: boolean };
type RawBoard = { title: string; place: string; tz: string; starter: string; startedAt: bigint; listed: number; here: number; nowTs: bigint; yourName: string };
const leg = (l: RawLeg): Leg => ({ at: Number(l.at), mode: l.mode, by: l.by, point: l.point });
async function fetchBoard(id: number): Promise<Board> {
  const b = await read<RawBoard>("getBoard", [BigInt(id), myH160 ?? ZERO]);
  const people: Person[] = [];
  for (let from = 1; from <= b.listed; from += 40) {
    const page = await read<readonly RawEntry[]>("getEntries", [BigInt(id), from, 40]);
    for (const e of page) {
      people.push({
        who: e.who.toLowerCase(), name: e.name, arrive: leg(e.arrive), leave: leg(e.leave), flags: e.flags,
        postedAt: Number(e.postedAt), updatedAt: Number(e.updatedAt), here: e.here,
      });
    }
    if (!page.length) break;
  }
  return {
    id, title: b.title, place: b.place, tz: validZone(b.tz) ? b.tz : "UTC", starter: b.starter.toLowerCase(), startedAt: Number(b.startedAt),
    listed: b.listed, here: b.here, now: Number(b.nowTs), yourName: b.yourName, people,
  };
}
type RawRow = { id: bigint; title: string; place: string; tz: string; people: number; mine: boolean; myArrive: bigint };
interface Row { id: number; title: string; place: string; tz: string; people: number; mine: boolean; myArrive: number }
async function fetchMine(): Promise<Row[]> {
  if (!myH160) return [];
  const [list] = await read<[readonly RawRow[], bigint]>("boardsOf", [myH160]);
  return list.map((r) => ({ ...r, id: Number(r.id), myArrive: Number(r.myArrive) }));
}

// ── State ──
type View = "home" | "trip" | "loading" | "missing";
let view: View = "home";
let current: Board | null = null;
let sample = false;
let readAt = 0;
let kind: Kind = load("kind") === "leave" ? "leave" : "arrive";
let mine: Row[] | null = null;
let mineError = false;
let lastSig = new Map<string, string>(); // row signatures, to flip only what changed
let formFor: string | null = null; // which board+person the form was filled for
const modes: Record<Kind, number> = { arrive: 0, leave: 0 };

const meAddr = () => (sample ? SAMPLE_ME : myH160);
const tripNow = () => (current && !sample ? current.now + Math.floor((Date.now() - readAt) / 1000) : nowSec());
const canWrite = () => sample || (hostState === "ready" && !!chain && !!me);
const myEntry = () => current?.people.find((p) => p.who === meAddr() && p.here) ?? null;

// ── Review sheet ──
interface TimesDraft { name: string; arrive: Leg; leave: Leg; flags: number }
type Pending =
  | { kind: "start"; title: string; place: string; tz: string; dry: DryRun }
  | { kind: "times"; board: Board; t: TimesDraft; update: boolean; dry: DryRun }
  | { kind: "clear"; board: Board; dry: DryRun };
type Draft = Pending extends infer P ? (P extends Pending ? Omit<P, "dry"> : never) : never;
let pendingTx: Pending | null = null;

const fmtPas = (v: bigint, digits = 4) => {
  const whole = v / PLANCK;
  const frac = (v % PLANCK).toString().padStart(10, "0").slice(0, digits).replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""} PAS`;
};
const row = (k: string, v: string, sub = "") => `<div><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ""}</dd></div>`;
const feeRow = (dry: DryRun) => row("Fees", "A small network fee in PAS, shown when you approve",
  dry.deposit > 0n ? `Plus a storage deposit of up to ${esc(fmtPas((dry.deposit * 13n) / 10n))} for keeping this on Paseo` : "");
const contractRow = () => row("Contract", `Arrivals board contract ${esc(shortAddr(CONTRACT))}`);
const fromRow = () => row("From", `Your account ${esc(shortAddr(me!.address, 6))}`, "product account");
const boardRow = (b: Board) => row("Board", esc(b.title), `#${b.id}${b.place ? ", " + esc(b.place) : ""}`);
const none = () => row("PAS sent", "None");
const legWords = (l: Leg, tz: string) => l.at
  ? `${esc(fmtDay(l.at, tz))}, ${esc(fmtTime(l.at, tz))} ${esc(zoneAbbr(l.at, tz))}`
  : "Not known yet";
const legSub = (l: Leg) => l.at ? [modeOf(l.mode).label, l.by, l.point ? `at ${l.point}` : ""].filter(Boolean).map(esc).join(" · ") : "";
const flagWords = (f: number) => [f & LIFT ? "Would like a lift" : "", f & CAR ? "Has a car to share" : ""].filter(Boolean).join(" · ") || "Neither";

function openReview(intent: string, title: string, rowsHtml: string, note: string, go: string, icon: string) {
  $("review-intent").textContent = intent;
  $("review-h").textContent = title;
  $("review-list").innerHTML = rowsHtml;
  $("review-note").textContent = note;
  $("review-go").innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg>${esc(go)}`;
  $<HTMLDialogElement>("review").showModal();
}
const legArg = (l: Leg) => ({ at: BigInt(l.at), mode: l.mode, by: l.by, point: l.point });
const argsOf = (p: Draft): [string, unknown[]] =>
  p.kind === "start" ? ["startBoard", [p.title, p.place, p.tz]]
    : p.kind === "times" ? ["setTimes", [BigInt(p.board.id), p.t.name, legArg(p.t.arrive), legArg(p.t.leave), p.t.flags]]
      : ["clearTimes", [BigInt(p.board.id)]];

/** Dry-runs a write and opens its review sheet, or shows the plain reason it would fail. */
async function review(p: Draft, status: HTMLElement) {
  status.className = "note"; status.textContent = "Checking with Paseo…";
  try {
    const [fn, args] = argsOf(p);
    const dry = await dryRun(fn, args);
    const full = { ...p, dry } as Pending;
    pendingTx = full;
    status.textContent = "";
    const intro = (what: string) => `Review ${what} · Paseo Asset Hub`;
    if (full.kind === "start") {
      openReview(intro("new board"), `Start “${full.title}”`,
        fromRow() + contractRow() +
        row("Does", `Starts a trip board named “${esc(full.title)}”`, `${full.place ? esc(full.place) + ", t" : "T"}imes shown in ${esc(zoneCity(full.tz))} time (${esc(full.tz)})`) + none() + feeRow(dry),
        "Boards are public on Paseo: anyone with the link can see them. The name and time zone can't be changed later.", "Start the board", "plus");
    } else if (full.kind === "times") {
      const tz = full.board.tz;
      openReview(intro(full.update ? "change" : "your times"), full.update ? "Change your times" : "Post your times",
        boardRow(full.board) + fromRow() + contractRow() +
        row("Name", esc(full.t.name)) +
        row("Arriving", legWords(full.t.arrive, tz), legSub(full.t.arrive)) +
        row("Leaving", legWords(full.t.leave, tz), legSub(full.t.leave)) +
        row("Rides", esc(flagWords(full.t.flags))) + none() + feeRow(dry),
        "Your times are public on Paseo to anyone with the link. You can change them or take yourself off whenever you like.",
        full.update ? "Post the change" : "Post to the board", "check");
    } else {
      openReview(intro("removal"), "Take yourself off the board", boardRow(full.board) + fromRow() + contractRow() +
        row("Does", "Removes your times from the board", "The group stops seeing when you arrive and leave") + none() + feeRow(dry),
        "You can post again later. Earlier versions stay in Paseo's history.", "Take me off", "leave");
    }
  } catch (e) {
    const err = e as ContractError;
    status.className = "note err";
    status.textContent = err.message;
  }
}

$("review").addEventListener("close", () => {
  const d = $<HTMLDialogElement>("review");
  const go = d.returnValue === "go";
  d.returnValue = "";
  const p = pendingTx;
  pendingTx = null;
  if (go && p) void send(p);
  else if (p) $(p.kind === "start" ? "start-btn" : p.kind === "times" ? "times-btn" : "clear-btn").focus();
});
const statusFor = (p: Pending) => $(p.kind === "start" ? "start-status" : "times-status");

async function send(p: Pending) {
  if (!me || !chain || busy) return;
  const st = statusFor(p);
  busy = true; st.className = "note";
  renderBusy();
  try {
    if (!canSubmit) {
      st.textContent = "Allow Arrivals to send transactions in the Polkadot app.";
      const perm = await requestPermission({ tag: "ChainSubmit", value: undefined });
      if (!perm.ok || !perm.value) throw Object.assign(new Error("sending wasn't allowed in the Polkadot app"), { nothingSent: true });
      canSubmit = true;
    }
    st.textContent = "Approve in the Polkadot app.";
    const [fn, args] = argsOf(p);
    const pad = (n: bigint) => (n * 13n) / 10n + 1n;
    const tx = chain.assetHub.tx.Revive.call({
      dest: CONTRACT as never,
      value: 0n,
      data: hexToBytes(encodeFunctionData({ abi: ABI, functionName: fn, args })) as never,
      weight_limit: { ref_time: pad(p.dry.weight.ref_time), proof_size: pad(p.dry.weight.proof_size) },
      storage_deposit_limit: pad(p.dry.deposit),
    });
    const res = await submitAndWatch(tx, me.getSigner(), {
      waitFor: "best-block",
      onStatus: (s) => {
        if (s === "broadcasting") st.textContent = "Sending to Paseo…";
        if (s === "in-block") st.textContent = "Included in a block…";
      },
    });
    if (!res.ok) throw Object.assign(new Error(res.error.message), { nothingSent: true });
    if (!res.value.ok) throw new Error("Paseo rejected it, so nothing changed");
    const block = res.value.block.number;
    busy = false;
    void refreshBalance();
    if (p.kind === "start") {
      const id = await findNewBoard(p.title);
      $<HTMLInputElement>("trip-name").value = ""; $<HTMLInputElement>("trip-place").value = "";
      if (id) { remember(id, p.title); toast(`Board started in block #${block}. Post your times, then copy the invite link.`, 4600); location.hash = `#b=${id}`; }
      else { st.className = "note ok"; st.textContent = `Board started in block #${block}. Post your times on it to keep it under Your boards.`; renderStart(); }
      return;
    }
    store("me", p.kind === "times" ? p.t.name : load("me"));
    formFor = null;
    await reloadBoard(p.board.id);
    const done = $("times-status");
    done.className = "note ok";
    done.textContent = p.kind === "times" ? `Posted in block #${block}. The group sees it now.` : `You're off the board (block #${block}).`;
    toast(p.kind === "times" ? (p.update ? "Your times are changed" : "You're on the board") : "You're off the board");
    void loadMine();
  } catch (e) {
    busy = false;
    const err = e as Error & { nothingSent?: boolean };
    const what = p.kind === "start" ? "The board wasn't started" : p.kind === "times" ? "Your times weren't posted" : "You weren't taken off";
    if (p.kind === "start") renderStart(); else renderTrip();
    const s2 = statusFor(p);
    s2.className = "note err";
    s2.textContent = `${what}: ${err.message}. ${err.nothingSent ? "Nothing was sent. " : ""}You can try again.`;
  }
}
/** The newest board this account started with this title (the chain gives no return value to a transaction). */
async function findNewBoard(title: string): Promise<number | null> {
  try {
    const n = Number(await read<bigint>("boardCount", []));
    for (let id = n; id > 0 && id > n - 8; id--) {
      const b = await read<RawBoard>("getBoard", [BigInt(id), ZERO]);
      if (b.title === title && b.starter.toLowerCase() === myH160) return id;
    }
  } catch { /* fall through */ }
  return null;
}
function renderBusy() {
  document.querySelectorAll<HTMLButtonElement>("#start-btn, #times-btn, #clear-btn").forEach((b) => { b.disabled = true; });
}

// ── Fields ──
function fieldState(input: HTMLElement, noteId: string, err: string | undefined, normal: string) {
  const note = $(noteId);
  note.textContent = err ?? normal;
  note.classList.toggle("err", !!err);
  input.setAttribute("aria-invalid", err ? "true" : "false");
}

// ── Start form ──
let startErrors = false;
function fillZones() {
  const sel = $<HTMLSelectElement>("trip-tz");
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  let zones: string[] = [];
  try { zones = (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone"); } catch { /* older browsers */ }
  if (!zones.length) zones = ["UTC", "Europe/London", "Europe/Malta", "Europe/Paris", "America/New_York", "Asia/Tokyo"];
  if (!zones.includes(here)) zones.unshift(here);
  const now = nowSec();
  const label = (z: string) => z.includes("/") ? `${zoneCity(z)} · ${z.split("/")[0].replace(/_/g, " ")} · ${zoneAbbr(now, z)}` : z === "UTC" ? "UTC (no daylight saving)" : z;
  const opts = zones.map((z) => ({ z, l: label(z) })).sort((a, b) => a.l.localeCompare(b.l));
  sel.innerHTML = opts.map((o) => `<option value="${esc(o.z)}"${o.z === here ? " selected" : ""}>${esc(o.l)}</option>`).join("");
}
function renderStart() {
  const tn = $<HTMLInputElement>("trip-name"), pl = $<HTMLInputElement>("trip-place");
  const over = byteLength(clean(tn.value)) > MAX_TITLE;
  fieldState(tn, "trip-name-note", startErrors || over ? checkTitle(tn.value) : undefined, "Everyone with the link sees this.");
  fieldState(pl, "trip-place-note", checkPlace(pl.value), "A town or venue.");
  if (busy) return;
  const st = $("start-status");
  $<HTMLButtonElement>("start-btn").disabled = !canWrite() || sample;
  st.className = "note";
  if (hostState === "looking") st.textContent = "";
  else if (hostState === "browser") st.textContent = "Starting a board needs the Polkadot app. Open this page there, or try the sample board.";
  else if (hostState === "no-account") st.textContent = "Use Sign in with Polkadot at the top right of the page to start a board.";
  else if (hostState === "error") st.textContent = "Couldn't reach Paseo right now. Try again in a moment.";
  else if (free === 0n) st.textContent = "Your account has no PAS for the network fee yet. Add some test PAS, then start.";
  else st.textContent = "You'll get a link to send to everyone going.";
}
$("start").addEventListener("input", renderStart);
$("start").addEventListener("submit", (e) => {
  e.preventDefault();
  startErrors = true;
  renderStart();
  const tn = $<HTMLInputElement>("trip-name"), pl = $<HTMLInputElement>("trip-place"), tz = $<HTMLSelectElement>("trip-tz");
  if (checkTitle(tn.value)) { tn.focus(); return; }
  if (checkPlace(pl.value)) { pl.focus(); return; }
  if (!validZone(tz.value)) { tz.focus(); return; }
  if (!canWrite() || busy) return;
  void review({ kind: "start", title: clean(tn.value), place: clean(pl.value), tz: tz.value }, $("start-status"));
});

// ── Your boards ──
function renderMine() {
  const box = $("mine-list");
  const seen = seenList().filter((s) => !mine?.some((m) => m.id === s.id));
  const items = (mine ?? []).map((r) => {
    const sub = [r.place || zoneCity(r.tz), `${r.people} ${r.people === 1 ? "person" : "people"}`];
    if (r.mine && r.myArrive) sub.push(`you arrive ${fmtDay(r.myArrive, validZone(r.tz) ? r.tz : "UTC", false)}`);
    else if (!r.mine) sub.push("you're off it");
    return `<li><a class="mine-row" href="#b=${r.id}"><span class="mr-title">${esc(r.title)}</span><span class="mr-sub">${esc(sub.join(" · "))}</span></a></li>`;
  }).concat(seen.map((s) => `<li><a class="mine-row" href="#b=${s.id}"><span class="mr-title">${esc(s.title)}</span><span class="mr-sub">Opened on this device</span></a></li>`));
  if (items.length) { box.innerHTML = `<ul class="mine-list">${items.join("")}</ul>`; return; }
  const msg = hostState === "looking" ? "Looking for your boards…"
    : hostState === "browser" ? "Your boards show here when you open this page in the Polkadot app."
      : hostState === "no-account" ? "Sign in with Polkadot to see the boards you're on."
        : mineError ? "Couldn't load your boards just now."
          : mine === null ? "Looking for your boards…"
            : "None yet. Start one, or open a link someone sent you.";
  box.innerHTML = `<p class="muted small">${esc(msg)}</p>`;
}
async function loadMine() {
  if (!myH160 || !chain) { renderMine(); return; }
  try { mine = await fetchMine(); mineError = false; } catch { mineError = true; }
  if (view === "home") renderMine();
}

// ── The board ──
const flaps = (s: string, flip: boolean, delay = 0) =>
  `<span class="flaps${flip ? " flip" : ""}" aria-hidden="true">${[...s].map((c, i) => `<span class="flap${c === ":" ? " colon" : ""}" style="--d:${delay + i * 45}ms">${esc(c)}</span>`).join("")}</span>`;
const modeIcon = (m: number) => `<svg class="ic mode" aria-hidden="true"><use href="#m-${m}"/></svg>`;
const sig = (p: Person, k: Kind) => { const l = legOf(p, k); return `${l.at}|${l.mode}|${l.by}|${l.point}|${p.flags}|${p.name}`; };

function statusCell(p: Person, k: Kind, now: number): string {
  const at = legOf(p, k).at, s = statusOf(at, now);
  const changed = p.updatedAt - p.postedAt > 120 && now - p.updatedAt < 2 * 86400;
  const word = STATUS_WORDS[k][s];
  const rel = s === "done" ? (now - at < 6 * 3600 ? relWords(at, now) : "") : relWords(at, now);
  return `<span class="st st-${s}"><span class="st-dot" aria-hidden="true"></span>${esc(word)}</span>${rel ? `<span class="st-rel">${esc(rel)}</span>` : ""}${changed ? `<span class="tag changed">Changed ${esc(relWords(p.updatedAt, now))}</span>` : ""}`;
}
function tagsFor(p: Person): string {
  const t: string[] = [];
  if (p.flags & LIFT) t.push(`<span class="tag lift"><svg class="ic" aria-hidden="true"><use href="#i-lift"/></svg>Wants a lift</span>`);
  if (p.flags & CAR) t.push(`<span class="tag car"><svg class="ic" aria-hidden="true"><use href="#i-car"/></svg>Has a car</span>`);
  return t.join("");
}
function renderBoard() {
  const b = current!;
  const now = tripNow();
  const list = rows(b.people, kind);
  const next = new Map<string, string>();
  let html = "";
  let n = 0;
  for (const day of byDay(list, kind, b.tz)) {
    const dw = dayWords(day.at, now, b.tz), dd = fmtDay(day.at, b.tz);
    html += `<tr class="day" role="row"><th colspan="5" scope="colgroup" role="columnheader">${esc(dw)}${dw === dd ? "" : `<span>${esc(dd)}</span>`}</th></tr>`;
    for (const p of day.people) {
      const l = legOf(p, kind);
      const key = `${p.who}`;
      const s = sig(p, kind);
      next.set(key, s);
      const flip = !reduceMotion() && lastSig.size > 0 && lastSig.get(key) !== s;
      const mineRow = p.who === meAddr();
      html += `<tr class="r st-row-${statusOf(l.at, now)}${mineRow ? " me" : ""}" role="row">
        <td class="c-time" role="cell"><span class="sr-only">${esc(fmtTime(l.at, b.tz))}</span>${flaps(fmtTime(l.at, b.tz), flip, n * 60)}</td>
        <td class="c-name" role="cell"><span class="nm">${esc(p.name)}</span>${mineRow ? `<span class="you">You</span>` : ""}</td>
        <td class="c-via" role="cell"><span class="code">${modeIcon(l.mode)}<span class="sr-only">${esc(modeOf(l.mode).label)}</span><span aria-hidden="true">${esc(modeOf(l.mode).code)}</span></span><span class="via">${esc(l.by || modeOf(l.mode).label)}</span></td>
        <td class="c-at" role="cell">${l.point ? `<svg class="ic" aria-hidden="true"><use href="#i-pin"/></svg>${esc(l.point)}` : `<span class="dim">Not given</span>`}${p.flags ? `<span class="mtags" aria-hidden="true">${tagsFor(p)}</span>` : ""}</td>
        <td class="c-st" role="cell">${statusCell(p, kind, now)}${tagsFor(p)}</td>
      </tr>`;
      if (flip) n++;
    }
  }
  lastSig = next;
  $("board-rows").innerHTML = html;
  $<HTMLTableElement>("flapboard").hidden = !list.length;
  const empty = $("board-empty");
  const anyone = b.people.some((p) => p.here);
  empty.hidden = list.length > 0;
  if (!list.length) {
    empty.innerHTML = !anyone
      ? `<p class="be-big">${flaps("NO TIMES YET", false)}</p><p>Nobody has posted yet. Add your own times, then copy the invite link for the group.</p>`
      : `<p class="be-big">${flaps(kind === "arrive" ? "NO ARRIVALS" : "NO DEPARTURES", false)}</p><p>Nobody has posted ${kind === "arrive" ? "an arrival" : "a departure"} time yet.</p>`;
  }
  const missing = missingTimes(b.people, kind);
  $("board-foot").textContent = missing.length
    ? `${listWords(missing.map((p) => (p.who === meAddr() ? "you" : p.name)))} ${missing.length === 1 && missing[0].who !== meAddr() ? "hasn't" : "haven't"} posted ${kind === "arrive" ? "an arrival" : "a departure"} time yet.`
    : "";
  $("board-caption").textContent = `${kind === "arrive" ? "Arrivals" : "Departures"} for ${b.title}, in ${zoneCity(b.tz)} time, earliest first`;
  $("n-arrive").textContent = String(rows(b.people, "arrive").length);
  $("n-leave").textContent = String(rows(b.people, "leave").length);
  for (const k of ["arrive", "leave"] as const) {
    const t = $(`tab-${k}`);
    t.setAttribute("aria-selected", String(k === kind));
    t.tabIndex = k === kind ? 0 : -1;
  }
  $("board-panel").setAttribute("aria-labelledby", `tab-${kind}`);
}
function renderRides() {
  const b = current!;
  const now = tripNow();
  const list = rides(b.people, kind, now);
  const box = $("rides-list");
  const who = (p: Person) => (p.who === meAddr() ? "you" : p.name);
  if (!list.length) {
    box.innerHTML = `<p class="muted small">${b.people.some((p) => p.here)
      ? `When two or more people ${kind === "arrive" ? "arrive at" : "leave from"} the same place within an hour, they show up here.`
      : "Once people post, anyone landing or leaving together within an hour shows up here."}</p>`;
    return;
  }
  box.innerHTML = `<ul class="ride-list">${list.map((r) => {
    const span = r.from === r.to ? fmtTime(r.from, b.tz) : `${fmtTime(r.from, b.tz)}–${fmtTime(r.to, b.tz)}`;
    const names = r.people.map(who);
    const verb = kind === "arrive" ? "arrive" : "leave";
    const cars = r.cars.map(who), lifts = r.lifts.filter((p) => !(p.flags & CAR)).map(who);
    let line = `${listWords(names)} ${verb} within ${Math.max(1, Math.round((r.to - r.from) / 60))} minutes of each other.`;
    if (r.from === r.to) line = `${listWords(names)} ${verb} at the same time.`;
    if (cars.length) line += ` ${listWords(cars)} ${cars.length === 1 && cars[0] !== "you" ? "has" : "have"} a car.`;
    else if (lifts.length) line += ` ${listWords(lifts)} would like a lift, so a shared taxi may suit.`;
    return `<li class="ride"><p class="ride-head"><span class="ride-where"><svg class="ic" aria-hidden="true"><use href="#i-pin"/></svg>${esc(r.point)}</span><span class="ride-when">${esc(dayWords(r.from, now, b.tz))} · ${esc(span)}</span></p>
      <p class="ride-text">${esc(line[0].toUpperCase() + line.slice(1))}</p></li>`;
  }).join("")}</ul>`;
}
function setClock() {
  const b = current;
  if (!b) return;
  const now = tripNow();
  $("trip-clock").innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>Now ${esc(fmtTime(now, b.tz))} ${esc(zoneAbbr(now, b.tz))} in ${esc(zoneCity(b.tz))}`;
}
function renderTrip() {
  const b = current;
  if (!b) return;
  const now = tripNow();
  const c = counts(b.people, now);
  $("trip-eyebrow").textContent = sample ? "Sample board" : `Board #${b.id} · started ${fmtDay(b.startedAt, b.tz, false)}`;
  $("trip-h").textContent = b.title;
  $("trip-place-line").textContent = b.place || zoneCity(b.tz);
  setClock();
  $("trip-summary").textContent = summary(c) + (c.lifts ? ` · ${c.lifts} ${c.lifts === 1 ? "wants" : "want"} a lift` : "");
  $("sample-note").hidden = !sample;
  $("share").hidden = sample;
  $("post-jump-text").textContent = myEntry() ? "Change my times" : "Post my times";
  renderBoard();
  renderRides();
  renderTimes();
}

// ── Your times form ──
const legIds = (k: Kind) => ({ date: $<HTMLInputElement>(`${k}-date`), time: $<HTMLInputElement>(`${k}-time`), by: $<HTMLInputElement>(`${k}-by`), point: $<HTMLInputElement>(`${k}-point`) });
function renderModes(k: Kind) {
  const box = document.querySelector<HTMLElement>(`.modes[data-for="${k}"]`)!;
  box.innerHTML = MODES.map((m) => `<button type="button" role="radio" class="mode-btn" data-mode="${m.id}" aria-checked="${modes[k] === m.id}" tabindex="${modes[k] === m.id ? 0 : -1}">${modeIcon(m.id)}<span>${esc(m.label)}</span></button>`).join("");
  const ids = legIds(k);
  ids.by.placeholder = MODES[modes[k]].by.replace("from", k === "arrive" ? "from" : "to").replace("Driving from", k === "arrive" ? "Driving from" : "Driving back to");
  ids.point.placeholder = MODES[modes[k]].point;
}
function fillForm() {
  const b = current!;
  const key = `${sample ? "s" : b.id}:${meAddr() ?? ""}`;
  if (formFor === key) return;
  formFor = key;
  const e = myEntry();
  $<HTMLInputElement>("me-name").value = e?.name || b.yourName || load("me");
  for (const k of ["arrive", "leave"] as const) {
    const l = e ? legOf(e, k) : null;
    const ids = legIds(k);
    ids.date.value = l?.at ? dateInput(l.at, b.tz) : "";
    ids.time.value = l?.at ? timeInput(l.at, b.tz) : "";
    ids.by.value = l?.by ?? "";
    ids.point.value = l?.point ?? "";
    modes[k] = l?.at ? l.mode : 0;
    renderModes(k);
  }
  $<HTMLInputElement>("flag-lift").checked = !!(e && e.flags & LIFT);
  $<HTMLInputElement>("flag-car").checked = !!(e && e.flags & CAR);
  timesErrors = false;
  const st = $("times-status"); st.className = "note"; st.textContent = "";
}
let timesErrors = false;
function readLeg(k: Kind): { leg: Leg; err?: string } {
  const ids = legIds(k);
  const tz = current!.tz;
  const has = ids.date.value || ids.time.value;
  const by = clean(ids.by.value), point = clean(ids.point.value);
  if (!has) return { leg: { at: 0, mode: 0, by: "", point: "" }, err: by || point ? "Add a date and time, or clear the details." : undefined };
  if (!ids.date.value) return { leg: { at: 0, mode: 0, by: "", point: "" }, err: "Add the date too." };
  if (!ids.time.value) return { leg: { at: 0, mode: 0, by: "", point: "" }, err: "Add the time too." };
  const at = zonedToUnix(ids.date.value, ids.time.value, tz);
  if (at === null) return { leg: { at: 0, mode: 0, by: "", point: "" }, err: "That date or time doesn't look right." };
  const err = checkDetail(by) ?? checkDetail(point);
  return { leg: { at, mode: modes[k], by, point }, err };
}
function readTimes(): { t?: TimesDraft; errs: Record<string, string | undefined> } {
  const name = $<HTMLInputElement>("me-name").value;
  const a = readLeg("arrive"), l = readLeg("leave");
  const errs: Record<string, string | undefined> = { name: checkName(name), arrive: a.err, leave: l.err };
  if (!a.err && !l.err) {
    if (!a.leg.at && !l.leg.at) errs.arrive = ERROR_WORDS.NoTimes;
    else if (a.leg.at && l.leg.at && l.leg.at < a.leg.at) errs.leave = ERROR_WORDS.LeaveBeforeArrive;
  }
  const flags = ($<HTMLInputElement>("flag-lift").checked ? LIFT : 0) | ($<HTMLInputElement>("flag-car").checked ? CAR : 0);
  const bad = Object.values(errs).some(Boolean);
  return { t: bad ? undefined : { name: clean(name), arrive: a.leg, leave: l.leg, flags }, errs };
}
function legHint(k: Kind): string {
  const ids = legIds(k);
  const b = current!;
  if (!ids.date.value || !ids.time.value) return k === "arrive" ? "Leave blank if you don't know yet." : "Leave blank if you don't know yet.";
  const at = zonedToUnix(ids.date.value, ids.time.value, b.tz);
  if (at === null) return "";
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const same = local === b.tz || zoneAbbr(at, local) === zoneAbbr(at, b.tz) && fmtTime(at, local) === fmtTime(at, b.tz);
  return `${fmtDay(at, b.tz)}, ${relWords(at, tripNow())}.` + (same ? "" : ` That's ${fmtTime(at, local)} ${zoneAbbr(at, local)} where you are now.`);
}
function renderTimes() {
  const b = current;
  if (!b) return;
  fillForm();
  const e = myEntry();
  const tzl = `(${zoneAbbr(tripNow(), b.tz)})`;
  document.querySelectorAll<HTMLElement>(".tzlabel").forEach((x) => { x.textContent = tzl; });
  $("times-intro").textContent = `Times are in ${zoneCity(b.tz)} time, the place's own clock.` + (e ? ` You posted ${relWords(e.postedAt, tripNow())}.` : "");
  $("points").innerHTML = knownPoints(b.people).map((p) => `<option value="${esc(p)}"></option>`).join("");
  const { errs } = readTimes();
  const n = $<HTMLInputElement>("me-name");
  fieldState(n, "me-name-note", timesErrors || byteLength(clean(n.value)) > MAX_PERSON ? errs.name : undefined, "How the group knows you.");
  for (const k of ["arrive", "leave"] as const) {
    const note = $(`${k}-note`);
    const err = timesErrors ? errs[k] : undefined;
    note.textContent = err ?? legHint(k);
    note.classList.toggle("err", !!err);
    legIds(k).date.setAttribute("aria-invalid", err ? "true" : "false");
    legIds(k).date.setAttribute("aria-describedby", `${k}-note`);
    legIds(k).time.setAttribute("aria-describedby", `${k}-note`);
  }
  $("times-btn-text").textContent = e ? "Review the change" : "Review and post";
  $("clear-btn").hidden = !e;
  if (busy) return;
  $<HTMLButtonElement>("times-btn").disabled = !canWrite();
  $<HTMLButtonElement>("clear-btn").disabled = !canWrite();
  const st = $("times-status");
  if (st.classList.contains("ok") || st.classList.contains("err")) return;
  st.className = "note";
  st.textContent = sample ? "On the sample board this only changes your screen."
    : hostState === "browser" ? "Posting needs the Polkadot app."
      : hostState === "no-account" ? "Use Sign in with Polkadot at the top right to post your times."
        : hostState === "ready" && free === 0n ? "Your account has no PAS for the network fee yet." : "";
}
$("times").addEventListener("input", () => { const st = $("times-status"); st.className = "note"; renderTimes(); });
$("times").addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".mode-btn");
  if (!btn) return;
  const k = btn.closest<HTMLElement>(".modes")!.dataset.for as Kind;
  modes[k] = Number(btn.dataset.mode);
  renderModes(k);
  document.querySelector<HTMLElement>(`.modes[data-for="${k}"] [aria-checked="true"]`)?.focus();
});
$("times").addEventListener("keydown", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".mode-btn");
  if (!btn) return;
  const k = btn.closest<HTMLElement>(".modes")!.dataset.for as Kind;
  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  modes[k] = (modes[k] + step + MODES.length) % MODES.length;
  renderModes(k);
  document.querySelector<HTMLElement>(`.modes[data-for="${k}"] [aria-checked="true"]`)?.focus();
});
$("times").addEventListener("submit", (e) => {
  e.preventDefault();
  timesErrors = true;
  renderTimes();
  const { t, errs } = readTimes();
  if (!t) {
    if (errs.name) $("me-name").focus();
    else if (errs.arrive) legIds("arrive").date.focus();
    else legIds("leave").date.focus();
    return;
  }
  if (!current || !canWrite() || busy) return;
  const update = !!myEntry();
  if (sample) {
    const now = nowSec();
    const p = current.people.find((x) => x.who === SAMPLE_ME);
    const next: Person = { who: SAMPLE_ME, name: t.name, arrive: t.arrive, leave: t.leave, flags: t.flags, postedAt: p?.here ? p.postedAt : now, updatedAt: now, here: true };
    current.people = p ? current.people.map((x) => (x.who === SAMPLE_ME ? next : x)) : [...current.people, next];
    current.yourName = t.name;
    formFor = null;
    renderTrip();
    const st = $("times-status"); st.className = "note ok"; st.textContent = "Posted to the sample board. Nothing was sent.";
    announce(update ? "Your times are updated on the sample board" : "Your times are on the sample board");
    return;
  }
  void review({ kind: "times", board: current, t, update }, $("times-status"));
});
$("clear-btn").addEventListener("click", () => {
  if (!current || !canWrite() || busy || !myEntry()) return;
  if (sample) {
    current.people = current.people.map((x) => (x.who === SAMPLE_ME ? { ...x, here: false } : x));
    formFor = null; renderTrip();
    const st = $("times-status"); st.className = "note ok"; st.textContent = "You're off the sample board. Nothing was sent.";
    return;
  }
  void review({ kind: "clear", board: current }, $("times-status"));
});

// ── Tabs ──
function setKind(k: Kind, focus = false) {
  kind = k; store("kind", k); lastSig = new Map();
  renderBoard(); renderRides();
  if (focus) $(`tab-${k}`).focus();
}
document.querySelector(".tabs")!.addEventListener("click", (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>("[data-kind]");
  if (t) setKind(t.dataset.kind as Kind);
});
document.querySelector(".tabs")!.addEventListener("keydown", (ev) => {
  const e = ev as KeyboardEvent;
  if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
    e.preventDefault();
    setKind(e.key === "Home" ? "arrive" : e.key === "End" ? "leave" : kind === "arrive" ? "leave" : "arrive", true);
  }
});
document.addEventListener("click", (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href="#times-h"]');
  if (!a) return;
  e.preventDefault();
  $("times-h").scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
  const n = $<HTMLInputElement>("me-name");
  (n.value ? legIds("arrive").date : n).focus({ preventScroll: true });
});

async function shareLink() {
  if (!current) return;
  const url = `${SITE_URL}#b=${current.id}`;
  try { await navigator.clipboard.writeText(url); toast("Invite link copied. Send it to everyone going."); }
  catch { window.prompt("Copy this link and send it to everyone going:", url); }
}
$("share").addEventListener("click", () => void shareLink());

let announceText = "";
function announce(msg: string) { announceText = msg; $("announce").textContent = msg; }
async function reloadBoard(id: number) {
  const before = current ? new Map(current.people.map((p) => [p.who, sig(p, kind)])) : null;
  try { current = await fetchBoard(id); readAt = Date.now(); } catch { /* keep the last copy */ }
  if (before && current) {
    const changed = current.people.filter((p) => p.here && before.get(p.who) !== sig(p, kind) && p.who !== meAddr());
    if (changed.length) { const p = changed[0]; const l = legOf(p, kind); if (l.at) announce(`${p.name} ${kind === "arrive" ? "arrives" : "leaves"} ${(() => { const w = dayWords(l.at, tripNow(), current!.tz); return w === fmtDay(l.at, current!.tz) ? `on ${w}` : w.toLowerCase(); })()} at ${fmtTime(l.at, current.tz)}`); }
  }
  renderTrip();
}
void announceText;

// ── Views and routing ──
function show(v: View) {
  view = v;
  for (const id of ["home", "trip", "loading", "missing"] as const) $(id).hidden = id !== v;
}
function missing(h: string, p: string) {
  $("missing-h").textContent = h;
  $("missing-p").textContent = p;
  show("missing");
}
async function openBoard(id: number) {
  sample = false;
  if (hostState === "looking") { $("loading-text").textContent = "Looking for the Polkadot app…"; show("loading"); return; }
  if (hostState === "browser") { missing("This board opens in the Polkadot app", "Boards live on Paseo, and this page can only reach Paseo from inside the Polkadot app. Open the same link there. Meanwhile you can try the sample board from the start page."); return; }
  if (!chain) { missing("Couldn't reach Paseo", "The board can't load right now. Check your connection and open the link again."); return; }
  if (current?.id !== id) { $("loading-text").textContent = "Opening the board from Paseo…"; show("loading"); }
  try {
    const b = await fetchBoard(id);
    if (boardIdFromHash(location.hash) !== id) return;
    current = b; readAt = Date.now(); lastSig = new Map(); formFor = null;
    remember(b.id, b.title);
    show("trip");
    renderTrip();
  } catch (e) {
    const err = e as ContractError;
    if (err.code === "NoSuchBoard") missing("There's no board at this link", "The link may be cut short, or the board number is wrong. Ask whoever sent it for the full link.");
    else missing("Couldn't open the board", `${err.message} Open the link again in a moment.`);
  }
}
function route() {
  const h = location.hash;
  if (h === "#sample") {
    sample = true;
    current = sampleBoard(nowSec());
    readAt = Date.now(); lastSig = new Map(); formFor = null;
    show("trip"); renderTrip();
    return;
  }
  const id = boardIdFromHash(h);
  if (id) { void openBoard(id); return; }
  sample = false;
  current = null;
  show("home"); renderStart(); renderMine();
}
window.addEventListener("hashchange", () => {
  if (location.hash === "#times-h") return;
  route(); $("stage").focus({ preventScroll: true }); window.scrollTo({ top: 0 });
});

// Keep the board fresh while it's open, and the clock ticking.
setInterval(() => {
  if (view === "trip") { setClock(); }
  if (document.hidden || busy || sample || view !== "trip" || !current || $<HTMLDialogElement>("review").open) return;
  const active = document.activeElement;
  if (active && $("times").contains(active)) return;
  void reloadBoard(current.id);
}, 20000);

// ── Toast ──
let toastTimer = 0;
function toast(msg: string, ms = 2800) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => t.classList.remove("show"), ms);
}

// ── Hero ──
document.querySelectorAll<HTMLElement>("[data-flaps]").forEach((el, i) => { el.innerHTML = flaps(el.dataset.flaps ?? "", !reduceMotion(), 300 + i * 220); });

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
  if (view === "home") { renderStart(); renderMine(); }
  if (view === "trip") { formFor = null; renderTrip(); }
}
async function connectHost() {
  // The transaction permission is asked right before the first signature, never on load.
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: "arrivals", hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: "arrivals", requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 }),
  });
  const res = await manager.connect();
  if (!res.ok) {
    hostState = "browser";
    setChip("off", "In a browser · open in the Polkadot app to post");
    if (!sample) route(); else rerender();
    return;
  }
  hostState = "no-account";
  setChip("off", "Polkadot app · sign in to post");
  try { chain = await openChain(); }
  catch { hostState = "error"; setChip("err", "Couldn't reach Paseo"); if (!sample) route(); return; }
  const acct = await manager.getProductAccount(site.name, 0);
  if (acct.ok) {
    me = acct.value;
    try { myH160 = ss58ToH160(me.address).toLowerCase(); } catch { myH160 = null; }
    hostState = "ready";
    setChip("on", "Connected to the Polkadot app");
  }
  if (!sample) route(); else rerender();
  void loadMine();
  void refreshBalance();
}

// ── Start ──
fillZones();
route();
connectHost().catch((e) => {
  hostState = "error";
  setChip("err", `Polkadot app connection failed: ${(e as Error).message}`);
  if (!sample) route();
});

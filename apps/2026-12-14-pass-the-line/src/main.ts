import "@fontsource/syne/latin-700.css";
import "@fontsource/syne/latin-800.css";
import "@fontsource/newsreader/latin-400.css";
import "@fontsource/newsreader/latin-400-italic.css";
import "@fontsource/newsreader/latin-600.css";
import "./style.css";
import { SignerManager, HostProvider, DevProvider, type SignerAccount } from "@parity/product-sdk-signer";
import { requestPermission } from "@parity/product-sdk-host";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { submitAndWatch } from "@parity/product-sdk-tx";
import { ss58ToH160 } from "@parity/product-sdk-address";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi, type Hex } from "viem";
import site from "../site.json";
import artifact from "../contracts/build/PassTheLine.json";
import book from "../contracts/deployments.json";
import {
  type Poem, type Line, type Writer, ZERO, SAMPLE_ME, ERROR_WORDS, MAX_LINE, LENGTHS, DEFAULT_LENGTH,
  clean, checkTitle, checkName, checkLine, counter, poemIdFromHash, shortAddr, agoWords, turnOf, progressWords,
  foldedCount, topLine, moveFavourite, poemText, samplePoem, sampleStart, fromLines, nextSampleFriend, SAMPLE_AFTER,
  SAMPLE_TITLE, SAMPLE_LENGTH,
} from "./poem";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ABI = artifact.abi as Abi;
const CONTRACT = ((book.contracts as Record<string, { address: string }>).PassTheLine?.address ?? ZERO) as Hex;
/** Who reads when nobody is signed in: the public dev account, for dry runs only. */
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const PLANCK = 10n ** 10n;
const SITE_URL = `https://${site.name.replace(/\.paseo$/, "")}.paseo.li/`;
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const nowSec = () => Math.floor(Date.now() / 1000);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;
let chain: Chain | null = null;
let me: SignerAccount | null = null;
let myH160: string | null = null;
let canSubmit = false;
let busy = false;
let hostState: "looking" | "browser" | "no-account" | "ready" | "error" = "looking";

// ── This device ──
const KEY = "pass-the-line:";
const load = (k: string) => { try { return localStorage.getItem(KEY + k) ?? ""; } catch { return ""; } };
const store = (k: string, v: string) => { try { localStorage.setItem(KEY + k, v); } catch { /* storage off */ } };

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
type RawPoem = { title: string; length: number; written: number; starter: string; startedAt: bigint; finishedAt: bigint; lastWriter: string; nowTs: bigint };
type RawLast = { number: number; who: string; name: string; at: bigint; text: string };
type RawWriter = { who: string; name: string; lines: number; lastAt: bigint; favourite: number };
type RawLine = { number: number; who: string; name: string; at: bigint; text: string; favs: number };
async function fetchPoem(id: number): Promise<Poem> {
  const big = BigInt(id);
  const p = await read<RawPoem>("getPoem", [big]);
  const [l, ws] = await Promise.all([read<RawLast>("getLastLine", [big]), read<readonly RawWriter[]>("getWriters", [big])]);
  const done = Number(p.finishedAt) !== 0;
  const lines = done ? (await read<readonly RawLine[]>("getLines", [big])).map((x): Line => ({
    number: x.number, who: x.who.toLowerCase(), name: x.name, at: Number(x.at), text: x.text, favs: x.favs,
  })) : null;
  return {
    id, title: p.title, length: p.length, written: p.written, starter: p.starter.toLowerCase(), startedAt: Number(p.startedAt),
    finishedAt: Number(p.finishedAt), lastWriter: p.lastWriter.toLowerCase(), now: Number(p.nowTs),
    last: { number: l.number, who: l.who.toLowerCase(), name: l.name, at: Number(l.at), text: l.text, favs: 0 },
    writers: ws.map((w) => ({ who: w.who.toLowerCase(), name: w.name, lines: w.lines, lastAt: Number(w.lastAt), favourite: w.favourite })),
    lines,
  };
}
type RawRow = { id: bigint; title: string; length: number; written: number; finishedAt: bigint; lastWriter: string; myLines: number; myFavourite: number };
interface Row { id: number; title: string; length: number; written: number; finished: boolean; lastWriter: string; myLines: number }
async function fetchMine(): Promise<Row[]> {
  if (!myH160) return [];
  const list = await read<readonly RawRow[]>("poemsOf", [myH160]);
  return list.map((r) => ({
    id: Number(r.id), title: r.title, length: r.length, written: r.written, finished: Number(r.finishedAt) !== 0,
    lastWriter: r.lastWriter.toLowerCase(), myLines: r.myLines,
  }));
}

// ── State ──
type View = "home" | "poem" | "loading" | "missing";
let view: View = "home";
let current: Poem | null = null;
let sample = false;
let sampleTimer = 0;
let sampleWriting: string | null = null; // the sample friend writing right now
let readAt = 0;
let mine: Row[] | null = null;
let mineError = false;
let length = DEFAULT_LENGTH;
let seenLast = 0; // the line number the person was shown when they started typing
let freshFrom = 0; // newest line number to animate in

const meAddr = () => (sample ? SAMPLE_ME : myH160);
const poemNow = () => (current && !sample ? current.now + Math.floor((Date.now() - readAt) / 1000) : nowSec());
const myWriter = (): Writer | null => current?.writers.find((w) => w.who === meAddr()) ?? null;
const canWrite = () => sample || (hostState === "ready" && !!chain && !!me);
const unfoldKey = () => `open:${sample ? "sample" : current?.id ?? 0}`;

function cantWriteWords(what: string): string {
  if (hostState === "looking") return "Looking for the Polkadot app…";
  if (hostState === "browser") return `Open this page in the Polkadot app to ${what}.`;
  if (hostState === "no-account") return `Use “Sign in with Polkadot” in the bar around this page to ${what}.`;
  if (hostState === "error") return "Paseo can't be reached right now. Try again in a moment.";
  return "";
}

// ── Review sheet ──
type Pending =
  | { kind: "start"; title: string; length: number; text: string; name: string; dry: DryRun }
  | { kind: "line"; poem: Poem; number: number; text: string; name: string; dry: DryRun }
  | { kind: "fav"; poem: Poem; line: Line; from: number; dry: DryRun };
type Draft = Pending extends infer P ? (P extends Pending ? Omit<P, "dry"> : never) : never;
let pendingTx: Pending | null = null;

const fmtPas = (v: bigint, digits = 4) => {
  const whole = v / PLANCK;
  const frac = (v % PLANCK).toString().padStart(10, "0").slice(0, digits).replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""} PAS`;
};
const row = (k: string, v: string, sub = "", cls = "") => `<div><dt>${k}</dt><dd${cls ? ` class="${cls}"` : ""}>${v}${sub ? `<small>${sub}</small>` : ""}</dd></div>`;
const feeRow = (dry: DryRun) => row("Fees", "A small network fee in PAS, shown when you approve",
  dry.deposit > 0n ? `Plus a storage deposit of up to ${esc(fmtPas((dry.deposit * 13n) / 10n))} for keeping this on Paseo` : "");
const contractRow = () => row("Contract", `Pass the Line poem contract ${esc(shortAddr(CONTRACT))}`);
const fromRow = () => row("From", `Your account ${esc(shortAddr(me!.address, 6))}`, "product account");
const poemRow = (p: Poem) => row("Poem", `<i>${esc(p.title)}</i>`, `#${p.id} · ${esc(progressWords(p))}`);
const none = () => row("PAS sent", "None");

function openReview(intent: string, title: string, rowsHtml: string, note: string, go: string, icon: string) {
  $("review-intent").textContent = intent;
  $("review-h").textContent = title;
  $("review-list").innerHTML = rowsHtml;
  $("review-note").textContent = note;
  $("review-go").innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg>${esc(go)}`;
  $<HTMLDialogElement>("review").showModal();
}
const argsOf = (p: Draft): [string, unknown[]] =>
  p.kind === "start" ? ["startPoem", [p.title, p.length, p.text, p.name]]
    : p.kind === "line" ? ["addLine", [BigInt(p.poem.id), p.number, p.text, p.name]]
      : ["pickFavourite", [BigInt(p.poem.id), p.line.number]];
const statusFor = (k: Pending["kind"]) => $(k === "start" ? "start-status" : k === "line" ? "line-status" : "fav-status");
function focusAfter(k: Pending["kind"]) {
  const b = document.getElementById(k === "start" ? "start-btn" : k === "line" ? "line-btn" : "unfold-btn");
  b?.focus();
}

/** Dry-runs a write and opens its review sheet, or shows the plain reason it would fail. */
async function review(p: Draft) {
  const status = statusFor(p.kind);
  status.className = "note"; status.textContent = "Checking with Paseo…";
  try {
    const [fn, args] = argsOf(p);
    const dry = await dryRun(fn, args);
    const full = { ...p, dry } as Pending;
    pendingTx = full;
    status.textContent = "";
    const intro = (what: string) => `Review ${what} · Paseo Asset Hub`;
    if (full.kind === "start") {
      openReview(intro("new poem"), `Start “${full.title}”`,
        fromRow() + contractRow() +
        row("Poem", `<i>${esc(full.title)}</i>`, `${full.length} lines, line 1 by you`) +
        row("First line", esc(full.text), "", "quote") +
        row("Your name", esc(full.name)) + none() + feeRow(dry),
        "Poems are public on Paseo: anyone with the link can read the newest line now, and every line once it's finished. The title, length and your line can't be changed later.",
        "Start the poem", "plus");
    } else if (full.kind === "line") {
      const last = full.number === full.poem.length;
      openReview(intro("line"), last ? "Write the last line" : `Add line ${full.number}`,
        poemRow(full.poem) + fromRow() + contractRow() +
        row("Answers", esc(full.poem.last.text), `Line ${full.poem.last.number}${full.poem.last.name ? `, by ${esc(full.poem.last.name)}` : ""}`, "quote faint") +
        row("Your line", esc(full.text), `Line ${full.number} of ${full.poem.length}`, "quote") +
        (full.name ? row("Your name", esc(full.name)) : "") + none() + feeRow(dry),
        last ? "This finishes the poem, and it unfolds for everyone. Lines can't be changed once they're on Paseo."
          : "The next person sees only your line. Lines can't be changed once they're on Paseo.",
        last ? "Finish the poem" : "Pass the line", "pass");
    } else {
      openReview(intro("favourite"), full.from ? "Move your favourite" : "Pick your favourite line",
        poemRow(full.poem) + fromRow() + contractRow() +
        row("Line", esc(full.line.text), `Line ${full.line.number}${full.line.name ? `, by ${esc(full.line.name)}` : ""}`, "quote") +
        (full.from ? row("Was", `Line ${full.from}`) : "") + none() + feeRow(dry),
        "Everyone sees which line you picked. You can move it later.", "Pick this line", "star");
    }
  } catch (e) {
    status.className = "note err";
    status.textContent = (e as ContractError).message;
    if ((e as ContractError).code === "LineTaken" && current) void reloadPoem(current.id);
  }
}

$("review").addEventListener("close", () => {
  const d = $<HTMLDialogElement>("review");
  const go = d.returnValue === "go";
  d.returnValue = "";
  const p = pendingTx;
  pendingTx = null;
  if (go && p) void send(p);
  else if (p) focusAfter(p.kind);
});

async function send(p: Pending) {
  if (!me || !chain || busy) return;
  let st = statusFor(p.kind);
  busy = true; st.className = "note";
  renderBusy();
  try {
    if (!canSubmit) {
      st.textContent = "Allow Pass the Line to send transactions in the Polkadot app.";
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
    if (p.kind === "start") {
      store("name", p.name);
      const id = await findNewPoem(p.title);
      $<HTMLInputElement>("poem-title").value = "";
      $<HTMLTextAreaElement>("first-line").value = "";
      if (id) { toast(`Poem started in block #${block}. Copy the link and pass it on.`, 4600); location.hash = `#p=${id}`; }
      else { st.className = "note ok"; st.textContent = `Poem started in block #${block}. It's at the top of Your poems.`; renderStart(); void loadMine(); }
      return;
    }
    if (p.kind === "line") {
      if (p.name) store("name", p.name);
      store(`draft:${p.poem.id}`, "");
      freshFrom = p.number;
      await reloadPoem(p.poem.id);
      st = statusFor("line");
      if (current && current.lines) {
        toast("That was the last line. The poem is ready to unfold.", 4200);
        announce("The poem is finished and ready to unfold.");
      } else {
        st.className = "note ok";
        st.textContent = `Line ${p.number} added in block #${block}.`;
        toast("Your line is in. Pass the link to someone else.");
      }
    } else {
      await reloadPoem(p.poem.id);
      st = statusFor("fav"); st.className = "note ok";
      st.textContent = `Saved in block #${block}.`;
      toast(`Your favourite is line ${p.line.number}`);
    }
    void loadMine();
  } catch (e) {
    busy = false;
    const err = e as Error & { nothingSent?: boolean };
    const what = p.kind === "start" ? "The poem wasn't started" : p.kind === "line" ? "Your line wasn't added" : "Your favourite wasn't saved";
    if (p.kind === "start") renderStart(); else renderPoem();
    const s2 = statusFor(p.kind);
    s2.className = "note err";
    s2.textContent = `${what}: ${err.message}. ${err.nothingSent ? "Nothing was sent. " : ""}You can try again.`;
  }
}
/** The newest poem this account started with this title (a transaction gives no return value back). */
async function findNewPoem(title: string): Promise<number | null> {
  try {
    const rows = await fetchMine();
    return rows.find((r) => r.title === title && r.written === 1)?.id ?? null;
  } catch { return null; }
}
function renderBusy() {
  document.querySelectorAll<HTMLButtonElement>("#start-btn, #line-btn, .fav").forEach((b) => { b.disabled = true; });
}
function announce(msg: string) { $("announce").textContent = msg; }

// ── Fields ──
function fieldState(input: HTMLElement, noteId: string, err: string | undefined, normal: string) {
  const note = $(noteId);
  note.textContent = err ?? normal;
  note.classList.toggle("err", !!err);
  input.setAttribute("aria-invalid", err ? "true" : "false");
}
function countState(el: HTMLElement, text: string) {
  el.textContent = counter(text, MAX_LINE);
  el.classList.toggle("over", !!checkLine(text) && text.length > 0);
}
function grow(t: HTMLTextAreaElement) {
  t.style.height = "auto";
  t.style.height = `${t.scrollHeight + 2}px`;
}

// ── Start page ──
function renderLengths() {
  $("lengths").innerHTML = LENGTHS.map((n) => `
    <label class="len"><input type="radio" name="length" value="${n}"${n === length ? " checked" : ""} />
      <span><b>${n}</b> lines</span></label>`).join("");
}
$("lengths").addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement;
  length = Number(t.value);
  $("lengths-note").textContent = length <= 6 ? "Short and quick: one round for a small group." : length >= 16 ? "A long one. Good for a big group or a slow week." : `${length} lines takes a group of four or five about two rounds.`;
});

let startTried = false;
function readStart() {
  const title = clean($<HTMLInputElement>("poem-title").value);
  const text = clean($<HTMLTextAreaElement>("first-line").value);
  const name = clean($<HTMLInputElement>("start-name").value);
  return { title, text, name, errs: { title: checkTitle(title), text: checkLine(text), name: checkName(name) } };
}
function renderStart() {
  const s = readStart();
  const show = startTried;
  fieldState($("poem-title"), "poem-title-note", show ? s.errs.title : undefined, "Everyone sees the title. It can't be changed later.");
  const firstErr = checkLine(s.text);
  fieldState($("first-line"), "first-line-note", (show || (s.text && firstErr)) ? firstErr : undefined, "Set the scene. The next person sees only this line.");
  fieldState($("start-name"), "start-name-note", show ? s.errs.name : undefined, "Shown beside your lines when the poem unfolds.");
  countState($("first-count"), s.text);
  const btn = $<HTMLButtonElement>("start-btn");
  btn.disabled = busy || hostState === "looking";
  const st = $("start-status");
  if (!canWrite() && !busy) { st.className = "note"; st.textContent = cantWriteWords("start a poem"); }
  else if (st.textContent?.startsWith("Open this page") || st.textContent?.startsWith("Use “Sign in") || st.textContent?.startsWith("Looking")) st.textContent = "";
}
["poem-title", "first-line", "start-name"].forEach((id) => $(id).addEventListener("input", () => {
  if (id === "first-line") grow($<HTMLTextAreaElement>(id));
  renderStart();
}));
$("first-line").addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") e.preventDefault(); });
$("start-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (busy) return;
  startTried = true;
  renderStart();
  const s = readStart();
  const firstBad = s.errs.title ? "poem-title" : s.errs.text ? "first-line" : s.errs.name ? "start-name" : null;
  if (firstBad) { $(firstBad).focus(); return; }
  if (!canWrite()) { const st = $("start-status"); st.className = "note err"; st.textContent = cantWriteWords("start a poem"); return; }
  void review({ kind: "start", title: s.title, length, text: s.text, name: s.name });
});

async function loadMine() {
  if (!myH160 || !chain) { renderMine(); return; }
  try { mine = await fetchMine(); mineError = false; } catch { mineError = true; }
  renderMine();
}
function renderMine() {
  const body = $("mine-body");
  if (!canWrite() || sample) {
    body.innerHTML = `<p class="empty">${hostState === "looking" ? "Looking for the Polkadot app…" : "Poems you write in show up here when you open this page in the Polkadot app."}</p>`;
    return;
  }
  if (mineError) { body.innerHTML = `<p class="empty">Your poems couldn't be loaded from Paseo. They'll show up when the connection is back.</p>`; return; }
  if (!mine) { body.innerHTML = `<div class="skel"></div><div class="skel"></div>`; return; }
  if (!mine.length) { body.innerHTML = `<p class="empty">No poems yet. Start one, or open a link someone sent you.</p>`; return; }
  body.innerHTML = `<ul class="rows">${mine.map((r) => {
    const t = turnOf(r, myH160);
    const tag = t === "finished" ? `<span class="tag done">Ready to unfold</span>` : t === "wait" ? `<span class="tag">Waiting on others</span>` : `<span class="tag yours">Your turn</span>`;
    return `<li><a href="#p=${r.id}"><span class="row-title">${esc(r.title)}</span>
      <span class="row-meta">${r.written} of ${r.length} lines · you wrote ${r.myLines}</span>${tag}</a></li>`;
  }).join("")}</ul>`;
}

// ── One poem ──
function renderMeter(p: Poem) {
  const segs = Array.from({ length: p.length }, (_, i) => {
    const n = i + 1;
    const cls = n <= p.written ? (n === p.written && !p.lines ? "seg last" : "seg on") : "seg";
    return `<span class="${cls}"></span>`;
  }).join("");
  $("meter").innerHTML = segs;
  $("meter").style.setProperty("--n", String(p.length));
  $("progress-text").textContent = progressWords(p);
}
function strip(n: number, cls = "") {
  return `<div class="strip folded ${cls}" style="--i:${n}"><span class="crease"></span><span class="fold-no">${n}</span></div>`;
}
function foldedStack(count: number, cap: number) {
  if (count === 0) return "";
  const shown = Math.min(count, cap);
  const hidden = count - shown;
  let html = hidden > 0 ? `<p class="more-folds">${plural(hidden, "more line")} folded above</p>` : "";
  for (let i = count - shown + 1; i <= count; i++) html += strip(i);
  return `<div class="folds" aria-label="${plural(count, "line")} folded out of sight" role="img">${html}</div>`;
}

function renderPoem() {
  const p = current;
  if (!p) return;
  const now = poemNow();
  $("poem-kicker").textContent = sample ? "Sample poem · kept on this device only" : `Poem #${p.id} · started ${agoWords(p.startedAt, now)}`;
  $("poem-h").textContent = p.title;
  document.title = `${p.title} · Pass the Line`;
  renderMeter(p);
  renderRail(p);
  const done = !!p.lines;
  $("open-view").hidden = done;
  $("done-view").hidden = !done;
  if (done) renderDone(p); else renderOpen(p);
}

function renderOpen(p: Poem) {
  const last = p.last;
  const fresh = freshFrom === last.number && !reduceMotion();
  $("stack").innerHTML = foldedStack(foldedCount(p), window.innerWidth < 720 ? 4 : 8) + `
    <article class="strip open${fresh ? " arrive" : ""}" aria-labelledby="last-label">
      <p id="last-label" class="strip-label"><span class="no">Line ${last.number}</span>${last.name ? `<span>by ${esc(last.name)}</span>` : ""}<span class="when">${agoWords(last.at, poemNow())}</span></p>
      <p class="verse">${esc(last.text)}</p>
    </article>`;
  freshFrom = 0;
  renderTurn(p);
}

function renderTurn(p: Poem) {
  const t = turnOf(p, meAddr());
  const box = $("turn");
  const next = p.written + 1;
  if (sample && sampleWriting) {
    box.innerHTML = `<div class="waiting"><span class="pen-dots" aria-hidden="true"><i></i><i></i><i></i></span>
      <p><strong>${esc(sampleWriting)} is writing line ${next}…</strong><br />They can see only the line above.</p></div>`;
    return;
  }
  if (t === "wait") {
    box.innerHTML = `<div class="waiting">
      <p><strong>You wrote line ${p.written}.</strong> ${sample ? "Your friends write the next lines." : "The next line is someone else's, so pass the link on. This page checks for new lines while it's open."}</p>
      ${sample ? "" : `<button id="turn-copy" class="btn primary" type="button"><svg class="ic" aria-hidden="true"><use href="#i-link"/></svg>Copy link</button>`}</div>`;
    document.getElementById("turn-copy")?.addEventListener("click", () => void copyLink());
    return;
  }
  const last = t === "last";
  const known = !!myWriter();
  const draft = load(`draft:${sample ? "sample" : p.id}`);
  const keep = document.getElementById("line-text") as HTMLTextAreaElement | null;
  const value = keep ? keep.value : draft;
  const nameKeep = (document.getElementById("line-name") as HTMLInputElement | null)?.value ?? load("name");
  const statusKeep = document.getElementById("line-status");
  const sKeep = statusKeep ? { c: statusKeep.className, t: statusKeep.textContent ?? "" } : null;
  box.innerHTML = `
    <form id="line-form" class="line-form" novalidate>
      <div class="label-row"><label for="line-text">${last ? `Line ${next}, the last one` : `Line ${next} is yours`}</label><span id="line-count" class="count" aria-hidden="true"></span></div>
      <textarea id="line-text" rows="2" maxlength="200" placeholder="${last ? "Bring it home…" : "Answer the line above…"}" aria-describedby="line-note"></textarea>
      <p id="line-note" class="hint">${last ? "Whatever you write closes the poem, and then it unfolds for everyone." : "Answer the line above, then turn somewhere new."}</p>
      <p id="moved" class="moved" hidden></p>
      ${known ? "" : `<div class="field name-field"><label for="line-name">Your name</label>
        <input id="line-name" maxlength="40" autocomplete="nickname" placeholder="How others see you" aria-describedby="line-name-note" />
        <p id="line-name-note" class="hint">Shown beside your line when the poem unfolds.</p></div>`}
      <button id="line-btn" class="btn ${last ? "accent" : "primary"} wide" type="submit"><svg class="ic" aria-hidden="true"><use href="#i-${last ? "unfold" : "pass"}"/></svg>${last ? "Finish the poem" : "Pass the line"}</button>
      <p id="line-status" class="note" aria-live="polite"></p>
    </form>`;
  const ta = $<HTMLTextAreaElement>("line-text");
  ta.value = value;
  if (!known) $<HTMLInputElement>("line-name").value = nameKeep;
  if (sKeep) { const s = $("line-status"); s.className = sKeep.c; s.textContent = sKeep.t; }
  if (!seenLast || !value) seenLast = p.last.number;
  if (value && seenLast !== p.last.number) {
    const m = $("moved"); m.hidden = false;
    m.textContent = `A new line came in while you were writing. Read line ${p.last.number} above before you pass yours.`;
  }
  requestAnimationFrame(() => grow(ta));
  lineState(false);
  ta.addEventListener("input", () => {
    grow(ta);
    store(`draft:${sample ? "sample" : p.id}`, ta.value);
    if (!ta.value) seenLast = p.last.number;
    lineState(false);
  });
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); $<HTMLFormElement>("line-form").requestSubmit(); }
  });
  document.getElementById("line-name")?.addEventListener("input", () => lineState(false));
  $("line-form").addEventListener("submit", (e) => { e.preventDefault(); submitLine(); });
  if (!canWrite() && !busy) {
    const s = $("line-status"); s.className = "note"; s.textContent = cantWriteWords("add your line");
  }
}
function lineState(tried: boolean) {
  const ta = $<HTMLTextAreaElement>("line-text");
  const text = clean(ta.value);
  countState($("line-count"), text);
  const err = checkLine(text);
  fieldState(ta, "line-note", (tried || (text && err)) ? err : undefined,
    current && current.written + 1 === current.length ? "Whatever you write closes the poem, and then it unfolds for everyone." : "Answer the line above, then turn somewhere new.");
  const nameEl = document.getElementById("line-name") as HTMLInputElement | null;
  if (nameEl) fieldState(nameEl, "line-name-note", tried ? checkName(clean(nameEl.value)) : undefined, "Shown beside your line when the poem unfolds.");
  $<HTMLButtonElement>("line-btn").disabled = busy || hostState === "looking" && !sample;
}
function submitLine() {
  const p = current;
  if (!p || busy) return;
  lineState(true);
  const text = clean($<HTMLTextAreaElement>("line-text").value);
  const nameEl = document.getElementById("line-name") as HTMLInputElement | null;
  const name = nameEl ? clean(nameEl.value) : "";
  if (checkLine(text)) { $("line-text").focus(); return; }
  if (nameEl && checkName(name) && !sample) { nameEl.focus(); return; }
  if (sample) { sampleWrite(text, name || "You"); return; }
  if (!canWrite()) { const s = $("line-status"); s.className = "note err"; s.textContent = cantWriteWords("add your line"); return; }
  void review({ kind: "line", poem: p, number: p.written + 1, text, name });
}

function renderDone(p: Poem) {
  const opened = load(unfoldKey()) === "1";
  $("done-stack").innerHTML = Array.from({ length: Math.min(p.length, window.innerWidth < 720 ? 6 : 10) }, (_, i) => strip(i + 1)).join("");
  $("unfold-box").hidden = opened;
  $("unfold-btn").setAttribute("aria-expanded", String(opened));
  $("verses").hidden = !opened;
  $("done-actions").hidden = !opened;
  if (opened) renderVerses(p, false);
}
function renderVerses(p: Poem, animate: boolean) {
  const lines = p.lines ?? [];
  const mineFav = myWriterFavourite();
  const top = topLine(lines);
  const meA = meAddr();
  const canPick = canWrite();
  $("verses").innerHTML = lines.map((l, i) => {
    const own = l.who === meA;
    const picked = mineFav === l.number;
    const favBtn = own ? `<span class="fav-own">Your line</span>`
      : `<button class="fav${picked ? " on" : ""}" type="button" data-n="${l.number}" aria-pressed="${picked}" ${canPick ? "" : "disabled"}
          aria-label="${picked ? "Your favourite" : "Pick as favourite"}: line ${l.number}"><svg class="ic" aria-hidden="true"><use href="#i-${picked ? "star-fill" : "star"}"/></svg><span>${l.favs || ""}</span></button>`;
    return `<li class="verse-row${top?.number === l.number ? " top" : ""}${own ? " own" : ""}${animate ? " unfolding" : ""}" style="--d:${i}">
      <span class="v-no" aria-hidden="true">${l.number}</span>
      <p class="verse"><span class="hl">${esc(l.text)}</span></p>
      <p class="v-by">${esc(l.name || shortAddr(l.who))}${top?.number === l.number ? ` <span class="loved">most loved</span>` : ""}</p>
      ${favBtn}
    </li>`;
  }).join("");
  if (!canPick && !sample) {
    const s = $("fav-status"); if (!s.textContent) { s.className = "note"; s.textContent = cantWriteWords("pick a favourite line"); }
  }
}
function myWriterFavourite(): number {
  if (sample) return Number(load("sample-fav") || 0);
  return myWriter()?.favourite ?? 0;
}
$("unfold-btn").addEventListener("click", () => {
  if (!current?.lines) return;
  store(unfoldKey(), "1");
  $("unfold-box").hidden = true;
  $("unfold-btn").setAttribute("aria-expanded", "true");
  $("verses").hidden = false;
  $("done-actions").hidden = false;
  renderVerses(current, !reduceMotion());
  announce(`The poem unfolds: ${current.lines.length} lines.`);
  $("verses").setAttribute("tabindex", "-1");
  $("verses").focus({ preventScroll: true });
});
$("fold-again").addEventListener("click", () => {
  store(unfoldKey(), "");
  if (current) renderDone(current);
  $("unfold-btn").focus();
});
$("verses").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".fav");
  if (!b || b.disabled || !current?.lines || busy) return;
  const n = Number(b.dataset.n);
  const line = current.lines.find((l) => l.number === n);
  if (!line) return;
  const from = myWriterFavourite();
  if (from === n) { toast("That's already your favourite"); return; }
  if (sample) {
    current = { ...current, lines: moveFavourite(current.lines, from, n) };
    store("sample-fav", String(n));
    renderVerses(current, false);
    toast(`Your favourite is line ${n}`);
    return;
  }
  void review({ kind: "fav", poem: current, line, from });
});
$("copy-poem").addEventListener("click", async () => {
  if (!current?.lines) return;
  const ok = await copyText(poemText(current.title, current.lines));
  toast(ok ? "Poem copied" : "Couldn't copy here. Select the lines and copy them yourself.");
});

function renderRail(p: Poem) {
  const url = sample ? `${SITE_URL}#sample` : `${SITE_URL}#p=${p.id}`;
  $("invite-url").textContent = url.replace(/^https:\/\//, "");
  ($("invite-url").parentElement as HTMLElement).hidden = sample;
  const t = turnOf(p, meAddr());
  $("pass-text").textContent = sample ? "In a real poem you'd send this link to friends. The sample stays on this device."
    : t === "finished" ? "The poem is finished. Send the link round so everyone can unfold it."
      : t === "wait" ? "Send the link to someone who hasn't just written. They'll see only your line."
        : "Anyone with the link can add the next line from the Polkadot app.";
  const now = poemNow();
  const lastWho = p.lastWriter;
  $("writers").innerHTML = p.writers.length ? p.writers.map((w) => `
    <li${w.who === meAddr() ? ' class="me"' : ""}>
      <span class="w-ink" aria-hidden="true"></span>
      <span class="w-name">${esc(w.name || shortAddr(w.who))}${w.who === meAddr() ? " (you)" : ""}</span>
      <span class="w-meta">${plural(w.lines, "line")} · ${w.who === lastWho && !p.lines ? "wrote the newest" : agoWords(w.lastAt, now)}</span>
    </li>`).join("") : `<li class="empty">Nobody yet.</li>`;
}

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* try the older way */ }
  try {
    const t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  } catch { return false; }
}
async function copyLink() {
  if (!current) return;
  if (sample) { toast("The sample stays on this device, so there's no link to send"); return; }
  const ok = await copyText(`${SITE_URL}#p=${current.id}`);
  toast(ok ? "Link copied. Send it to the next writer." : "Couldn't copy here. Press and hold the link to copy it.");
}
$("copy-link").addEventListener("click", () => void copyLink());

// ── The sample, played on this device ──
function sampleWrite(text: string, name: string) {
  if (!current) return;
  const lines: Line[] = sampleLines();
  lines.push({ number: lines.length + 1, who: SAMPLE_ME, name, at: nowSec(), text, favs: 0 });
  store("draft:sample", "");
  freshFrom = lines.length;
  setSample(lines);
  toast("Your line is in. Watch the next two friends finish it.");
  let n = 0;
  const step = () => {
    const ls = sampleLines();
    if (ls.length >= current!.length) return;
    const f = nextSampleFriend(ls[ls.length - 1].who, n);
    sampleWriting = f.name;
    renderPoem();
    sampleTimer = window.setTimeout(() => {
      const now = sampleLines();
      now.push({ number: now.length + 1, who: f.who, name: f.name, at: nowSec(), text: SAMPLE_AFTER[n] ?? "…", favs: 0 });
      sampleWriting = null;
      freshFrom = now.length;
      n++;
      setSample(now);
      if (now.length >= current!.length) { toast("Every line is in. Unfold the poem.", 4000); announce("The sample poem is finished and ready to unfold."); $("unfold-btn").focus({ preventScroll: true }); }
      else sampleTimer = window.setTimeout(step, 900);
    }, reduceMotion() ? 600 : 1800);
  };
  sampleTimer = window.setTimeout(step, 900);
}
let sampleAll: Line[] = [];
function sampleLines(): Line[] { return sampleAll.map((l) => ({ ...l })); }
function setSample(lines: Line[]) {
  sampleAll = lines;
  current = fromLines(0, SAMPLE_TITLE, SAMPLE_LENGTH, lines, nowSec());
  renderPoem();
}
function startSample() {
  clearTimeout(sampleTimer);
  sampleWriting = null;
  sampleAll = sampleStart(nowSec());
  current = samplePoem(nowSec());
  seenLast = 0;
  store("open:sample", "");
  store("sample-fav", "");
}

// ── Views and routing ──
function show(v: View) {
  view = v;
  for (const id of ["home", "poem", "loading", "missing"] as const) $(id).hidden = id !== v;
}
function missing(h: string, p: string) {
  $("missing-h").textContent = h;
  $("missing-p").textContent = p;
  show("missing");
}
async function reloadPoem(id: number) {
  try {
    const p = await fetchPoem(id);
    if (poemIdFromHash(location.hash) !== id) return;
    current = p; readAt = Date.now();
    renderPoem();
  } catch { /* keep what's on screen */ }
}
async function openPoem(id: number) {
  sample = false;
  clearTimeout(sampleTimer); sampleWriting = null;
  if (hostState === "looking") { $("loading-text").textContent = "Looking for the Polkadot app…"; show("loading"); return; }
  if (hostState === "browser") { missing("This poem opens in the Polkadot app", "Poems live on Paseo, and this page can only reach Paseo from inside the Polkadot app. Open the same link there. Meanwhile you can try the sample poem."); return; }
  if (!chain) { missing("Couldn't reach Paseo", "The poem can't load right now. Check your connection and open the link again."); return; }
  if (current?.id !== id) { $("loading-text").textContent = "Opening the poem from Paseo…"; show("loading"); seenLast = 0; }
  try {
    const p = await fetchPoem(id);
    if (poemIdFromHash(location.hash) !== id) return;
    current = p; readAt = Date.now();
    show("poem");
    renderPoem();
  } catch (e) {
    const err = e as ContractError;
    if (err.code === "NoSuchPoem") missing("There's no poem at this link", "The link may be cut short, or the poem number is wrong. Ask whoever sent it for the full link.");
    else missing("Couldn't open the poem", `${err.message} Open the link again in a moment.`);
  }
}
function route() {
  const h = location.hash;
  if (h === "#sample") {
    if (!sample || !current) startSample();
    sample = true; readAt = Date.now();
    show("poem"); renderPoem();
    return;
  }
  clearTimeout(sampleTimer); sampleWriting = null;
  const id = poemIdFromHash(h);
  if (id) { void openPoem(id); return; }
  sample = false;
  current = null;
  document.title = "Pass the Line";
  show("home"); renderStart(); renderMine();
}
window.addEventListener("hashchange", () => { route(); $("stage").focus({ preventScroll: true }); window.scrollTo({ top: 0 }); });

// Keep an open poem fresh while it's on screen.
setInterval(() => {
  if (document.hidden || busy || sample || view !== "poem" || !current || $<HTMLDialogElement>("review").open) return;
  if (current.lines && load(unfoldKey()) === "1") return;
  void reloadPoem(current.id);
}, 20000);

// ── Toast ──
let toastTimer = 0;
function toast(msg: string, ms = 2800) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => t.classList.remove("show"), ms);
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
    setChip("on", `Connected · ${fmtPas(info.data.free, 2)}`);
  } catch { /* keep the chip as is */ }
}
function rerender() {
  if (view === "home") { renderStart(); renderMine(); }
  if (view === "poem") renderPoem();
}

async function connectHost() {
  // The transaction permission is asked right before the first signature, never on load.
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: "pass-the-line", hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: "pass-the-line", requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 }),
  });
  const res = await manager.connect();
  if (!res.ok) {
    hostState = "browser";
    setChip("off", "In a browser · open in the Polkadot app to write");
    if (!sample) route(); else rerender();
    return;
  }
  hostState = "no-account";
  setChip("off", "Polkadot app · sign in to write");
  try { chain = await openChain(); }
  catch { hostState = "error"; setChip("err", "Couldn't reach Paseo"); if (!sample) route(); else rerender(); return; }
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

// ── First paint: never waits on the chain or the host ──
renderLengths();
$<HTMLInputElement>("start-name").value = load("name");
route();
connectHost().catch((e) => {
  hostState = "error";
  setChip("err", `Polkadot app connection failed: ${(e as Error).message}`);
  rerender();
});

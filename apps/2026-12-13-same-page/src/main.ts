import "@fontsource/literata/latin-400.css";
import "@fontsource/literata/latin-400-italic.css";
import "@fontsource/literata/latin-600.css";
import "@fontsource/literata/latin-600-italic.css";
import "@fontsource/literata/latin-700.css";
import "@fontsource/caveat/latin-500.css";
import "@fontsource/caveat/latin-600.css";
import "./style.css";
import { SignerManager, HostProvider, DevProvider, type SignerAccount } from "@parity/product-sdk-signer";
import { requestPermission } from "@parity/product-sdk-host";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { submitAndWatch } from "@parity/product-sdk-tx";
import { ss58ToH160 } from "@parity/product-sdk-address";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi, type Hex } from "viem";
import site from "../site.json";
import artifact from "../contracts/build/SamePage.json";
import book from "../contracts/deployments.json";
import {
  type Club, type Reader, type Note, ZERO, SAMPLE_ME, ERROR_WORDS, MAX_NOTE, MAX_TITLE, MAX_AUTHOR, MAX_NAME,
  byteLength, clean, cleanNote, checkTitle, checkAuthor, checkName, checkChapters, checkNote, checkFinish, finishFromDate,
  dateInput, clampChapter, clubIdFromHash, shortAddr, fmtDate, agoWords, daysLeft, paceWords, standing, STANDING_WORDS,
  groupNotes, foldedCount, byPlace, summary, safeChapter, ribbonOf, sampleClub,
} from "./club";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ABI = artifact.abi as Abi;
const CONTRACT = ((book.contracts as Record<string, { address: string }>).SamePage?.address ?? ZERO) as Hex;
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
let canSubmit = false;
let busy = false;
let hostState: "looking" | "browser" | "no-account" | "ready" | "error" = "looking";

// ── This device ──
const KEY = "same-page:";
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
type RawClub = { title: string; author: string; chapters: number; finishBy: bigint; starter: string; startedAt: bigint; readers: number; notes: number; nowTs: bigint };
type RawReader = { who: string; name: string; at: number; joinedAt: bigint; movedAt: bigint };
type RawNote = { who: string; chapter: number; at: bigint; gone: boolean; text: string };
async function fetchClub(id: number): Promise<Club> {
  const c = await read<RawClub>("getClub", [BigInt(id)]);
  const rs = await read<readonly RawReader[]>("getReaders", [BigInt(id)]);
  const notes: Note[] = [];
  for (let from = 0; from < c.notes; from += 60) {
    const page = await read<readonly RawNote[]>("getNotes", [BigInt(id), BigInt(from), 60n]);
    page.forEach((n, i) => notes.push({ index: from + i, who: n.who.toLowerCase(), chapter: n.chapter, at: Number(n.at), gone: n.gone, text: n.text }));
    if (!page.length) break;
  }
  return {
    id, title: c.title, author: c.author, chapters: c.chapters, finishBy: Number(c.finishBy), starter: c.starter.toLowerCase(),
    startedAt: Number(c.startedAt), now: Number(c.nowTs),
    readers: rs.map((r) => ({ who: r.who.toLowerCase(), name: r.name, at: r.at, joinedAt: Number(r.joinedAt), movedAt: Number(r.movedAt) })),
    notes,
  };
}
type RawRow = { id: bigint; title: string; author: string; chapters: number; myAt: number; readers: number; finishBy: bigint };
interface Row { id: number; title: string; author: string; chapters: number; myAt: number; readers: number; finishBy: number }
async function fetchMine(): Promise<Row[]> {
  if (!myH160) return [];
  const list = await read<readonly RawRow[]>("clubsOf", [myH160]);
  return list.map((r) => ({ ...r, id: Number(r.id), finishBy: Number(r.finishBy) }));
}

// ── State ──
type View = "home" | "club" | "loading" | "missing";
let view: View = "home";
let current: Club | null = null;
let sample = false;
let readAt = 0;
let mine: Row[] | null = null;
let mineError = false;
let peeked = new Set<number>();
let markValue = 0; // the number in the bookmark control
let markFor: string | null = null; // which club + account the control was filled for
let freshNote = -1;
let selFor = -1; // the bookmark the note's chapter list was last built for
let armed: number | null = null; // a folded chapter pressed once, waiting for the second press

const meAddr = () => (sample ? SAMPLE_ME : myH160);
const clubNow = () => (current && !sample ? current.now + Math.floor((Date.now() - readAt) / 1000) : nowSec());
const myReader = (): Reader | null => current?.readers.find((r) => r.who === meAddr()) ?? null;
const canWrite = () => sample || (hostState === "ready" && !!chain && !!me);
const hideAll = () => !!current && load(`hide:${sample ? "sample" : current.id}`) === "1";

function cantWriteWords(what = "save your place"): string {
  if (hostState === "looking") return "Looking for the Polkadot app…";
  if (hostState === "browser") return `Open this page in the Polkadot app to ${what}.`;
  if (hostState === "no-account") return `Use “Sign in with Polkadot” at the top right of the page to ${what}.`;
  if (hostState === "error") return "Paseo can't be reached right now. Try again in a moment.";
  return "";
}

// ── Review sheet ──
type Pending =
  | { kind: "start"; title: string; author: string; chapters: number; finishBy: number; name: string; dry: DryRun }
  | { kind: "place"; club: Club; at: number; name: string; joining: boolean; from: number; dry: DryRun }
  | { kind: "note"; club: Club; chapter: number; text: string; dry: DryRun }
  | { kind: "remove"; club: Club; note: Note; dry: DryRun };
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
const contractRow = () => row("Contract", `Same Page club contract ${esc(shortAddr(CONTRACT))}`);
const fromRow = () => row("From", `Your account ${esc(shortAddr(me!.address, 6))}`, "product account");
const clubRow = (c: Club) => row("Club", `<i>${esc(c.title)}</i>`, `#${c.id}${c.author ? ", " + esc(c.author) : ""}`);
const none = () => row("PAS sent", "None");
const chWords = (n: number, of: number) => (n === 0 ? "Not started" : n >= of ? `Finished, all ${of} chapters` : `Chapter ${n} of ${of} finished`);

function openReview(intent: string, title: string, rowsHtml: string, note: string, go: string, icon: string) {
  $("review-intent").textContent = intent;
  $("review-h").textContent = title;
  $("review-list").innerHTML = rowsHtml;
  $("review-note").textContent = note;
  $("review-go").innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg>${esc(go)}`;
  $<HTMLDialogElement>("review").showModal();
}
const argsOf = (p: Draft): [string, unknown[]] =>
  p.kind === "start" ? ["startClub", [p.title, p.author, p.chapters, BigInt(p.finishBy), p.name]]
    : p.kind === "place" ? ["setPlace", [BigInt(p.club.id), p.at, p.name]]
      : p.kind === "note" ? ["addNote", [BigInt(p.club.id), p.chapter, p.text]]
        : ["removeNote", [BigInt(p.club.id), BigInt(p.note.index)]];
const statusFor = (k: Pending["kind"]) => $(k === "start" ? "start-status" : k === "place" ? "mark-status" : "note-status");
const btnFor = (k: Pending["kind"]) => $(k === "start" ? "start-btn" : k === "place" ? "mark-btn" : "note-btn");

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
      openReview(intro("new club"), `Start a club for “${full.title}”`,
        fromRow() + contractRow() +
        row("Book", `<i>${esc(full.title)}</i>`, [full.author, `${full.chapters} chapter${full.chapters === 1 ? "" : "s"}`].filter(Boolean).map(esc).join(" · ")) +
        row("Finish by", full.finishBy ? esc(fmtDate(full.finishBy, true)) : "No date") +
        row("Your name", esc(full.name), "Your bookmark starts at the beginning") + none() + feeRow(dry),
        "Clubs and notes are public on Paseo: anyone with the link can read them. The book's details can't be changed later.", "Start the club", "plus");
    } else if (full.kind === "place") {
      const c = full.club;
      openReview(intro(full.joining ? "joining" : "bookmark"), full.joining ? "Join the club and save your place" : "Move your bookmark",
        clubRow(c) + fromRow() + contractRow() +
        (full.joining || full.name ? row("Name", esc(full.name)) : "") +
        row("Bookmark", esc(chWords(full.at, c.chapters)), full.joining ? "" : `Was: ${esc(chWords(full.from, c.chapters).toLowerCase())}`) + none() + feeRow(dry),
        "Your bookmark is public to the club. Notes up to it open for you, and notes past it stay folded. You can move it back any time.",
        full.joining ? "Join and save" : "Save my place", "mark");
    } else if (full.kind === "note") {
      openReview(intro("note"), `Leave a note on chapter ${full.chapter}`,
        clubRow(full.club) + fromRow() + contractRow() +
        row("Note", esc(full.text), "", "quote") + none() + feeRow(dry),
        "Everyone sees this once they've finished this chapter, and it's public on Paseo. You can remove it later, but Paseo's history keeps the text.",
        "Post note", "pen");
    } else {
      openReview(intro("removal"), "Remove your note",
        clubRow(full.club) + fromRow() + contractRow() +
        row("Note", esc(full.note.text), `Chapter ${full.note.chapter}, ${esc(fmtDate(full.note.at))}`, "quote") + none() + feeRow(dry),
        "The club stops seeing it. Paseo's history still holds the text.", "Remove note", "bin");
    }
  } catch (e) {
    status.className = "note err";
    status.textContent = (e as ContractError).message;
  }
}

$("review").addEventListener("close", () => {
  const d = $<HTMLDialogElement>("review");
  const go = d.returnValue === "go";
  d.returnValue = "";
  const p = pendingTx;
  pendingTx = null;
  if (go && p) void send(p);
  else if (p) btnFor(p.kind).focus();
});

async function send(p: Pending) {
  if (!me || !chain || busy) return;
  const st = statusFor(p.kind);
  busy = true; st.className = "note";
  renderBusy();
  try {
    if (!canSubmit) {
      st.textContent = "Allow Same Page to send transactions in the Polkadot app.";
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
      store("me", p.name);
      const id = await findNewClub(p.title);
      (["book-title", "book-author", "book-chapters", "book-finish"] as const).forEach((i) => { $<HTMLInputElement>(i).value = ""; });
      if (id) { toast(`Club started in block #${block}. Copy the invite link and send it round.`, 4600); location.hash = `#c=${id}`; }
      else { st.className = "note ok"; st.textContent = `Club started in block #${block}. It's at the top of Your clubs.`; renderStart(); void loadMine(); }
      return;
    }
    await reloadClub(p.club.id);
    const done = statusFor(p.kind);
    done.className = "note ok";
    if (p.kind === "place") {
      store("me", p.name || load("me"));
      markFor = null; renderClub();
      done.textContent = `Saved in block #${block}. ${p.at > p.from ? "New notes may have opened below." : ""}`.trim();
      celebrate();
      toast(p.at >= p.club.chapters ? "You've finished the book. Every note is open." : p.joining ? "You're in the club" : `Bookmark at chapter ${p.at}`);
    } else if (p.kind === "note") {
      $<HTMLTextAreaElement>("note-text").value = "";
      freshNote = (current?.notes.length ?? 1) - 1;
      renderClub();
      const d2 = statusFor("note"); d2.className = "note ok"; d2.textContent = `Posted in block #${block}.`;
      toast(`Note added to chapter ${p.chapter}`);
    } else {
      done.textContent = `Removed in block #${block}.`;
      toast("Note removed");
    }
    void loadMine();
  } catch (e) {
    busy = false;
    const err = e as Error & { nothingSent?: boolean };
    const what = p.kind === "start" ? "The club wasn't started" : p.kind === "place" ? "Your bookmark wasn't saved" : p.kind === "note" ? "Your note wasn't posted" : "The note wasn't removed";
    if (p.kind === "start") renderStart(); else renderClub();
    const s2 = statusFor(p.kind);
    s2.className = "note err";
    s2.textContent = `${what}: ${err.message}. ${err.nothingSent ? "Nothing was sent. " : ""}You can try again.`;
  }
}
/** The newest club this account started with this title (a transaction gives no return value back). */
async function findNewClub(title: string): Promise<number | null> {
  try {
    const rows = await fetchMine();
    return rows.find((r) => r.title === title)?.id ?? null;
  } catch { return null; }
}
function renderBusy() {
  document.querySelectorAll<HTMLButtonElement>("#start-btn, #mark-btn, #note-btn, .rm").forEach((b) => { b.disabled = true; });
}
function celebrate() {
  const m = document.querySelector(".mark");
  if (!m || reduceMotion()) return;
  m.classList.remove("saved"); void (m as HTMLElement).offsetWidth; m.classList.add("saved");
}

// ── Fields ──
function fieldState(input: HTMLElement, noteId: string, err: string | undefined, normal: string) {
  const note = $(noteId);
  note.textContent = err ?? normal;
  note.classList.toggle("err", !!err);
  input.setAttribute("aria-invalid", err ? "true" : "false");
}

// ── Start form ──
let startTried = false;
function readStart() {
  const title = clean($<HTMLInputElement>("book-title").value);
  const author = clean($<HTMLInputElement>("book-author").value);
  const ch = checkChapters($<HTMLInputElement>("book-chapters").value);
  const finishRaw = $<HTMLInputElement>("book-finish").value;
  const name = clean($<HTMLInputElement>("start-name").value);
  const errs = { title: checkTitle(title), author: checkAuthor(author), chapters: ch.err, finish: checkFinish(finishRaw, nowSec()), name: checkName(name) };
  return { title, author, chapters: ch.n ?? 0, finishBy: finishFromDate(finishRaw), name, errs };
}
function renderStart() {
  const r = readStart();
  const show = (k: keyof typeof r.errs) => (startTried ? r.errs[k] : k === "title" || k === "author" || k === "name" ? (r.errs[k] && byteLength(k === "title" ? r.title : k === "author" ? r.author : r.name) > 0 ? r.errs[k] : undefined) : undefined);
  fieldState($("book-title"), "book-title-note", show("title"), byteLength(r.title) > MAX_TITLE - 12 ? `${MAX_TITLE - byteLength(r.title)} characters left.` : "The book everyone is reading.");
  fieldState($("book-author"), "book-author-note", show("author"), byteLength(r.author) > MAX_AUTHOR - 10 ? `${MAX_AUTHOR - byteLength(r.author)} characters left.` : "");
  fieldState($("book-chapters"), "book-chapters-note", startTried ? r.errs.chapters : ($<HTMLInputElement>("book-chapters").value && r.errs.chapters) || undefined, "1 to 150");
  fieldState($("book-finish"), "book-finish-note", r.errs.finish, r.finishBy && !r.errs.finish && r.chapters
    ? paceWords(r.chapters, 0, r.finishBy, nowSec()).replace(/^.*?: /, "That's ").replace(/^That's (.*)\.$/, "That's $1.")
    : "Sets a daily pace.");
  fieldState($("start-name"), "start-name-note", show("name"), "Shown on your bookmark.");
  const btn = $<HTMLButtonElement>("start-btn");
  btn.disabled = busy || hostState === "looking";
  const st = $("start-status");
  if (!busy && !st.classList.contains("ok") && !st.classList.contains("err")) st.textContent = canWrite() || sample ? "" : cantWriteWords("start a club");
}
$("start").addEventListener("input", (e) => {
  const st = $("start-status");
  if (st.classList.contains("err") || st.classList.contains("ok")) { st.className = "note"; st.textContent = ""; }
  renderStart();
  void e;
});
$<HTMLInputElement>("book-finish").min = dateInput(nowSec() + 86400);
$("start").addEventListener("submit", (e) => {
  e.preventDefault();
  if (busy) return;
  startTried = true;
  const r = readStart();
  renderStart();
  const bad = (Object.keys(r.errs) as (keyof typeof r.errs)[]).find((k) => r.errs[k]);
  if (bad) { $({ title: "book-title", author: "book-author", chapters: "book-chapters", finish: "book-finish", name: "start-name" }[bad]).focus(); return; }
  if (!canWrite() || sample) { const st = $("start-status"); st.className = "note err"; st.textContent = cantWriteWords("start a club") || "Starting a club needs the Polkadot app."; return; }
  void review({ kind: "start", title: r.title, author: r.author, chapters: r.chapters, finishBy: r.finishBy, name: r.name });
});

// ── Your clubs ──
function renderMine() {
  const body = $("mine-body");
  if (hostState !== "ready") {
    body.innerHTML = `<p class="empty">${hostState === "looking" ? "Looking for the Polkadot app…" : "Clubs you join show up here when you open this page in the Polkadot app."}</p>`;
    return;
  }
  if (mineError) { body.innerHTML = `<p class="empty">Your clubs couldn't be loaded from Paseo. They'll show up when the connection is back.</p>`; return; }
  if (!mine) { body.innerHTML = `<div class="skel" aria-hidden="true"><span></span><span></span></div><p class="sr">Loading your clubs…</p>`; return; }
  if (!mine.length) { body.innerHTML = `<p class="empty">No clubs yet. Start one, or open an invite link from a friend.</p>`; return; }
  body.innerHTML = `<ul class="mine-list">${mine.map((r) => `<li><a href="#c=${r.id}"><span class="sw" aria-hidden="true"></span><span><span class="t">${esc(r.title)}</span><span class="a">${esc(r.author || "Author not given")} · ${r.readers} reader${r.readers === 1 ? "" : "s"}</span></span><span class="p">${r.myAt >= r.chapters ? "Finished" : `Ch. ${r.myAt} of ${r.chapters}`}${r.finishBy && r.myAt < r.chapters ? `<br />${daysLeft(r.finishBy, nowSec()) > 0 ? `${daysLeft(r.finishBy, nowSec())} days left` : "Date passed"}` : ""}</span></a></li>`).join("")}</ul>`;
}
async function loadMine() {
  if (hostState !== "ready") { renderMine(); return; }
  try { mine = await fetchMine(); mineError = false; } catch { mineError = true; }
  if (view === "home") renderMine();
}

// ── Club page ──
function renderBook(c: Club) {
  $("club-title").textContent = c.title;
  $("cloth-title").textContent = c.title;
  $("club-author").textContent = c.author ? `by ${c.author}` : "";
  $("club-author").hidden = !c.author;
  const now = clubNow();
  const facts = [`${c.chapters} chapter${c.chapters === 1 ? "" : "s"}`];
  if (c.finishBy) {
    const d = daysLeft(c.finishBy, now);
    facts.push(d > 1 ? `finish by ${fmtDate(c.finishBy, true)}, ${d} days left` : d === 1 ? "finish by today" : `finish date was ${fmtDate(c.finishBy, true)}`);
  }
  facts.push(`started ${fmtDate(c.startedAt, true)}`);
  $("club-facts").textContent = facts.join(" · ");
  $("share").hidden = sample;
  $("sample-tag").hidden = !sample;
}
function renderTrack(c: Club) {
  const now = clubNow();
  const you = meAddr();
  const ticks = c.chapters <= 30 ? `<span class="ticks" aria-hidden="true">${"<i></i>".repeat(c.chapters + 1)}</span>` : "";
  $("club-summary").textContent = summary(c);
  const safe = safeChapter(c);
  $("track").innerHTML = byPlace(c.readers).map((r) => {
    const st = standing(c, r.at, now);
    const pct = c.chapters ? (r.at / c.chapters) * 100 : 0;
    const label = r.at === 0 ? "Not started" : r.at >= c.chapters ? "Finished" : `Ch. ${r.at}`;
    const sub = r.at >= c.chapters ? `${agoWords(r.movedAt, now)}` : STANDING_WORDS[st] || agoWords(r.movedAt, now);
    return `<li class="${r.who === you ? "me" : ""} st-${st}" aria-label="${esc(r.name)}${r.who === you ? " (you)" : ""}: ${esc(chWords(r.at, c.chapters))}${STANDING_WORDS[st] && st !== "done" ? ", " + STANDING_WORDS[st].toLowerCase() : ""}">
      <span class="who" aria-hidden="true">${esc(r.name)}</span>
      <span class="lane" aria-hidden="true">${ticks}<span class="ribbon${r.at === 0 ? " zero" : ""}" style="--w:${pct.toFixed(2)}%;--c:var(--ribbon-${ribbonOf(c, r.who)})"></span></span>
      <span class="where" aria-hidden="true"><b>${label}</b><small>${esc(sub)}</small></span>
    </li>`;
  }).join("") + (c.readers.length > 1 && safe > 0 && safe < c.chapters ? `<li class="safe-row"><span></span><span class="safe">Safe to talk about with everyone: up to the end of chapter ${safe}.</span></li>` : "");
}
function noteHtml(c: Club, n: Note) {
  const name = c.readers.find((r) => r.who === n.who)?.name ?? shortAddr(n.who);
  const mineNote = n.who === meAddr();
  return `<article class="mnote${n.index === freshNote ? " fresh" : ""}" style="--c:var(--ribbon-${ribbonOf(c, n.who)})">
    <p>${esc(n.text)}</p>
    <footer><b>${esc(name)}${mineNote ? " (you)" : ""}</b><span>${esc(agoWords(n.at, clubNow()))}</span>${mineNote && canWrite() ? `<button class="btn link rm" type="button" data-rm="${n.index}" aria-label="Remove your note on chapter ${n.chapter}">Remove</button>` : ""}</footer>
  </article>`;
}
function renderNotes(c: Club) {
  const r = myReader();
  const myAt = r?.at ?? 0;
  const hidden = hideAll();
  $<HTMLInputElement>("hide-notes").checked = hidden;
  const groups = groupNotes(c.notes, myAt, peeked, false);
  const fl = $("fold-line");
  const folded = foldedCount(groups);
  if (hidden) {
    const n = groups.reduce((s, g) => s + g.notes.length, 0);
    fl.hidden = true;
    $("notes").innerHTML = `<div class="nothing"><p>Notes are hidden.</p>${n ? `${n} note${n === 1 ? " is" : "s are"} waiting. Untick “Hide all notes” to read the ones you've reached.` : "Nobody has left a note yet."}</div>`;
    return;
  }
  fl.hidden = !folded;
  fl.textContent = folded ? `${folded} note${folded === 1 ? " is" : "s are"} folded because ${folded === 1 ? "it's" : "they're"} past ${r ? "your bookmark" : "the start of the book"}.` : "";
  if (!groups.length) {
    $("notes").innerHTML = `<div class="nothing"><p>The margins are empty.</p>${myAt > 0 ? "Leave the first note on a chapter you've finished." : "Notes appear here as the club reads. Save your place to start leaving them."}</div>`;
    return;
  }
  $("notes").innerHTML = groups.map((g) => {
    const head = `<h3 class="ch-label" id="ch-${g.chapter}">Chapter ${g.chapter}<span class="sr">, </span><small>${g.notes.length} note${g.notes.length === 1 ? "" : "s"}</small></h3>`;
    if (!g.open) {
      const them = g.notes.length === 1 ? "it" : "them";
      const words = armed === g.chapter
        ? `Read ${them} anyway?<small>${g.notes.length === 1 ? "This note" : "These notes"} may spoil chapter ${g.chapter}. Press again to open ${them}.</small>`
        : `Folded: past your bookmark<small>Finish chapter ${g.chapter} to open ${them}, or press to read anyway</small>`;
      return `<section class="chapter" aria-labelledby="ch-${g.chapter}">${head}<div class="margin"><button class="folded${armed === g.chapter ? " armed" : ""}" type="button" aria-expanded="false" data-peek="${g.chapter}">
        <svg class="ic" aria-hidden="true"><use href="#i-fold"/></svg><span>${words}</span></button></div></section>`;
    }
    const peek = g.chapter > myAt ? `<button class="btn link" type="button" aria-expanded="true" data-unpeek="${g.chapter}">Fold again</button>` : "";
    return `<section class="chapter" aria-labelledby="ch-${g.chapter}">${head}<div class="margin">${peek ? `<p class="peeked">You opened this early. ${peek}</p>` : ""}${g.notes.map((n) => noteHtml(c, n)).join("")}</div></section>`;
  }).join("");
  freshNote = -1;
}
$("notes").addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const peek = t.closest<HTMLElement>("[data-peek]");
  if (peek && current) {
    const ch = Number(peek.dataset.peek);
    if (armed !== ch) { armed = ch; renderNotes(current); document.querySelector<HTMLElement>(`[data-peek="${ch}"]`)?.focus(); return; }
    armed = null; peeked.add(ch); renderNotes(current);
    document.querySelector<HTMLElement>(`[data-unpeek="${ch}"]`)?.focus();
    return;
  }
  const unpeek = t.closest<HTMLElement>("[data-unpeek]");
  if (!peek && armed !== null && current) { armed = null; renderNotes(current); }
  if (unpeek && current) { const ch = Number(unpeek.dataset.unpeek); peeked.delete(ch); renderNotes(current); document.querySelector<HTMLElement>(`[data-peek="${ch}"]`)?.focus(); return; }
  const rm = t.closest<HTMLElement>("[data-rm]");
  if (rm && current) {
    const n = current.notes.find((x) => x.index === Number(rm.dataset.rm));
    if (!n) return;
    if (sample) {
      n.gone = true; renderClub(); toast("Note removed. This is the sample, so only your screen changed.", 3600); return;
    }
    if (busy) return;
    void review({ kind: "remove", club: current, note: n });
  }
});
$("hide-notes").addEventListener("change", (e) => {
  if (!current) return;
  store(`hide:${sample ? "sample" : current.id}`, (e.target as HTMLInputElement).checked ? "1" : "");
  renderNotes(current);
});

// Bookmark control
function setMark(v: number, announceIt = false) {
  if (!current) return;
  markValue = clampChapter(v, current.chapters);
  const input = $<HTMLInputElement>("mark-input");
  if (document.activeElement !== input || announceIt) input.value = String(markValue);
  input.setAttribute("aria-valuenow", String(markValue));
  input.setAttribute("aria-valuetext", chWords(markValue, current.chapters));
  renderMark();
}
function renderMark() {
  const c = current;
  if (!c) return;
  const r = myReader();
  const joining = !r;
  const input = $<HTMLInputElement>("mark-input");
  input.setAttribute("aria-valuemax", String(c.chapters));
  $("mark-of").textContent = `of ${c.chapters}`;
  $<HTMLButtonElement>("mark-down").disabled = markValue <= 0;
  $<HTMLButtonElement>("mark-up").disabled = markValue >= c.chapters;
  $("join-field").hidden = !joining;
  const name = clean($<HTMLInputElement>("join-name").value);
  if (joining) fieldState($("join-name"), "join-name-note", name && checkName(name) ? checkName(name) : undefined, "Shown on your bookmark.");
  const changed = joining || markValue !== r!.at;
  $("pace").innerHTML = esc(paceWords(c.chapters, markValue, c.finishBy, clubNow()));
  const btn = $<HTMLButtonElement>("mark-btn");
  btn.querySelector("span")!.textContent = joining ? "Join and save my place" : `${changed ? "Save" : "Saved"}: ${markValue === 0 ? "not started" : markValue >= c.chapters ? "finished" : `chapter ${markValue}`}`;
  btn.disabled = busy || !changed || (!canWrite() && !sample);
  const st = $("mark-status");
  if (!busy && !st.classList.contains("ok") && !st.classList.contains("err")) st.textContent = canWrite() ? (joining ? "Joining adds your bookmark to the club." : "") : cantWriteWords();
}
$("mark-down").addEventListener("click", () => { setMark(markValue - 1, true); clearMarkStatus(); });
$("mark-up").addEventListener("click", () => { setMark(markValue + 1, true); clearMarkStatus(); });
const markInput = $<HTMLInputElement>("mark-input");
markInput.addEventListener("keydown", (e) => {
  if (!current) return;
  const k = e.key;
  const next = k === "ArrowUp" ? markValue + 1 : k === "ArrowDown" ? markValue - 1 : k === "PageUp" ? markValue + 5 : k === "PageDown" ? markValue - 5 : k === "Home" ? 0 : k === "End" ? current.chapters : null;
  if (next === null) return;
  e.preventDefault();
  setMark(next, true); clearMarkStatus();
});
markInput.addEventListener("input", () => {
  const digits = markInput.value.replace(/\D/g, "").slice(0, 3);
  if (digits !== markInput.value) markInput.value = digits;
  if (digits !== "") setMark(Number(digits));
  clearMarkStatus();
});
markInput.addEventListener("blur", () => { markInput.value = String(markValue); });
markInput.addEventListener("focus", () => markInput.select());
$("join-name").addEventListener("input", () => { clearMarkStatus(); renderMark(); });
function clearMarkStatus() { const st = $("mark-status"); if (st.classList.contains("ok") || st.classList.contains("err")) { st.className = "note"; st.textContent = ""; } }
$("mark-btn").addEventListener("click", () => {
  const c = current;
  if (!c || busy) return;
  const r = myReader();
  const name = r ? "" : clean($<HTMLInputElement>("join-name").value);
  if (!r) {
    const err = checkName(name);
    if (err) { fieldState($("join-name"), "join-name-note", err, ""); $("join-name").focus(); return; }
  }
  if (sample) {
    const you = c.readers.find((x) => x.who === SAMPLE_ME);
    const from = you?.at ?? 0;
    if (you) { you.at = markValue; you.movedAt = nowSec(); }
    markFor = null; renderClub();
    const st = $("mark-status"); st.className = "note ok"; st.textContent = "Saved on this screen only, because this is the sample.";
    celebrate();
    toast(markValue > from ? "Bookmark moved. Notes up to it are open." : "Bookmark moved");
    return;
  }
  if (!canWrite()) return;
  void review({ kind: "place", club: c, at: markValue, name, joining: !r, from: r?.at ?? 0 });
});

// Note form
function renderWrite() {
  const c = current;
  if (!c) return;
  const r = myReader();
  const at = r?.at ?? 0;
  const sel = $<HTMLSelectElement>("note-chapter");
  const keep = at !== selFor ? at : Number(sel.value) || at;
  selFor = at;
  sel.innerHTML = at ? Array.from({ length: at }, (_, i) => at - i).map((n) => `<option value="${n}"${n === Math.min(keep, at) ? " selected" : ""}>Chapter ${n}${n === at ? " (your bookmark)" : ""}</option>`).join("") : `<option value="">Finish chapter 1 first</option>`;
  sel.disabled = !at;
  const ta = $<HTMLTextAreaElement>("note-text");
  ta.disabled = !at;
  ta.placeholder = at ? "What stayed with you?" : "";
  $("note-label").textContent = at ? `Your note on chapter ${sel.value}` : "Your note";
  const text = cleanNote(ta.value);
  const left = MAX_NOTE - byteLength(text);
  const cnt = $("note-count");
  cnt.textContent = text ? (left >= 0 ? `${left} left` : `${-left} over`) : "";
  cnt.classList.toggle("over", left < 0);
  ta.setAttribute("aria-invalid", left < 0 ? "true" : "false");
  $("note-help").textContent = at ? "Only chapters you've finished, so you can't spoil anyone." : r ? "Move your bookmark past chapter 1 to leave notes." : "Save your place first, then leave notes on chapters you've finished.";
  const btn = $<HTMLButtonElement>("note-btn");
  btn.disabled = busy || !at || !text || left < 0 || (!canWrite() && !sample);
}
$("write").addEventListener("input", () => { const st = $("note-status"); if (st.classList.contains("ok") || st.classList.contains("err")) { st.className = "note"; st.textContent = ""; } renderWrite(); });
$("write").addEventListener("submit", (e) => {
  e.preventDefault();
  const c = current;
  if (!c || busy) return;
  const chapter = Number($<HTMLSelectElement>("note-chapter").value);
  const text = cleanNote($<HTMLTextAreaElement>("note-text").value);
  const err = checkNote(text);
  if (err || !chapter) { const st = $("note-status"); st.className = "note err"; st.textContent = err ?? "Pick a chapter."; return; }
  if (sample) {
    c.notes.push({ index: c.notes.length, who: SAMPLE_ME, chapter, at: nowSec(), gone: false, text });
    freshNote = c.notes.length - 1;
    $<HTMLTextAreaElement>("note-text").value = "";
    renderClub();
    const st = $("note-status"); st.className = "note ok"; st.textContent = "Added on this screen only, because this is the sample.";
    toast(`Note added to chapter ${chapter}`);
    return;
  }
  if (!canWrite()) return;
  void review({ kind: "note", club: c, chapter, text });
});

function renderClub() {
  const c = current;
  if (!c) return;
  const key = `${sample ? "s" : c.id}:${meAddr()}`;
  if (markFor !== key) { markFor = key; markValue = myReader()?.at ?? 0; const n = $<HTMLInputElement>("join-name"); if (!n.value) n.value = load("me"); }
  renderBook(c);
  renderTrack(c);
  renderNotes(c);
  setMark(markValue);
  renderWrite();
}

async function shareLink() {
  if (!current) return;
  const url = `${SITE_URL}#c=${current.id}`;
  try { await navigator.clipboard.writeText(url); toast("Invite link copied. Send it to everyone reading."); }
  catch { const n = $("share-note"); n.hidden = false; n.innerHTML = `Copy this link and send it to everyone reading: <span class="url">${esc(url)}</span>`; }
}
$("share").addEventListener("click", () => void shareLink());

async function reloadClub(id: number) {
  const before = current ? new Map(current.readers.map((r) => [r.who, r.at])) : null;
  const notesBefore = current?.notes.length ?? 0;
  try { current = await fetchClub(id); readAt = Date.now(); } catch { /* keep the last copy */ }
  if (before && current) {
    const moved = current.readers.find((r) => r.who !== meAddr() && before.has(r.who) && before.get(r.who) !== r.at);
    if (moved) $("announce").textContent = `${moved.name} moved to ${chWords(moved.at, current.chapters).toLowerCase()}.`;
    else if (current.notes.length > notesBefore) $("announce").textContent = "A new note was added.";
  }
  renderClub();
}

// ── Views and routing ──
function show(v: View) {
  view = v;
  for (const id of ["home", "club", "loading", "missing"] as const) $(id).hidden = id !== v;
}
function missing(h: string, p: string) {
  $("missing-h").textContent = h;
  $("missing-p").textContent = p;
  show("missing");
}
async function openClub(id: number) {
  sample = false;
  if (hostState === "looking") { $("loading-text").textContent = "Looking for the Polkadot app…"; show("loading"); return; }
  if (hostState === "browser") { missing("This club opens in the Polkadot app", "Clubs live on Paseo, and this page can only reach Paseo from inside the Polkadot app. Open the same link there. Meanwhile you can try the sample club."); return; }
  if (!chain) { missing("Couldn't reach Paseo", "The club can't load right now. Check your connection and open the link again."); return; }
  if (current?.id !== id) { $("loading-text").textContent = "Opening the club from Paseo…"; show("loading"); }
  try {
    const c = await fetchClub(id);
    if (clubIdFromHash(location.hash) !== id) return;
    if (current?.id !== id) { peeked = new Set(); markFor = null; }
    current = c; readAt = Date.now();
    show("club");
    renderClub();
  } catch (e) {
    const err = e as ContractError;
    if (err.code === "NoSuchClub") missing("There's no club at this link", "The link may be cut short, or the club number is wrong. Ask whoever sent it for the full link.");
    else missing("Couldn't open the club", `${err.message} Open the link again in a moment.`);
  }
}
function route() {
  const h = location.hash;
  if (h === "#sample") {
    if (!sample || !current) { current = sampleClub(nowSec()); peeked = new Set(); markFor = null; }
    sample = true; readAt = Date.now();
    show("club"); renderClub();
    return;
  }
  const id = clubIdFromHash(h);
  if (id) { void openClub(id); return; }
  sample = false;
  current = null;
  show("home"); renderStart(); renderMine();
}
window.addEventListener("hashchange", () => { route(); $("stage").focus({ preventScroll: true }); window.scrollTo({ top: 0 }); });

// Keep the club fresh while it's open.
setInterval(() => {
  if (document.hidden || busy || sample || view !== "club" || !current || $<HTMLDialogElement>("review").open) return;
  const active = document.activeElement;
  if (active && (document.querySelector(".club-rail")!.contains(active))) return;
  void reloadClub(current.id);
}, 30000);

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
  if (view === "club") { markFor = null; renderClub(); }
}
async function connectHost() {
  // The transaction permission is asked right before the first signature, never on load.
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: "same-page", hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: "same-page", requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 }),
  });
  const res = await manager.connect();
  if (!res.ok) {
    hostState = "browser";
    setChip("off", "In a browser · open in the Polkadot app to save");
    if (!sample) route(); else rerender();
    return;
  }
  hostState = "no-account";
  setChip("off", "Polkadot app · sign in to save");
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

// ── Start ──
const nameInput = $<HTMLInputElement>("start-name");
if (!nameInput.value) nameInput.value = load("me");
void MAX_NAME;
route();
connectHost().catch((e) => {
  hostState = "error";
  setChip("err", `Polkadot app connection failed: ${(e as Error).message}`);
  if (!sample) route(); else rerender();
});

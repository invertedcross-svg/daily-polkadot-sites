import "@fontsource/zilla-slab/latin-500.css";
import "@fontsource/zilla-slab/latin-700.css";
import "@fontsource/libre-franklin/latin-400.css";
import "@fontsource/libre-franklin/latin-500.css";
import "@fontsource/libre-franklin/latin-600.css";
import "./style.css";
import { SignerManager, HostProvider, DevProvider, type SignerAccount } from "@parity/product-sdk-signer";
import { requestPermission } from "@parity/product-sdk-host";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { submitAndWatch } from "@parity/product-sdk-tx";
import { ss58ToH160 } from "@parity/product-sdk-address";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi, type Hex } from "viem";
import site from "../site.json";
import artifact from "../contracts/build/WhoHasIt.json";
import book from "../contracts/deployments.json";
import {
  type Thing, type Shelf, type Filter, ZERO, LOAN_DAYS, ERROR_WORDS, FILTERS, SAMPLE_ME,
  stateOf, checkShelfName, checkThingName, checkNote, checkPerson, clean, shelfIdFromHash, fmtDay, stampDay,
  dueWords, sinceWords, dueAfter, possessive, visible, counts, loans, summary, shortAddr, sampleShelf, byteLength,
  MAX_PERSON, MAX_SHELF_NAME, MAX_THING_NAME, MAX_NOTE,
} from "./shelf";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ABI = artifact.abi as Abi;
const CONTRACT = (book.contracts as Record<string, { address: string }>).WhoHasIt.address as Hex;
/** Who reads when nobody is signed in: the public dev account, for dry runs only. */
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const PLANCK = 10n ** 10n;
const SITE_URL = `https://${site.name.replace(/\.paseo$/, "")}.paseo.li/`;
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
const KEY = "who-has-it:";
const load = (k: string) => { try { return localStorage.getItem(KEY + k) ?? ""; } catch { return ""; } };
const store = (k: string, v: string) => { try { localStorage.setItem(KEY + k, v); } catch { /* storage off */ } };
type Seen = { id: number; name: string };
const seenList = (): Seen[] => { try { const v = JSON.parse(load("seen") || "[]") as Seen[]; return Array.isArray(v) ? v.slice(0, 12) : []; } catch { return []; } };
const remember = (id: number, name: string) => store("seen", JSON.stringify([{ id, name }, ...seenList().filter((s) => s.id !== id)].slice(0, 12)));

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

type RawThing = { id: number; owner: string; ownerName: string; name: string; note: string; addedAt: bigint; holder: string; holderName: string; since: bigint; due: bigint; loans: number; removed: boolean; lastHolderName: string; lastBack: bigint };
async function fetchShelf(id: number): Promise<Shelf> {
  const [name, starterName, startedAt, count, nowTs, yourName] =
    await read<[string, string, bigint, number, bigint, string]>("getShelf", [BigInt(id), myH160 ?? ZERO]);
  const things: Thing[] = [];
  for (let from = 1; from <= count; from += 50) {
    const page = await read<readonly RawThing[]>("getThings", [BigInt(id), from, 50]);
    for (const t of page) {
      things.push({
        id: t.id, owner: t.owner.toLowerCase(), ownerName: t.ownerName, name: t.name, note: t.note, addedAt: Number(t.addedAt),
        holder: t.holder.toLowerCase(), holderName: t.holderName, since: Number(t.since), due: Number(t.due), loans: t.loans,
        removed: t.removed, lastHolderName: t.lastHolderName, lastBack: Number(t.lastBack),
      });
    }
    if (!page.length) break;
  }
  return { id, name, starterName, startedAt: Number(startedAt), count, now: Number(nowTs), yourName, things };
}
type RawRow = { id: bigint; name: string; things: number; out: number; overdue: number; withMe: number; mineOut: number };
interface Row { id: number; name: string; things: number; out: number; overdue: number; withMe: number; mineOut: number }
async function fetchMine(): Promise<Row[]> {
  if (!myH160) return [];
  const [rows] = await read<[readonly RawRow[], bigint]>("shelvesOf", [myH160]);
  return rows.map((r) => ({ ...r, id: Number(r.id) }));
}

// ── State ──
type View = "home" | "shelf" | "loading" | "missing";
let view: View = "home";
let current: Shelf | null = null;
let sample = false;
let readAt = 0;
let filter: Filter = "all";
let checkoutFor: number | null = null;
let loanDays = Number(load("days")) || 7;
if (!LOAN_DAYS.some((d) => d.days === loanDays)) loanDays = 7;
let freshId: number | null = null;
let mine: Row[] | null = null;
let mineError = false;

const meAddr = () => (sample ? SAMPLE_ME : myH160);
const shelfNow = () => (current ? current.now + Math.floor((Date.now() - readAt) / 1000) : Math.floor(Date.now() / 1000));
const canWrite = () => sample || (hostState === "ready" && !!chain && !!me);
const nameKnown = () => !!current?.yourName;
const who = (addr: string, name: string) => (addr === meAddr() ? "you" : name || shortAddr(addr));
const Who = (addr: string, name: string) => { const w = who(addr, name); return w === "you" ? "You" : w; };

// ── Review sheet ──
type Pending =
  | { kind: "start"; name: string; person: string; dry: DryRun }
  | { kind: "add"; shelf: Shelf; name: string; note: string; person: string; dry: DryRun }
  | { kind: "out"; shelf: Shelf; thing: Thing; days: number; person: string; dry: DryRun }
  | { kind: "in"; shelf: Shelf; thing: Thing; dry: DryRun }
  | { kind: "remove"; shelf: Shelf; thing: Thing; dry: DryRun };
let pendingTx: Pending | null = null;
type Draft = Pending extends infer P ? (P extends Pending ? Omit<P, "dry"> : never) : never;

const fmtPas = (v: bigint, digits = 4) => {
  const whole = v / PLANCK;
  const frac = (v % PLANCK).toString().padStart(10, "0").slice(0, digits).replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""} PAS`;
};
const row = (k: string, v: string, sub = "") => `<div><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ""}</dd></div>`;
const feeRow = (dry: DryRun) => row("Fees", "A small network fee in PAS, shown when you approve",
  dry.deposit > 0n ? `Plus a storage deposit of up to ${esc(fmtPas((dry.deposit * 13n) / 10n))} for keeping this on Paseo` : "");
const contractRow = () => row("Contract", `Who Has It shelf contract ${esc(shortAddr(CONTRACT))}`);
const fromRow = () => row("From", `Your account ${esc(shortAddr(me!.address, 6))}`, "product account");
const shelfRow = (s: Shelf) => row("Shelf", esc(s.name), `#${s.id}, started by ${esc(s.starterName || "a neighbour")}`);
const none = () => row("PAS sent", "None");

function openReview(intent: string, title: string, rows: string, note: string, go: string, icon: string) {
  $("review-intent").textContent = intent;
  $("review-h").textContent = title;
  $("review-list").innerHTML = rows;
  $("review-note").textContent = note;
  $("review-go").innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg>${esc(go)}`;
  $<HTMLDialogElement>("review").showModal();
}
const argsOf = (p: Pending): [string, unknown[]] =>
  p.kind === "start" ? ["startShelf", [p.name, p.person]]
    : p.kind === "add" ? ["addThing", [BigInt(p.shelf.id), p.name, p.note, p.person]]
      : p.kind === "out" ? ["checkOut", [BigInt(p.shelf.id), p.thing.id, p.days, p.person]]
        : p.kind === "in" ? ["checkIn", [BigInt(p.shelf.id), p.thing.id]]
          : ["removeThing", [BigInt(p.shelf.id), p.thing.id]];

/** Dry-runs a write and opens its review sheet, or shows the plain reason it would fail. */
async function review(p: Draft, status: HTMLElement) {
  status.className = "note"; status.textContent = "Checking with Paseo…";
  try {
    const [fn, args] = argsOf({ ...p, dry: undefined } as unknown as Pending);
    const dry = await dryRun(fn, args);
    const full = { ...p, dry } as Pending;
    pendingTx = full;
    status.textContent = "";
    const intro = (what: string) => `Review ${what} · Paseo Asset Hub`;
    if (full.kind === "start") {
      openReview(intro("new shelf"), `Start “${full.name}”`,
        fromRow() + contractRow() + row("Does", `Starts a shelf named “${esc(full.name)}”`, `You join it as “${esc(full.person)}” and get a link to share`) + none() + feeRow(dry),
        "Shelves are public on Paseo: anyone with the link can see them. The name can't be changed later.", "Start the shelf", "plus");
    } else if (full.kind === "add") {
      openReview(intro("new thing"), `Add “${full.name}”`,
        shelfRow(full.shelf) + fromRow() + contractRow() +
        row("Does", `Puts “${esc(full.name)}” on the shelf as yours`, full.note ? `Note: ${esc(full.note)}` : "No note") +
        (full.person ? row("Your name", esc(full.person), "Shown on this shelf") : "") + none() + feeRow(dry),
        "It's public on Paseo. You can take it off the shelf later whenever it's back with you.", "Add it", "plus");
    } else if (full.kind === "out") {
      const due = dueAfter(shelfNow(), full.days);
      openReview(intro("check-out"), `Check out ${possessive(full.thing.ownerName)} ${full.thing.name.toLowerCase() === full.thing.name ? full.thing.name : full.thing.name}`,
        shelfRow(full.shelf) + fromRow() + contractRow() +
        row("Does", `Records that you have ${esc(possessive(full.thing.ownerName))} ${esc(full.thing.name)}`, `Due back ${esc(fmtDay(due))}, in ${esc(LOAN_DAYS.find((d) => d.days === full.days)?.label ?? full.days + " days")}`) +
        (full.person ? row("Your name", esc(full.person), "Shown on the card while you have it") : "") + none() + feeRow(dry),
        `This is public on Paseo. You or ${full.thing.ownerName || "the owner"} can check it back in when it's returned.`, "Check it out", "out");
    } else if (full.kind === "in") {
      const mineThing = full.thing.owner === myH160;
      const holder = full.thing.holderName || "the borrower";
      openReview(intro("check-in"), mineThing ? `${full.thing.name} is back` : `Give back ${full.thing.name}`,
        shelfRow(full.shelf) + fromRow() + contractRow() +
        row("Does", mineThing ? `Marks your ${esc(full.thing.name)} as back from ${esc(holder)}` : `Marks ${esc(possessive(full.thing.ownerName))} ${esc(full.thing.name)} as returned by you`, "It goes back on the shelf for anyone to borrow") + none() + feeRow(dry),
        mineThing ? "Only check it in once you have it back. This is public on Paseo." : `Check it in once ${full.thing.ownerName || "the owner"} has it back. This is public on Paseo.`,
        mineThing ? "It's back" : "I gave it back", "in");
    } else {
      openReview(intro("removal"), `Take ${full.thing.name} off the shelf`,
        shelfRow(full.shelf) + fromRow() + contractRow() + row("Does", `Takes your ${esc(full.thing.name)} off the shelf for good`, "Nobody can check it out after this") + none() + feeRow(dry),
        "This can't be undone. To lend it again later, add it as a new thing.", "Take it off", "trash");
    }
  } catch (e) {
    const err = e as ContractError;
    status.className = "note err";
    status.textContent = `${err.message}`;
    if (current && !sample && (err.code === "AlreadyOut" || err.code === "NotOut" || err.code === "ThingRemoved")) void reloadShelf(current.id);
  }
}

$("review").addEventListener("close", () => {
  const d = $<HTMLDialogElement>("review");
  const go = d.returnValue === "go";
  d.returnValue = "";
  const p = pendingTx;
  pendingTx = null;
  if (go && p) void send(p);
  else focusFor(p);
});
function focusFor(p: Pending | null) {
  if (!p) return;
  const id = p.kind === "start" ? "start-btn" : p.kind === "add" ? "add-btn" : null;
  if (id) { $(id).focus(); return; }
  const t = (p as { thing?: Thing }).thing;
  if (t) document.querySelector<HTMLElement>(`[data-card="${t.id}"] .card-actions .btn, [data-card="${t.id}"] .co-go`)?.focus();
}
const statusFor = (p: Pending) =>
  p.kind === "start" ? $("start-status") : p.kind === "add" ? $("add-status") : (document.querySelector<HTMLElement>(`[data-card="${(p as { thing: Thing }).thing.id}"] .card-status-note`) ?? $("add-status"));

async function send(p: Pending) {
  if (!me || !chain || busy) return;
  let st = statusFor(p);
  busy = true; st.className = "note";
  renderBusy();
  try {
    if (!canSubmit) {
      st.textContent = "Allow Who Has It to send transactions in the Polkadot app.";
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
      store("me", p.person);
      let id: number | null = null;
      try { mine = await fetchMine(); id = mine[0]?.id ?? null; } catch { /* below */ }
      $<HTMLInputElement>("shelf-name").value = "";
      if (id) { toast(`Shelf started in block #${block}. Copy the invite link to share it.`, 4200); location.hash = `#s=${id}`; }
      else { st.className = "note ok"; st.textContent = `Shelf started in block #${block}. It's under Your shelves.`; renderStart(); void loadMine(); }
      return;
    }
    if (p.kind === "add") {
      if (p.person) store("me", p.person);
      $<HTMLInputElement>("thing-name").value = ""; $<HTMLTextAreaElement>("thing-note").value = "";
      addErrors = false;
    }
    if (p.kind === "out") { if (p.person) store("me", p.person); checkoutFor = null; }
    await reloadShelf(p.shelf.id);
    const t = p.kind === "add" ? current?.things[current.things.length - 1] : (p as { thing: Thing }).thing;
    if (t) freshId = t.id;
    renderShelf();
    st = statusFor(p);
    st.className = "note ok";
    st.textContent =
      p.kind === "add" ? `Added “${p.name}” in block #${block}.`
        : p.kind === "out" ? `It's yours until ${fmtDay(dueAfter(shelfNow(), p.days))}. Recorded in block #${block}.`
          : p.kind === "in" ? `Checked in, block #${block}.`
            : `Taken off the shelf in block #${block}.`;
    if (p.kind !== "add") toast(p.kind === "out" ? `Checked out ${p.thing.name}` : p.kind === "in" ? `${p.thing.name} is back on the shelf` : `${p.thing.name} is off the shelf`);
    void loadMine();
  } catch (e) {
    busy = false;
    const err = e as Error & { nothingSent?: boolean };
    const what = p.kind === "start" ? "The shelf wasn't started" : p.kind === "add" ? "It wasn't added" : p.kind === "out" ? "It wasn't checked out" : p.kind === "in" ? "It wasn't checked in" : "It wasn't taken off";
    if (p.kind === "start") renderStart(); else renderShelf();
    st = statusFor(p);
    st.className = "note err";
    st.textContent = `${what}: ${err.message}. ${err.nothingSent ? "Nothing was sent. " : ""}You can try again.`;
  }
}
function renderBusy() {
  document.querySelectorAll<HTMLButtonElement>("#start-btn, #add-btn, .card-actions .btn, .co-go").forEach((b) => { b.disabled = true; });
}

// ── Start form ──
let startErrors = false;
function fieldState(input: HTMLInputElement | HTMLTextAreaElement, noteId: string, err: string | undefined, normal: string) {
  const note = $(noteId);
  note.textContent = err ?? normal;
  note.classList.toggle("err", !!err);
  input.setAttribute("aria-invalid", err ? "true" : "false");
}
function renderStart() {
  const sn = $<HTMLInputElement>("shelf-name"), pn = $<HTMLInputElement>("start-me");
  const over = (v: string, max: number) => byteLength(clean(v)) > max;
  fieldState(sn, "shelf-name-note", startErrors || over(sn.value, MAX_SHELF_NAME) ? checkShelfName(sn.value) : undefined, "Everyone with the link sees this.");
  fieldState(pn, "start-me-note", startErrors || over(pn.value, MAX_PERSON) ? checkPerson(pn.value) : undefined, "Neighbours see it on the things you lend.");
  if (busy) return;
  const st = $("start-status");
  $<HTMLButtonElement>("start-btn").disabled = !canWrite() || sample;
  st.className = "note";
  if (hostState === "looking") st.textContent = "";
  else if (hostState === "browser") st.textContent = "Starting a shelf needs the Polkadot app. Open this page there, or look around the sample shelf.";
  else if (hostState === "no-account") st.textContent = "Use Sign in with Polkadot at the top right of the page to start a shelf.";
  else if (hostState === "error") st.textContent = "Couldn't reach Paseo right now. Try again in a moment.";
  else if (free === 0n) st.textContent = "Your account has no PAS for the network fee yet. Add some test PAS, then start.";
  else st.textContent = "You'll get a link to send to your neighbours.";
}
$("start").addEventListener("input", renderStart);
$("start").addEventListener("submit", (e) => {
  e.preventDefault();
  startErrors = true;
  renderStart();
  const sn = $<HTMLInputElement>("shelf-name"), pn = $<HTMLInputElement>("start-me");
  if (checkShelfName(sn.value)) { sn.focus(); return; }
  if (checkPerson(pn.value)) { pn.focus(); return; }
  if (!canWrite() || busy) return;
  void review({ kind: "start", name: clean(sn.value), person: clean(pn.value) }, $("start-status"));
});

// ── Your shelves ──
function renderMine() {
  const box = $("mine-list");
  const seen = seenList().filter((s) => !mine?.some((m) => m.id === s.id));
  const rowsHtml = (mine ?? []).map((r) => {
    const bits = [`${r.things} ${r.things === 1 ? "thing" : "things"}`];
    if (r.withMe) bits.push(`${r.withMe} with you`);
    if (r.mineOut) bits.push(`${r.mineOut} of yours lent`);
    const tag = r.overdue ? `<span class="tag late">${r.overdue} late</span>` : r.withMe ? `<span class="tag violet">You have ${r.withMe}</span>` : "";
    return `<li><a class="mine-row" href="#s=${r.id}"><span class="mr-name">${esc(r.name)}</span><span class="mr-sub">${esc(bits.join(" · "))}</span>${tag}</a></li>`;
  }).concat(seen.map((s) => `<li><a class="mine-row" href="#s=${s.id}"><span class="mr-name">${esc(s.name)}</span><span class="mr-sub">Opened on this device</span></a></li>`));
  if (rowsHtml.length) { box.innerHTML = `<ul class="mine-list">${rowsHtml.join("")}</ul>`; return; }
  const msg = hostState === "looking" ? "Looking for your shelves…"
    : hostState === "browser" ? "Your shelves show here when you open this page in the Polkadot app."
      : hostState === "no-account" ? "Sign in with Polkadot to see the shelves you're on."
        : mineError ? "Couldn't load your shelves just now."
          : mine === null ? "Looking for your shelves…"
            : "None yet. Start one, or open a link a neighbour sent you.";
  box.innerHTML = `<p class="muted small">${esc(msg)}</p>`;
}
async function loadMine() {
  if (!myH160 || !chain) { renderMine(); return; }
  try { mine = await fetchMine(); mineError = false; } catch { mineError = true; }
  if (view === "home") renderMine();
}

// ── Shelf ──
function renderFilters() {
  const s = current!;
  const now = shelfNow();
  const c = counts(s.things, now, meAddr());
  const n: Record<Filter, number> = { all: c.things, shelf: c.shelf, out: c.out, mine: c.mine };
  const opts = FILTERS.filter((f) => f.id !== "mine" || meAddr());
  $("filters").innerHTML = opts.map((f) =>
    `<button type="button" role="radio" class="filter" data-filter="${f.id}" aria-checked="${filter === f.id}" tabindex="${filter === f.id ? 0 : -1}">${esc(f.label)}<span class="count">${n[f.id]}</span></button>`).join("");
}
function stampFor(t: Thing, now: number): string {
  const s = stateOf(t, now);
  if (s === "shelf") return `<span class="stamp green">On the shelf</span>`;
  const holder = who(t.holder, t.holderName);
  if (s === "late") return `<span class="stamp red">Late · with ${esc(holder)}</span>`;
  return `<span class="stamp violet">With ${esc(holder)} · due ${esc(stampDay(t.due))}</span>`;
}
function statusLine(t: Thing, now: number): string {
  const s = stateOf(t, now);
  const mineThing = t.owner === meAddr();
  if (s === "shelf") return mineThing ? "Yours to lend. Neighbours can check it out." : "Free to borrow.";
  const holder = Who(t.holder, t.holderName);
  return `${holder} ${holder === "You" ? "have" : "has"} it ${sinceWords(t.since, now)}. ${dueWords(t, now)}.`;
}
function metaLine(t: Thing): string {
  const bits: string[] = [];
  if (t.loans) bits.push(`Lent ${t.loans === 1 ? "once" : t.loans + " times"}`);
  else bits.push("Not lent yet");
  if (t.lastBack && t.lastHolderName) bits.push(`back from ${who("", t.lastHolderName) === "you" ? "you" : t.lastHolderName} on ${fmtDay(t.lastBack, false)}`);
  return bits.join(" · ");
}
function actionsFor(t: Thing, now: number): string {
  const s = stateOf(t, now);
  const meA = meAddr();
  const dis = !canWrite() || busy ? " disabled" : "";
  if (s === "shelf") {
    if (t.owner === meA) return `<button class="btn quiet small" type="button" data-act="remove" data-id="${t.id}"${dis}><svg class="ic" aria-hidden="true"><use href="#i-trash"/></svg>Take off the shelf</button>`;
    return `<button class="btn primary" type="button" data-act="checkout" data-id="${t.id}" aria-expanded="${checkoutFor === t.id}"${dis}><svg class="ic" aria-hidden="true"><use href="#i-out"/></svg>Check it out</button>`;
  }
  if (t.holder === meA) return `<button class="btn primary" type="button" data-act="in" data-id="${t.id}"${dis}><svg class="ic" aria-hidden="true"><use href="#i-in"/></svg>I gave it back</button>`;
  if (t.owner === meA) return `<button class="btn ghost" type="button" data-act="in" data-id="${t.id}"${dis}><svg class="ic" aria-hidden="true"><use href="#i-in"/></svg>It's back</button>`;
  return `<p class="muted small">Ask ${esc(t.holderName || "the borrower")} or ${esc(t.ownerName || "the owner")} when it's free.</p>`;
}
function checkoutPanel(t: Thing): string {
  const now = shelfNow();
  const ask = !nameKnown();
  const saved = load("me");
  return `<div class="checkout" id="co-${t.id}">
    <fieldset class="field">
      <legend class="label">How long will you keep it?</legend>
      <div class="chips">${LOAN_DAYS.map((d) => `<button type="button" class="chip-btn" data-days="${d.days}" aria-pressed="${loanDays === d.days}">${esc(d.label)}<small>${esc(fmtDay(dueAfter(now, d.days)))}</small></button>`).join("")}</div>
    </fieldset>
    ${ask ? `<div class="field"><label class="label" for="co-me-${t.id}">Your name</label><input id="co-me-${t.id}" class="co-me" type="text" maxlength="24" placeholder="Ben" autocomplete="nickname" value="${esc(saved)}" aria-describedby="co-me-note-${t.id}" /><p class="field-note" id="co-me-note-${t.id}">${esc(t.ownerName || "The owner")} sees it on the card.</p></div>` : ""}
    <div class="co-actions"><button type="button" class="btn ghost" data-act="cancel" data-id="${t.id}">Cancel</button><button type="button" class="btn primary co-go" data-act="review-out" data-id="${t.id}"${!canWrite() || busy ? " disabled" : ""}>Review</button></div>
  </div>`;
}
function cardHtml(t: Thing, now: number): string {
  const s = stateOf(t, now);
  const owner = t.owner === meAddr() ? "Yours" : possessive(t.ownerName);
  return `<li class="card is-${s}${freshId === t.id ? " fresh" : ""}" data-card="${t.id}">
    <article aria-labelledby="t-${t.id}">
      <div class="card-head"><h3 class="card-title" id="t-${t.id}">${esc(t.name)}</h3><span class="owner">${esc(owner)}</span></div>
      <div class="card-body">
        ${t.note ? `<p class="card-note">${esc(t.note)}</p>` : ""}
        <div class="card-stamp">${stampFor(t, now)}</div>
        <p class="card-status">${esc(statusLine(t, now))}</p>
        <p class="card-meta">${esc(metaLine(t))}</p>
      </div>
      <div class="card-actions">${actionsFor(t, now)}</div>
      ${checkoutFor === t.id ? checkoutPanel(t) : ""}
      <p class="note card-status-note" aria-live="polite"></p>
    </article>
  </li>`;
}
function renderLedger() {
  const s = current!;
  const now = shelfNow();
  const list = loans(s.things, now);
  $("ledger").innerHTML = list.length
    ? list.map((t) => {
      const late = stateOf(t, now) === "late";
      return `<li class="${late ? "late" : ""}"><a href="#" data-goto="${t.id}"><span class="lg-thing">${esc(t.name)}</span><span class="lg-who">${esc(Who(t.holder, t.holderName))}</span><span class="lg-due">${late ? `<svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>` : ""}${esc(late ? dueWords(t, now) : "Due " + fmtDay(t.due))}</span></a></li>`;
    }).join("")
    : `<li class="ledger-empty">${s.things.some((t) => !t.removed) ? "Everything is on the shelf." : "Nothing is lent out yet."}</li>`;
}
function renderEmpty(shown: Thing[]) {
  const e = $("empty");
  const s = current!;
  const any = s.things.some((t) => !t.removed);
  e.hidden = shown.length > 0;
  if (shown.length) return;
  e.innerHTML = !any
    ? `<svg class="ic big" aria-hidden="true"><use href="#i-card"/></svg><h3 class="h3">The shelf is empty</h3><p class="muted">Add the first thing you're happy to lend, then copy the invite link for your neighbours.</p><a class="btn primary" href="#add-h"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>Add the first thing</a>`
    : `<p class="muted">${filter === "shelf" ? "Everything is lent out right now." : filter === "out" ? "Nothing is lent out. Everything is on the shelf." : "Nothing here is yours or with you."}</p>`;
}
function renderAdd() {
  const ask = !nameKnown();
  $("add-me-field").hidden = !ask;
  if (ask && !$<HTMLInputElement>("add-me").value) $<HTMLInputElement>("add-me").value = load("me");
  const tn = $<HTMLInputElement>("thing-name"), nt = $<HTMLTextAreaElement>("thing-note"), pn = $<HTMLInputElement>("add-me");
  const over = (v: string, max: number) => byteLength(clean(v)) > max;
  fieldState(tn, "thing-name-note", addErrors || over(tn.value, MAX_THING_NAME) ? checkThingName(tn.value) : undefined, "A short name neighbours will recognise.");
  fieldState(nt, "thing-note-note", checkNote(nt.value), `${Math.max(0, MAX_NOTE - byteLength(clean(nt.value)))} letters left.`);
  if (ask) fieldState(pn, "add-me-note", addErrors || over(pn.value, MAX_PERSON) ? checkPerson(pn.value) : undefined, "Shown on the things you lend.");
  if (busy) return;
  $<HTMLButtonElement>("add-btn").disabled = !canWrite();
  const st = $("add-status");
  if (st.classList.contains("ok") || st.classList.contains("err")) return;
  st.className = "note";
  st.textContent = sample ? "On the sample shelf this only changes your screen."
    : hostState === "no-account" ? "Use Sign in with Polkadot at the top right to add things."
      : hostState === "ready" && free === 0n ? "Your account has no PAS for the network fee yet." : "";
}
let addErrors = false;
$("add").addEventListener("input", () => { const st = $("add-status"); st.className = "note"; renderAdd(); });
$("add").addEventListener("submit", (e) => {
  e.preventDefault();
  addErrors = true;
  renderAdd();
  const tn = $<HTMLInputElement>("thing-name"), nt = $<HTMLTextAreaElement>("thing-note"), pn = $<HTMLInputElement>("add-me");
  if (checkThingName(tn.value)) { tn.focus(); return; }
  if (checkNote(nt.value)) { nt.focus(); return; }
  const person = nameKnown() ? "" : clean(pn.value);
  if (!nameKnown() && checkPerson(pn.value)) { pn.focus(); return; }
  if (!current || !canWrite() || busy) return;
  if (sample) {
    const t: Thing = { id: current.things.length + 1, owner: SAMPLE_ME, ownerName: "You", name: clean(tn.value), note: clean(nt.value), addedAt: shelfNow(), holder: ZERO, holderName: "", since: 0, due: 0, loans: 0, removed: false, lastHolderName: "", lastBack: 0 };
    current.things.push(t);
    tn.value = ""; nt.value = ""; addErrors = false; freshId = t.id; filter = "all";
    renderShelf();
    const st = $("add-status"); st.className = "note ok"; st.textContent = `Added “${t.name}” to the sample. Nothing was sent.`;
    return;
  }
  void review({ kind: "add", shelf: current, name: clean(tn.value), note: clean(nt.value), person }, $("add-status"));
});

function renderShelf() {
  const s = current;
  if (!s) return;
  const now = shelfNow();
  const c = counts(s.things, now, meAddr());
  $("shelf-eyebrow").textContent = sample ? "Sample shelf" : `Shelf #${s.id} · started by ${s.starterName || "a neighbour"} on ${fmtDay(s.startedAt, false)}`;
  $("shelf-h").textContent = s.name;
  $("shelf-summary").innerHTML = esc(summary({ ...c, late: 0 })) + (c.late ? ` <span class="tag late">${c.late} late</span>` : "");
  $("sample-note").hidden = !sample;
  $("share").hidden = sample;
  renderFilters();
  const shown = visible(s.things, filter, now, meAddr());
  $("cards").innerHTML = shown.map((t) => cardHtml(t, now)).join("");
  renderEmpty(shown);
  renderLedger();
  renderAdd();
  if (freshId !== null) {
    const id = freshId; freshId = null;
    const el = document.querySelector<HTMLElement>(`[data-card="${id}"]`);
    if (el && !reduceMotion()) setTimeout(() => el.classList.remove("fresh"), 900);
  }
}

// Card and filter clicks
$("cards").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
  if (!b || !current) return;
  const days = b.dataset.days;
  if (days) {
    loanDays = Number(days); store("days", days);
    b.parentElement!.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    return;
  }
  const id = Number(b.dataset.id);
  const t = current.things.find((x) => x.id === id);
  if (!t) return;
  const act = b.dataset.act;
  const card = b.closest<HTMLElement>("[data-card]")!;
  const st = card.querySelector<HTMLElement>(".card-status-note")!;
  if (act === "checkout") {
    checkoutFor = checkoutFor === id ? null : id;
    renderShelf();
    document.querySelector<HTMLElement>(`#co-${id} [aria-pressed="true"]`)?.focus();
    return;
  }
  if (act === "cancel") { checkoutFor = null; renderShelf(); document.querySelector<HTMLElement>(`[data-card="${id}"] [data-act="checkout"]`)?.focus(); return; }
  if (act === "review-out") {
    const input = card.querySelector<HTMLInputElement>(".co-me");
    let person = "";
    if (input) {
      const err = checkPerson(input.value);
      const note = card.querySelector<HTMLElement>(".field-note")!;
      if (err) { note.textContent = err; note.classList.add("err"); input.setAttribute("aria-invalid", "true"); input.focus(); return; }
      person = clean(input.value);
    }
    if (sample) {
      const now = shelfNow();
      Object.assign(t, { holder: SAMPLE_ME, holderName: "You", since: now, due: dueAfter(now, loanDays), loans: t.loans + 1 });
      checkoutFor = null; freshId = id;
      renderShelf();
      toast(`Checked out ${t.name} until ${fmtDay(dueAfter(now, loanDays))}. Sample only: nothing was sent.`, 3600);
      return;
    }
    void review({ kind: "out", shelf: current, thing: t, days: loanDays, person }, st);
    return;
  }
  if (act === "in") {
    if (sample) {
      Object.assign(t, { lastHolderName: t.holderName, lastBack: shelfNow(), holder: ZERO, holderName: "", since: 0, due: 0 });
      freshId = id; renderShelf();
      toast(`${t.name} is back on the shelf. Sample only: nothing was sent.`, 3200);
      return;
    }
    void review({ kind: "in", shelf: current, thing: t }, st);
    return;
  }
  if (act === "remove") {
    if (sample) {
      t.removed = true; renderShelf();
      toast(`${t.name} is off the sample shelf. Nothing was sent.`, 3200);
      return;
    }
    void review({ kind: "remove", shelf: current, thing: t }, st);
  }
});
$("cards").addEventListener("keydown", (e) => {
  if (e.key === "Escape" && checkoutFor !== null) { const id = checkoutFor; checkoutFor = null; renderShelf(); document.querySelector<HTMLElement>(`[data-card="${id}"] [data-act="checkout"]`)?.focus(); }
});
function setFilter(f: Filter, focus = false) {
  filter = f; store("filter", f); renderShelf();
  if (focus) document.querySelector<HTMLElement>(`[data-filter="${f}"]`)?.focus();
}
$("filters").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-filter]");
  if (b) setFilter(b.dataset.filter as Filter);
});
$("filters").addEventListener("keydown", (e) => {
  const ids = [...document.querySelectorAll<HTMLElement>("[data-filter]")].map((b) => b.dataset.filter as Filter);
  const i = ids.indexOf(filter);
  if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); setFilter(ids[(i + 1) % ids.length], true); }
  if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); setFilter(ids[(i - 1 + ids.length) % ids.length], true); }
});
$("ledger").addEventListener("click", (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>("[data-goto]");
  if (!a) return;
  e.preventDefault();
  if (filter === "shelf") setFilter("all");
  const card = document.querySelector<HTMLElement>(`[data-card="${a.dataset.goto}"]`);
  card?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "center" });
  card?.classList.add("flash");
  setTimeout(() => card?.classList.remove("flash"), 1200);
});
document.addEventListener("click", (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href="#add-h"]');
  if (!a) return;
  e.preventDefault();
  const h = $("add-h");
  h.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
  $("thing-name").focus({ preventScroll: true });
});

async function shareLink() {
  if (!current) return;
  const url = `${SITE_URL}#s=${current.id}`;
  try { await navigator.clipboard.writeText(url); toast("Invite link copied. Send it to your neighbours."); }
  catch { window.prompt("Copy this link and send it to your neighbours:", url); }
}
$("share").addEventListener("click", () => void shareLink());

async function reloadShelf(id: number) {
  try { current = await fetchShelf(id); readAt = Date.now(); } catch { /* keep the last copy */ }
  renderShelf();
}

// ── Views and routing ──
function show(v: View) {
  view = v;
  for (const id of ["home", "shelf", "loading", "missing"] as const) $(id).hidden = id !== v;
}
function missing(h: string, p: string) {
  $("missing-h").textContent = h;
  $("missing-p").textContent = p;
  show("missing");
}
async function openShelf(id: number) {
  sample = false;
  if (hostState === "looking") { $("loading-text").textContent = "Looking for the Polkadot app…"; show("loading"); return; }
  if (hostState === "browser") { missing("This shelf opens in the Polkadot app", "Shelves live on Paseo, and this page can only reach Paseo from inside the Polkadot app. Open the same link there. Meanwhile you can look around the sample shelf from the start page."); return; }
  if (!chain) { missing("Couldn't reach Paseo", "The shelf can't load right now. Check your connection and open the link again."); return; }
  if (current?.id !== id) { $("loading-text").textContent = "Opening the shelf from Paseo…"; show("loading"); }
  try {
    const s = await fetchShelf(id);
    if (shelfIdFromHash(location.hash) !== id) return;
    current = s; readAt = Date.now();
    remember(s.id, s.name);
    checkoutFor = null;
    show("shelf");
    renderShelf();
  } catch (e) {
    const err = e as ContractError;
    if (err.code === "NoSuchShelf") missing("There's no shelf at this link", "The link may be cut short, or the shelf number is wrong. Ask whoever sent it for the full link.");
    else missing("Couldn't open the shelf", `${err.message} Open the link again in a moment.`);
  }
}
function route() {
  const h = location.hash;
  if (h === "#sample") {
    sample = true;
    current = sampleShelf(Math.floor(Date.now() / 1000));
    readAt = Date.now();
    checkoutFor = null;
    show("shelf"); renderShelf();
    return;
  }
  const id = shelfIdFromHash(h);
  if (id) { void openShelf(id); return; }
  sample = false;
  current = null;
  show("home"); renderStart(); renderMine();
}
window.addEventListener("hashchange", () => { route(); $("stage").focus({ preventScroll: true }); window.scrollTo({ top: 0 }); });

// Keep a shelf fresh while it's open.
setInterval(() => {
  if (document.hidden || busy || sample || view !== "shelf" || !current || checkoutFor !== null || $<HTMLDialogElement>("review").open) return;
  const active = document.activeElement;
  if (active && $("add").contains(active)) return;
  void reloadShelf(current.id);
}, 15000);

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
    free = info.data.free;
    setChip("on", `Connected · ${fmtPas(free, 2)}`);
  } catch { /* keep the chip as is */ }
  rerender();
}
function rerender() {
  if (view === "home") { renderStart(); renderMine(); }
  if (view === "shelf") renderShelf();
}
async function connectHost() {
  // The transaction permission is asked right before the first signature, never on load.
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: "who-has-it", hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: "who-has-it", requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 }),
  });
  const res = await manager.connect();
  if (!res.ok) {
    hostState = "browser";
    setChip("off", "In a browser · open in the Polkadot app to lend and borrow");
    if (!sample) route(); else rerender();
    return;
  }
  hostState = "no-account";
  setChip("off", "Polkadot app · sign in to lend and borrow");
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
const savedFilter = load("filter") as Filter;
if (FILTERS.some((f) => f.id === savedFilter)) filter = savedFilter;
$<HTMLInputElement>("start-me").value = load("me");
route();
connectHost().catch((e) => {
  hostState = "error";
  setChip("err", `Polkadot app connection failed: ${(e as Error).message}`);
  if (!sample) route();
});

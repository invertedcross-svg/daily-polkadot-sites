import "./style.css";
import { SignerManager, HostProvider, DevProvider, type SignerAccount } from "@parity/product-sdk-signer";
import { requestPermission } from "@parity/product-sdk-host";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { submitAndWatch } from "@parity/product-sdk-tx";
import site from "../site.json";
import {
  type Certificate, isSealed, toHex, remarkText, remarkBytes, encodeCert, decodeCert, certFile, parseCertFile,
  formatBytes, groupHex, shortHex, rosette, findRemark,
} from "./proof";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const MAX_BYTES = 1024 ** 3;
const SEALS_KEY = "witness-mark:seals";
const PLANCK = 10n ** 10n;

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
let me: SignerAccount | null = null;
let chain: Awaited<ReturnType<typeof openChain>> | null = null;
let free: bigint | null = null;
let canSubmit = false;
let busy = false;
/** in a browser, in the host without an account, or signed in */
let hostState: "browser" | "no-account" | "ready" = "browser";

type Mode = "seal" | "check";
let mode: Mode = "seal";
/** The certificate being made on the Seal tab. */
let draft: Certificate | null = null;
/** The certificate being checked on the Check tab. */
let checking: Certificate | null = null;
let hashJob = 0;

const shown = () => (mode === "seal" ? draft : checking);

// ── Fingerprinting ──
function readWithProgress(file: File, bar: HTMLElement): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onprogress = (e) => { if (e.lengthComputable) setProgress(bar, (e.loaded / e.total) * 90); };
    r.onload = () => resolve(r.result as ArrayBuffer);
    r.onerror = () => reject(r.error ?? new Error("the file couldn't be read"));
    r.readAsArrayBuffer(file);
  });
}
async function sha256(data: ArrayBuffer | Uint8Array): Promise<string> {
  const buf = data instanceof Uint8Array ? data.slice().buffer : data;
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)));
}
function setProgress(bar: HTMLElement, pct: number) {
  bar.hidden = false;
  bar.setAttribute("aria-valuenow", String(Math.round(pct)));
  (bar.firstElementChild as HTMLElement).style.width = `${pct}%`;
}
async function fingerprintFile(file: File, bar: HTMLElement): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error(`this file is ${formatBytes(file.size)}. Witness Mark handles files up to 1 GB, so try a smaller export`);
  setProgress(bar, 2);
  const buf = await readWithProgress(file, bar);
  setProgress(bar, 95);
  const h = await sha256(buf);
  setProgress(bar, 100);
  setTimeout(() => (bar.hidden = true), 300);
  return h;
}

// ── Rendering ──
function drawRosette(svg: SVGElement, sha: string | null, animate = false) {
  const r = rosette(sha ?? PLACEHOLDER, 200, sha ? 18 : 12);
  svg.innerHTML = r.paths.map((d) => `<path d="${d}"/>`).join("");
  svg.classList.remove("draw");
  if (animate) { void svg.getBoundingClientRect(); svg.classList.add("draw"); }
}
const miniRosette = (sha: string) => `<svg viewBox="0 0 200 200" aria-hidden="true">${rosette(sha, 200, 10, 360).paths.map((d) => `<path d="${d}"/>`).join("")}</svg>`;
const when = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" });

const SEAL_STEPS = ["Prove a file existed today, without showing it to anyone.",
  "<b>Choose a file.</b> It's fingerprinted here, on your device. Nothing is uploaded.",
  "<b>Seal it on Paseo.</b> The Polkadot app records only the fingerprint, with the time.",
  "<b>Keep the certificate.</b> With the original file, anyone can check it later."];
const CHECK_STEPS = ["Check that a file is exactly the one that was sealed.",
  "<b>Open the certificate.</b> Follow its link, or load the saved certificate file.",
  "<b>Drop the original.</b> It's fingerprinted here and compared. Nothing is uploaded.",
  "<b>Confirm on Paseo.</b> In the Polkadot app, read the seal from its block."];
let lastSha = "_";
const PLACEHOLDER = "7b8291d3d6dd4f566712000000000000000000000000000000000000000000aa";
function renderCert() {
  const c = shown();
  const cert = $("cert");
  const state = !c ? "empty" : isSealed(c) ? "sealed" : "draft";
  cert.dataset.state = state;
  $("cert-empty").hidden = !!c;
  $("cert-body").hidden = !c;
  $("cert-actions").hidden = state !== "sealed";
  $("stamp").hidden = state !== "sealed";
  const sha = c?.sha256 ?? "";
  if (sha !== lastSha) { drawRosette($("rosette") as unknown as SVGElement, c ? sha : null, !!c); lastSha = sha; }
  const micro = c ? `"${`WITNESS MARK · SHA-256 ${sha.toUpperCase()} · PASEO · `.repeat(4)}"` : `"${"WITNESS MARK · PASEO · FINGERPRINT · ".repeat(12)}"`;
  cert.style.setProperty("--micro", micro);
  if (!c) {
    $("cert-h").textContent = mode === "seal" ? "Your certificate will appear here" : "Open a certificate to check it";
    $("cert-badge").textContent = mode === "seal" ? "Nothing fingerprinted yet" : "No certificate open";
    const steps = mode === "seal" ? SEAL_STEPS : CHECK_STEPS;
    $("empty-lede").textContent = steps[0];
    $("empty-steps").innerHTML = steps.slice(1).map((t) => `<li><span>${t}</span></li>`).join("");
    return;
  }
  $("cert-h").textContent = c.title || c.name || "Untitled";
  $("f-sha").textContent = groupHex(sha);
  $("f-name").textContent = c.name || "Not recorded";
  $("f-size").textContent = formatBytes(c.size);
  $("f-note").textContent = remarkText(sha);
  if (isSealed(c)) {
    $("cert-badge").textContent = "Sealed on Paseo";
    $("stamp-block").textContent = `#${c.block}`;
    $("f-time").textContent = c.time ? when(c.time) : "Time not recorded";
    $("f-block").textContent = `#${c.block}${c.index !== undefined ? ` · extrinsic ${c.index}` : ""}`;
    $("f-account").textContent = c.account ?? "Not recorded";
    $("f-bhash").textContent = c.blockHash!;
    $("cert-statement").innerHTML = `This certifies that ${c.name === "Typed text" ? "a text" : "a file"} with the fingerprint below was recorded on <strong>Paseo Asset Hub</strong> in block <strong>#${c.block}</strong>${c.time ? ` on <strong>${esc(when(c.time))}</strong>` : ""}. Only the fingerprint was written. The file itself was never uploaded.`;
  } else {
    $("cert-badge").textContent = "Draft · not yet sealed";
    $("cert-statement").innerHTML = mode === "seal"
      ? `This is the fingerprint of your ${c.name === "Typed text" ? "text" : "file"}, made on this device. Seal it on Paseo to add the block and the time it was recorded.`
      : "This certificate was never sealed, so it shows a fingerprint but no time on Paseo.";
  }
}

function renderSeal() {
  $("seal-fp").hidden = !draft;
  if (draft) {
    $("seal-fp-hex").textContent = shortHex(draft.sha256, 8);
    $("seal-fp").querySelector(".fp-k")!.textContent = isSealed(draft) ? `Sealed in block #${draft.block}` : "Fingerprint ready";
    $("seal-fp-rosette").innerHTML = rosette(draft.sha256, 200, 10, 360).paths.map((d) => `<path d="${d}"/>`).join("");
  }
  const btn = $<HTMLButtonElement>("seal-btn"), st = $("seal-status");
  const sealed = !!draft && isSealed(draft);
  $("seal-another").hidden = !sealed;
  btn.hidden = sealed;
  btn.disabled = true;
  if (busy) return;
  st.className = "note";
  if (sealed) { st.className = "note ok"; return; }
  if (!draft) { st.textContent = ""; return; }
  if (!me) { st.textContent = hostState === "no-account" ? "Use Sign in on the Polkadot bar to seal it from here." : "Open this page in the Polkadot app to seal it. Everything else works here."; return; }
  if (!chain) { st.textContent = "Connecting to Paseo…"; return; }
  if (free !== null && free === 0n) { st.textContent = "Your account has no PAS for the network fee yet. Add some test PAS, then seal."; return; }
  st.textContent = "";
  btn.disabled = false;
}

function renderSeals() {
  const list = loadSeals();
  $("seals-count").textContent = list.length ? String(list.length) : "";
  $("seals").innerHTML = list.length
    ? list.map((c, i) => `<li><button class="seal-item" type="button" data-open="${i}">${miniRosette(c.sha256)}<span class="si-text"><span class="si-title">${esc(c.title || c.name || "Untitled")}</span><span class="si-sub">${c.time ? esc(new Date(c.time).toLocaleDateString(undefined, { dateStyle: "medium" })) : "Sealed"} · ${esc(formatBytes(c.size))}</span></span><span class="si-block">#${c.block}</span></button></li>`).join("")
    : `<li class="seals-empty">Certificates you seal on this device are kept here.</li>`;
}

function renderCheck() {
  const line = $("check-cert-line");
  if (checking) line.innerHTML = `Checking <strong>${esc(checking.title || checking.name || "Untitled")}</strong>${isSealed(checking) ? `, sealed in block #${checking.block}` : ", not sealed"}.`;
  else line.textContent = "Open a certificate link, or load a saved certificate file.";
  const btn = $<HTMLButtonElement>("confirm-chain");
  btn.disabled = !checking || !isSealed(checking) || !chain;
  const cr = $("chain-result");
  if (!me) { cr.className = "note"; cr.textContent = hostState === "no-account" ? "Use Sign in on the Polkadot bar to read the record from Paseo." : "Open this page in the Polkadot app to read the record from Paseo."; }
  else if (checking && !isSealed(checking) && !cr.dataset.kept) { cr.className = "note"; cr.textContent = "This certificate has no block to look up."; }
}

function render() { renderCert(); renderSeal(); renderCheck(); renderSeals(); syncHash(); }

function syncHash() {
  const c = shown();
  const want = c && isSealed(c) ? `#c=${encodeCert(c)}` : "";
  if (location.hash !== want) history.replaceState(null, "", want || location.pathname + location.search);
}

// ── Tabs ──
function setMode(m: Mode, focus = false) {
  mode = m;
  for (const [tab, panel, on] of [["tab-seal", "panel-seal", m === "seal"], ["tab-check", "panel-check", m === "check"]] as const) {
    $(tab).setAttribute("aria-selected", String(on));
    $(tab).tabIndex = on ? 0 : -1;
    $(panel).hidden = !on;
  }
  if (focus) $(m === "seal" ? "tab-seal" : "tab-check").focus();
  lastSha = "_";
  render();
}
$("tab-seal").addEventListener("click", () => setMode("seal"));
$("tab-check").addEventListener("click", () => setMode("check"));
$("work").querySelector(".seg")!.addEventListener("keydown", (e) => {
  const k = (e as KeyboardEvent).key;
  if (k === "ArrowRight" || k === "ArrowLeft") { e.preventDefault(); setMode(mode === "seal" ? "check" : "seal", true); }
});

// ── Seal tab ──
async function takeFile(file: File) {
  const job = ++hashJob;
  $("seal-file-row").hidden = false;
  $("seal-file-name").textContent = file.name;
  $("seal-file-size").textContent = `${formatBytes(file.size)} · fingerprinting…`;
  $("seal-drop").hidden = true; $("text-box").hidden = true;
  $("seal-status").className = "note"; $("seal-status").textContent = "";
  try {
    const sha = await fingerprintFile(file, $("seal-progress"));
    if (job !== hashJob) return;
    draft = { title: $<HTMLInputElement>("seal-title").value.trim(), name: file.name, size: file.size, sha256: sha };
    $("seal-file-size").textContent = formatBytes(file.size);
    render();
    toast("Fingerprint ready");
  } catch (e) {
    if (job !== hashJob) return;
    $("seal-progress").hidden = true;
    clearSeal(false);
    $("seal-status").className = "note err";
    $("seal-status").textContent = `Couldn't fingerprint that file: ${(e as Error).message}.`;
  }
}

let textTimer = 0;
async function takeText() {
  const txt = $<HTMLTextAreaElement>("seal-text").value;
  const job = ++hashJob;
  if (!txt.trim()) { draft = null; render(); return; }
  const bytes = new TextEncoder().encode(txt);
  const sha = await sha256(bytes);
  if (job !== hashJob) return;
  draft = { title: $<HTMLInputElement>("seal-title").value.trim(), name: "Typed text", size: bytes.length, sha256: sha };
  render();
}

function clearSeal(resetText = true) {
  hashJob++;
  draft = null;
  $<HTMLInputElement>("seal-file").value = "";
  $("seal-file-row").hidden = true;
  $("seal-drop").hidden = false;
  $("text-box").hidden = true;
  if (resetText) $<HTMLTextAreaElement>("seal-text").value = "";
  render();
}

$<HTMLInputElement>("seal-file").addEventListener("change", (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) takeFile(f);
});
$("seal-clear").addEventListener("click", () => { clearSeal(); $("seal-file").focus(); });
$("use-text").addEventListener("click", () => { $("seal-drop").hidden = true; $("text-box").hidden = false; $("seal-text").focus(); });
$("use-file").addEventListener("click", () => { clearSeal(); });
$("seal-text").addEventListener("input", () => { clearTimeout(textTimer); textTimer = window.setTimeout(takeText, 120); });
$("sample").addEventListener("click", () => {
  $<HTMLTextAreaElement>("seal-text").value = "A tide clock for liveaboards: one dial for the tide, one for the swing of the anchor.\nFirst sketched on 7 December 2026.";
  $<HTMLInputElement>("seal-title").value = "Tide clock idea";
  takeText();
});
$("seal-title").addEventListener("input", () => {
  if (draft && !isSealed(draft)) { draft.title = $<HTMLInputElement>("seal-title").value.trim(); renderCert(); }
});
$("seal-another").addEventListener("click", () => { $<HTMLInputElement>("seal-title").value = ""; clearSeal(); $("seal-status").textContent = ""; });

function wireDrop(zone: HTMLElement, onFile: (f: File) => void) {
  let depth = 0;
  zone.addEventListener("dragenter", (e) => { e.preventDefault(); depth++; zone.classList.add("over"); });
  zone.addEventListener("dragover", (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "copy"; });
  zone.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; zone.classList.remove("over"); } });
  zone.addEventListener("drop", (e) => {
    e.preventDefault(); depth = 0; zone.classList.remove("over");
    const f = e.dataTransfer?.files?.[0];
    if (f) onFile(f);
    else { zone.classList.remove("reject"); void zone.offsetWidth; zone.classList.add("reject"); toast("Drop a file, not a link or text"); }
  });
}
wireDrop($("seal-drop"), takeFile);
// Dropping a file anywhere else shouldn't navigate away from the page.
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

// ── Sealing ──
function openReview() {
  if (!draft || !me) return;
  $("review-title").textContent = draft.title || draft.name;
  $("review-from").textContent = me.address;
  $("review-note").textContent = remarkText(draft.sha256);
  $<HTMLDialogElement>("review").showModal();
}

async function seal() {
  $<HTMLDialogElement>("review").close();
  if (!draft || !me || !chain || busy) return;
  const c = draft;
  const st = $("seal-status");
  const btn = $<HTMLButtonElement>("seal-btn");
  busy = true; btn.disabled = true; st.className = "note";
  try {
    if (!canSubmit) {
      st.textContent = "Allow Witness Mark to send transactions in the Polkadot app.";
      const perm = await requestPermission({ tag: "ChainSubmit", value: undefined });
      if (!perm.ok || !perm.value) throw new Error("sealing wasn't allowed in the Polkadot app");
      canSubmit = true;
    }
    st.textContent = "Approve the seal in the Polkadot app.";
    btn.textContent = "Waiting for approval…";
    const tx = chain.assetHub.tx.System.remark_with_event({ remark: remarkBytes(c.sha256) });
    const res = await submitAndWatch(tx, me.getSigner(), {
      waitFor: "finalized",
      onStatus: (s) => {
        if (s === "broadcasting") st.textContent = "Sending to Paseo…";
        if (s === "in-block") st.textContent = "Included in a block. Waiting for it to be final…";
      },
    });
    if (!res.ok) throw Object.assign(new Error(res.error.message), { nothingSent: true });
    if (!res.value.ok) throw new Error("Paseo rejected the note");
    let time = Date.now();
    try {
      const t = await chain.assetHub.query.Timestamp.Now.getValue({ at: res.value.block.hash });
      if (t) time = Number(t);
    } catch { /* keep the local time */ }
    draft = { ...c, block: res.value.block.number, blockHash: res.value.block.hash, index: res.value.block.index, time, account: me.address };
    saveSeal(draft);
    busy = false;
    resetSealBtn();
    render();
    $("stamp").classList.remove("press"); void $("stamp").offsetWidth; $("stamp").classList.add("press");
    st.className = "note ok";
    st.textContent = `Sealed in block #${draft.block}. Keep the original file exactly as it is, next to this certificate.`;
    refreshBalance();
  } catch (e) {
    busy = false;
    resetSealBtn();
    renderSeal();
    const err = e as Error & { nothingSent?: boolean };
    st.className = "note err";
    st.textContent = `The seal didn't go through: ${err.message}. ${err.nothingSent ? "Nothing was written. " : ""}You can try again.`;
  }
}
function resetSealBtn() {
  const btn = $<HTMLButtonElement>("seal-btn");
  btn.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-seal" /></svg>Seal on Paseo`;
}
$("seal-btn").addEventListener("click", openReview);
$("review-go").addEventListener("click", seal);

// ── Certificate actions ──
$("copy-link").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(location.href); toast("Link copied"); }
  catch { prompt("Copy this link", location.href); }
});
$("save-cert").addEventListener("click", () => {
  const c = shown(); if (!c) return;
  const blob = new Blob([certFile(c)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${(c.title || c.name || "certificate").replace(/[^\w.-]+/g, "-").slice(0, 60)}.witness.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("Certificate saved");
});
$("print").addEventListener("click", () => window.print());

// ── Check tab ──
function openCertificate(c: Certificate) {
  checking = c;
  $("check-result").hidden = true;
  delete $("chain-result").dataset.kept;
  $("chain-result").textContent = "";
  setMode("check");
}
$<HTMLInputElement>("cert-file").addEventListener("change", async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  (e.target as HTMLInputElement).value = "";
  if (!f) return;
  const c = f.size < 64 * 1024 ? parseCertFile(await f.text()) : null;
  if (c) { openCertificate(c); toast("Certificate opened"); }
  else { $("check-cert-line").textContent = "That file isn't a Witness Mark certificate. Look for a file ending in .witness.json."; }
});

function showMatch(sha: string, label: string) {
  const r = $("check-result");
  r.hidden = false;
  if (!checking) {
    r.className = "result nomatch";
    r.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg><p class="r-h">Open a certificate first</p><p class="r-sub">Its fingerprint is ${esc(shortHex(sha, 8))}. Load the certificate to compare.</p>`;
    return;
  }
  const ok = sha === checking.sha256;
  r.className = `result ${ok ? "match" : "nomatch"}`;
  r.innerHTML = ok
    ? `<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg><p class="r-h">Matches the certificate</p><p class="r-sub">${esc(label)} has exactly the fingerprint on this certificate${isSealed(checking) ? `, sealed in block #${checking.block}` : ""}.</p>`
    : `<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg><p class="r-h">Doesn't match</p><p class="r-sub">${esc(label)} differs from what was sealed. Even one changed byte gives a new fingerprint. This one starts ${esc(sha.slice(0, 8))}, the certificate's starts ${esc(checking.sha256.slice(0, 8))}.</p>`;
}
async function checkFile(f: File) {
  const r = $("check-result"); r.hidden = true;
  try { showMatch(await fingerprintFile(f, $("check-progress")), f.name); }
  catch (e) {
    $("check-progress").hidden = true;
    r.hidden = false; r.className = "result nomatch";
    r.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg><p class="r-h">Couldn't read that file</p><p class="r-sub">${esc((e as Error).message)}. Try choosing it again.</p>`;
  }
}
$<HTMLInputElement>("check-file").addEventListener("change", (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  (e.target as HTMLInputElement).value = "";
  if (f) checkFile(f);
});
wireDrop($("check-drop"), async (f) => {
  if (/\.witness\.json$/i.test(f.name)) {
    const c = parseCertFile(await f.text());
    if (c) { openCertificate(c); toast("Certificate opened"); return; }
  }
  checkFile(f);
});
$("check-text-btn").addEventListener("click", () => { $("check-drop").hidden = true; $("check-text-box").hidden = false; $("check-text").focus(); });
$("check-use-file").addEventListener("click", () => { $("check-text-box").hidden = true; $("check-drop").hidden = false; $("check-result").hidden = true; });
$("check-text-go").addEventListener("click", async () => {
  const bytes = new TextEncoder().encode($<HTMLTextAreaElement>("check-text").value);
  showMatch(await sha256(bytes), "This text");
});

$("confirm-chain").addEventListener("click", async () => {
  const c = checking, out = $("chain-result");
  if (!c || !isSealed(c) || !chain) return;
  out.dataset.kept = "1";
  out.className = "note"; out.textContent = `Reading block #${c.block} from Paseo…`;
  let body: (Uint8Array | string)[] | null = null;
  try { body = await chain.raw.assetHub.getBlockBody(c.blockHash!); }
  catch {
    try { body = await chain.raw.assetHub._request<string[]>("archive_v1_body", [c.blockHash!]); }
    catch { body = null; }
  }
  if (!body) {
    out.className = "note";
    out.textContent = `The Polkadot app can only read recent blocks, and block #${c.block} isn't one. The certificate's block hash lets anyone with a Paseo archive node confirm it.`;
    return;
  }
  const i = findRemark(body, c.sha256);
  if (i >= 0) {
    out.className = "note ok";
    out.textContent = `Found on Paseo: block #${c.block}, extrinsic ${i} carries this exact fingerprint.`;
  } else {
    out.className = "note err";
    out.textContent = `Block #${c.block} doesn't carry this fingerprint. The certificate may have been edited, so don't rely on it.`;
  }
});

// ── Your seals ──
function loadSeals(): Certificate[] {
  try { return (JSON.parse(localStorage.getItem(SEALS_KEY) ?? "[]") as string[]).map(decodeCert).filter((c): c is Certificate => !!c && isSealed(c)); }
  catch { return []; }
}
function saveSeal(c: Certificate) {
  const list = [c, ...loadSeals().filter((x) => x.blockHash !== c.blockHash || x.sha256 !== c.sha256)].slice(0, 50);
  try { localStorage.setItem(SEALS_KEY, JSON.stringify(list.map(encodeCert))); } catch { /* storage unavailable */ }
}
$("seals").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-open]");
  if (!b) return;
  const c = loadSeals()[Number(b.dataset.open)];
  if (c) { openCertificate(c); window.scrollTo({ top: 0, behavior: "smooth" }); }
});

// ── Toast ──
let toastTimer = 0;
function toast(msg: string) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el.classList.remove("show"), 2200);
}

// ── Polkadot app ──
function setChip(state: "on" | "off" | "err", text: string) {
  const c = $("host");
  c.classList.toggle("on", state === "on"); c.classList.toggle("err", state === "err");
  c.querySelector(".chip-text")!.textContent = text;
}
const fmtPas = (v: bigint) => {
  const whole = v / PLANCK, frac = (v % PLANCK).toString().padStart(10, "0").slice(0, 2).replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""} PAS`;
};
async function refreshBalance() {
  if (!me || !chain) return;
  try {
    const info = await chain.assetHub.query.System.Account.getValue(me.address);
    free = info.data.free;
    setChip("on", `Polkadot app · ${fmtPas(free)}`);
    renderSeal();
  } catch { /* keep the chip as is */ }
}
async function connectHost() {
  // Ask for the transaction permission only when someone seals, not on load.
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: "witness-mark", hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: "witness-mark", requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 }),
  });
  const res = await manager.connect();
  if (!res.ok) { setChip("off", "Viewing in a browser · open in the Polkadot app to seal"); render(); return; }
  const acct = await manager.getProductAccount(site.name, 0);
  hostState = "no-account";
  if (!acct.ok) { setChip("off", "Sign in with Polkadot to seal from here"); render(); return; }
  me = acct.value;
  hostState = "ready";
  setChip("on", "Connected to the Polkadot app");
  render();
  try { chain = await openChain(); await refreshBalance(); }
  catch (e) { setChip("err", "Couldn't reach Paseo right now"); $("seal-status").textContent = `Couldn't reach Paseo (${(e as Error).message}). Try again in a moment.`; }
  render();
}

// ── Start ──
$("brand-rosette").innerHTML = rosette("2a35c90f7c787a3fb8121a2e4f566700000000000000000000000000000000ff".slice(0, 64), 40, 8, 240).paths.map((d) => `<path d="${d}"/>`).join("");
const fromLink = location.hash.startsWith("#c=") ? decodeCert(location.hash.slice(3)) : null;
if (fromLink) openCertificate(fromLink); else render();
connectHost().catch((e) => { setChip("err", `Polkadot app connection failed: ${(e as Error).message}`); render(); });

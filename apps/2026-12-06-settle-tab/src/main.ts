import "./style.css";
import { SignerManager, HostProvider, DevProvider, type SignerAccount } from "@parity/product-sdk-signer";
import { requestPermission } from "@parity/product-sdk-host";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { batchSubmitAndWatch, submitAndWatch } from "@parity/product-sdk-tx";
import { getSs58AddressInfo } from "polkadot-api";
import site from "../site.json";
import { balances, settle, parsePas, formatPas, type Transfer } from "./settle";
import { load, save, newId, type Tab } from "./state";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-6)}`;
const num = (v: bigint) => formatPas(v).replace(" PAS", "");

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
let tab: Tab = load();
let me: SignerAccount | null = null;
let chain: Awaited<ReturnType<typeof openChain>> | null = null;
let myId = "";
let payer = "";
let busy = false;
let freshItem = "";
let justPaid = new Set<string>();

const TINTS = ["#f5c9a8", "#c9dcb4", "#b9d3e8", "#e6c3e0", "#f2dc9b", "#c6c1ec", "#a8dccf", "#f0b9b9"];
const tint = (id: string) => TINTS[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
const initials = (n: string) => n.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
const avatar = (id: string, name: string, cls = "") => `<span class="avatar ${cls}" style="background:${tint(id)}" aria-hidden="true">${esc(initials(name))}</span>`;
const person = (id: string) => tab.people.find((p) => p.id === id);
const nameOf = (id: string) => person(id)?.name ?? "Someone";
const validAddr = (a: string) => { try { return getSs58AddressInfo(a).isValid; } catch { return false; } };

const plan = () => settle(balances(tab.people, tab.expenses, tab.payments));
const mine = () => plan().filter((t) => t.from === myId);
const tkey = (t: Transfer) => `${t.from}>${t.to}`;

function toast(msg: string) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout((toast as any).t); (toast as any).t = setTimeout(() => el.classList.remove("show"), 2200);
}

function renderSummary() {
  const fig = $("summary-figure"), line = $("summary-line"), kick = $("summary-kicker");
  const total = tab.expenses.reduce((s, e) => s + e.amount, 0n);
  fig.className = "figure";
  if (myId && tab.expenses.length) {
    const b = balances(tab.people, tab.expenses, tab.payments).get(myId) ?? 0n;
    if (b > 0n) { kick.textContent = "You're owed"; fig.classList.add("owed"); line.textContent = `Others will pay you back. Total spent ${formatPas(total)}.`; }
    else if (b < 0n) { kick.textContent = "You owe"; fig.classList.add("owe"); line.textContent = `Settle up with ${mine().length} payment${mine().length === 1 ? "" : "s"}.`; }
    else { kick.textContent = "You're all square"; line.textContent = "Nothing left for you to pay or collect."; }
    fig.innerHTML = `${num(b < 0n ? -b : b)} <span class="unit">PAS</span>`;
    return;
  }
  kick.textContent = tab.expenses.length ? "Total on the tab" : "Tonight's tab";
  fig.innerHTML = `${num(total)} <span class="unit">PAS</span>`;
  line.textContent = !tab.people.length ? "Add who's in and what was spent. We'll work out the fewest payments to square up."
    : !tab.expenses.length ? "Now add what each person paid."
    : `${formatPas(total / BigInt(tab.people.length))} each across ${tab.people.length} people. Choose who you are under Settle up to see your part.`;
}

function render() {
  save(tab);
  // People
  $("people").innerHTML = tab.people.length
    ? tab.people.map((p) => `<li class="person">${avatar(p.id, p.name)}<span class="name">${esc(p.name)}</span>${p.addr ? `<span class="addr-ok" title="${esc(p.addr)}">✓ address</span>` : ""}<button class="x" data-del-person="${p.id}" aria-label="Remove ${esc(p.name)}">×</button></li>`).join("")
    : `<li class="people-empty">Nobody yet.</li>`;
  $("add-me").hidden = !me || tab.people.some((p) => p.addr === me!.address);

  // Payer chips
  if (!person(payer)) payer = myId || tab.people[0]?.id || "";
  $("payer-chips").innerHTML = tab.people.length
    ? tab.people.map((p) => `<button type="button" class="payer-chip" data-payer="${p.id}" aria-pressed="${p.id === payer}">${avatar(p.id, p.name)}${esc(p.name)}</button>`).join("")
    : `<span class="note">Add a person first.</span>`;

  // Items
  const items = tab.expenses.map((e) => `<li class="item${e.id === freshItem ? " print" : ""}"><span class="what"><span>${esc(e.what)}</span><span class="leader"></span></span><span class="amt">${num(e.amount)}</span><button class="x" data-del-expense="${e.id}" aria-label="Remove ${esc(e.what)}">×</button><span class="who">paid by ${esc(nameOf(e.payer))}</span></li>`);
  const paid = tab.payments.map((t) => `<li class="item paid"><span class="what"><span>${esc(nameOf(t.from))} paid ${esc(nameOf(t.to))}</span><span class="leader"></span></span><span class="amt">${num(t.amount)}</span><span></span><span class="who">settled on Paseo</span></li>`);
  $("items").innerHTML = items.join("") + paid.join("");
  freshItem = "";
  const total = tab.expenses.reduce((s, e) => s + e.amount, 0n);
  $("totals").innerHTML = tab.expenses.length && tab.people.length
    ? `<div class="big"><span>TOTAL</span><span>${formatPas(total)}</span></div><div class="muted"><span>Each (${tab.people.length})</span><span>${formatPas(total / BigInt(tab.people.length))}</span></div>` : "";
  $("empty").hidden = tab.expenses.length > 0;

  // Me
  if (!person(myId)) myId = tab.people.find((p) => me && p.addr === me.address)?.id ?? "";
  $<HTMLSelectElement>("me").innerHTML = `<option value="">Choose…</option>` + tab.people.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  $<HTMLSelectElement>("me").value = myId;

  // Settlements
  const ps = plan();
  $("settlements").innerHTML = ps.length
    ? ps.map((t) => `<li class="settle${t.from === myId ? " mine" : ""}">${avatar(t.from, nameOf(t.from))}<span class="nm">${esc(nameOf(t.from))}</span><span class="arrow" aria-label="pays">→</span>${avatar(t.to, nameOf(t.to), "to-av")}<span class="nm to-nm">${esc(nameOf(t.to))}</span><span class="amt">${num(t.amount)}</span></li>`).join("")
    : tab.payments.length
      ? tab.payments.slice(-6).map((t) => `<li class="settle">${avatar(t.from, nameOf(t.from))}<span class="nm">${esc(nameOf(t.from))}</span><span class="arrow">→</span>${avatar(t.to, nameOf(t.to), "to-av")}<span class="nm to-nm">${esc(nameOf(t.to))}</span><span class="amt">${num(t.amount)}</span>${justPaid.has(tkey(t)) ? `<span class="stamp">PAID</span>` : ""}</li>`).join("")
      : `<li class="settle-empty">${tab.expenses.length ? "Everyone's square." : "Payments appear here once there are items."}</li>`;
  renderSummary();
  updatePay();
}

function updatePay() {
  const btn = $<HTMLButtonElement>("pay"), status = $("pay-status");
  const m = mine();
  const missing = m.filter((t) => !person(t.to)?.addr);
  status.className = "note";
  btn.textContent = "Pay my share";
  btn.disabled = true;
  if (busy) { btn.textContent = "Waiting for approval…"; return; }
  if (!tab.expenses.length) { status.textContent = ""; return; }
  if (!myId) { status.textContent = "Choose who you are to see what you owe."; return; }
  if (!m.length) { status.textContent = "You don't owe anyone on this tab."; return; }
  const sum = m.reduce((s, t) => s + t.amount, 0n);
  btn.textContent = `Pay ${formatPas(sum)}`;
  if (!me) { status.textContent = "Open this tab in the Polkadot app to pay from your account."; return; }
  if (missing.length) { status.textContent = `Add a Paseo address for ${missing.map((t) => nameOf(t.to)).join(" and ")} so you can pay them.`; return; }
  if (!chain) { status.textContent = "Connecting to Paseo…"; return; }
  status.textContent = "";
  btn.disabled = false;
}

function openReview() {
  const m = mine(); if (!me || !m.length) return;
  const sum = m.reduce((s, t) => s + t.amount, 0n);
  $("review-h").textContent = `Send ${formatPas(sum)}`;
  $("review-from").textContent = me.address;
  $("review-lines").innerHTML = m.map((t) => `<li><span class="to"><span>To ${esc(nameOf(t.to))}</span><small>${esc(short(person(t.to)!.addr!))}</small></span><span class="amt">${formatPas(t.amount)}</span></li>`).join("");
  $<HTMLDialogElement>("review").showModal();
}

let canSubmit = false;

async function pay() {
  $<HTMLDialogElement>("review").close();
  if (!me || !chain || busy) return;
  const m = mine();
  const status = $("pay-status");
  busy = true; updatePay();
  status.className = "note";
  try {
    if (!canSubmit) {
      status.textContent = "Allow Settle Tab to send payments in the Polkadot app.";
      const perm = await requestPermission({ tag: "ChainSubmit", value: undefined });
      if (!perm.ok || !perm.value) throw new Error("payments weren't allowed in the Polkadot app");
      canSubmit = true;
    }
    status.textContent = "Approve the payment in the Polkadot app.";
    const calls = m.map((t) => chain!.assetHub.tx.Balances.transfer_keep_alive({ dest: { type: "Id", value: person(t.to)!.addr! }, value: t.amount }));
    const onStatus = (s: string) => { if (s === "broadcasting") status.textContent = "Sending to Paseo…"; if (s === "in-block") status.textContent = "Included in a block. Finishing up…"; };
    const res = calls.length === 1
      ? await submitAndWatch(calls[0], me.getSigner(), { onStatus })
      : await batchSubmitAndWatch(calls, chain.assetHub, me.getSigner(), { mode: "batch_all", onStatus });
    busy = false;
    if (res.ok) {
      tab.payments.push(...m);
      justPaid = new Set(m.map(tkey));
      render();
      status.className = "note ok";
      status.textContent = `Paid ${m.map((t) => `${formatPas(t.amount)} to ${nameOf(t.to)}`).join(" and ")}, in block #${res.value.block.number}.`;
      refreshBalance();
    } else {
      updatePay();
      status.className = "note err";
      status.textContent = `The payment didn't go through: ${res.error.message}. Nothing was sent. You can try again.`;
    }
  } catch (e) {
    busy = false; updatePay();
    status.className = "note err";
    status.textContent = `The payment didn't go through: ${(e as Error).message}. You can try again.`;
  }
}

async function refreshBalance() {
  if (!me || !chain) return;
  try {
    const info = await chain.assetHub.query.System.Account.getValue(me.address);
    setChip(true, `Polkadot app · ${formatPas(info.data.free)}`);
  } catch { /* keep the chip as is */ }
}

function setChip(on: boolean, text: string) {
  const c = $("host"); c.classList.toggle("on", on); c.querySelector(".chip-text")!.textContent = text;
}

async function connectHost() {
  // Ask for the payment permission only when someone actually pays, not on load.
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: "settle-tab", hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: "settle-tab", requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 }),
  });
  const res = await manager.connect();
  if (!res.ok) { setChip(false, "Viewing in a browser · open in the Polkadot app to pay"); return; }
  const acct = await manager.getProductAccount(site.name, 0);
  if (!acct.ok) { setChip(false, "Sign in with Polkadot (top right) to pay from here"); return; }
  me = acct.value;
  setChip(true, "Connected to the Polkadot app");
  render();
  try { chain = await openChain(); await refreshBalance(); }
  catch (e) { $("pay-status").textContent = `Couldn't reach Paseo right now (${(e as Error).message}). Try again in a moment.`; }
  updatePay();
}

// ── Events ──
const personDialog = $<HTMLDialogElement>("person-dialog");
$("add-person-open").addEventListener("click", () => { $<HTMLFormElement>("person-form").reset(); $("addr-hint").textContent = ""; personDialog.showModal(); $("person-name").focus(); });
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => (b.closest("dialog") as HTMLDialogElement).close()));
$("person-addr").addEventListener("input", () => {
  const v = $<HTMLInputElement>("person-addr").value.trim(), h = $("addr-hint");
  h.className = "field-hint";
  if (!v) h.textContent = "";
  else if (validAddr(v)) { h.textContent = "✓ Valid Polkadot address"; h.classList.add("ok"); }
  else { h.textContent = "This doesn't look like a Polkadot address yet."; h.classList.add("err"); }
});
$("person-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const name = $<HTMLInputElement>("person-name").value.trim();
  const addr = $<HTMLInputElement>("person-addr").value.trim();
  if (!name) { $("person-name").focus(); return; }
  if (addr && !validAddr(addr)) { $("person-addr").focus(); return; }
  tab.people.push({ id: newId(), name, addr: addr || undefined });
  personDialog.close(); render(); toast(`${name} added`);
});
$("add-me").addEventListener("click", () => {
  if (!me) return;
  const id = newId(); tab.people.push({ id, name: "Me", addr: me.address }); myId = id; render(); toast("You're on the tab");
});
$("expense-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const err = $("expense-error");
  const amount = parsePas($<HTMLInputElement>("expense-amount").value.replace(",", "."));
  if (!tab.people.length) { err.textContent = "Add at least one person first."; return; }
  if (amount === null || amount <= 0n) { err.textContent = "Enter an amount, like 42.50."; $("expense-amount").focus(); return; }
  if (!person(payer)) { err.textContent = "Choose who paid."; return; }
  err.textContent = "";
  const id = newId();
  tab.expenses.push({ id, what: $<HTMLInputElement>("expense-what").value.trim() || "Item", amount, payer });
  freshItem = id;
  $<HTMLInputElement>("expense-amount").value = ""; $<HTMLInputElement>("expense-what").value = "";
  render(); $("expense-amount").focus();
});
document.addEventListener("click", (ev) => {
  const t = (ev.target as HTMLElement).closest<HTMLElement>("[data-del-person],[data-del-expense],[data-payer]");
  if (!t) return;
  if (t.dataset.payer) { payer = t.dataset.payer; render(); return; }
  if (t.dataset.delPerson) {
    const id = t.dataset.delPerson, n = nameOf(id);
    if ((tab.expenses.some((e) => e.payer === id) || tab.payments.some((x) => x.from === id || x.to === id)) && !confirm(`Remove ${n} and the items they paid for?`)) return;
    tab.people = tab.people.filter((p) => p.id !== id);
    tab.expenses = tab.expenses.filter((e) => e.payer !== id);
    tab.payments = tab.payments.filter((x) => x.from !== id && x.to !== id);
    render(); toast(`${n} removed`);
  }
  if (t.dataset.delExpense) { tab.expenses = tab.expenses.filter((e) => e.id !== t.dataset.delExpense); render(); }
});
$("me").addEventListener("change", (e) => { myId = (e.target as HTMLSelectElement).value; render(); });
$("pay").addEventListener("click", openReview);
$("review-go").addEventListener("click", pay);
$("sample").addEventListener("click", () => {
  const a = newId(), b = newId(), c = newId();
  tab = { people: [{ id: a, name: "Ana" }, { id: b, name: "Ben" }, { id: c, name: "Chiara" }],
    expenses: [{ id: newId(), what: "Dinner at the harbour", amount: parsePas("84")!, payer: a }, { id: newId(), what: "Taxi home", amount: parsePas("18.60")!, payer: b }, { id: newId(), what: "Gelato", amount: parsePas("9")!, payer: c }], payments: [] };
  myId = ""; render(); toast("Sample tab loaded");
});
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(location.href); toast("Link copied"); }
  catch { prompt("Copy this link", location.href); }
});
$("reset").addEventListener("click", () => { if (confirm("Start a new, empty tab? This one stays in any link you've shared.")) { tab = { people: [], expenses: [], payments: [] }; myId = ""; justPaid.clear(); render(); } });

render();
connectHost().catch((e) => setChip(false, `Polkadot app connection failed: ${(e as Error).message}`));

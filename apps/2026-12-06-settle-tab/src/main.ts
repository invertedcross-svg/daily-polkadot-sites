import { SignerManager, type SignerAccount } from "@parity/product-sdk-signer";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { batchSubmitAndWatch, submitAndWatch } from "@parity/product-sdk-tx";
import { getSs58AddressInfo } from "polkadot-api";
import site from "../site.json";
import { balances, settle, parsePas, formatPas, type Transfer } from "./settle";
import { load, save, newId, type Tab } from "./state";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let tab: Tab = load();
let me: SignerAccount | null = null;
const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
let chain: Awaited<ReturnType<typeof openChain>> | null = null;
let myId = "";
let busy = false;

const validAddr = (a: string) => { try { return getSs58AddressInfo(a).isValid; } catch { return false; } };
const nameOf = (id: string) => tab.people.find((p) => p.id === id)?.name ?? "?";

function myTransfers(): Transfer[] {
  return settle(balances(tab.people, tab.expenses, tab.payments)).filter((t) => t.from === myId);
}

function render() {
  save(tab);
  $("people").innerHTML = tab.people.map((p) => `<li><span>${esc(p.name)}${p.addr ? `<br><span class="addr">${esc(p.addr)}</span>` : ""}</span><button class="x" data-del-person="${p.id}" aria-label="Remove ${esc(p.name)}">✕</button></li>`).join("");
  const opts = tab.people.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  $<HTMLSelectElement>("expense-payer").innerHTML = opts || `<option value="">Add people first</option>`;
  $("expenses").innerHTML = tab.expenses.map((e) => `<li><span>${esc(e.what)} <span class="addr">paid by ${esc(nameOf(e.payer))}</span></span><span class="amt">${formatPas(e.amount)} <button class="x" data-del-expense="${e.id}" aria-label="Remove ${esc(e.what)}">✕</button></span></li>`).join("");
  $("expenses").innerHTML += tab.payments.map((t) => `<li><span class="ok">${esc(nameOf(t.from))} paid ${esc(nameOf(t.to))}</span><span class="amt">${formatPas(t.amount)}</span></li>`).join("");
  const total = tab.expenses.reduce((s, e) => s + e.amount, 0n);
  $("total").textContent = tab.expenses.length && tab.people.length ? `Total ${formatPas(total)}, about ${formatPas(total / BigInt(tab.people.length))} each.` : "";

  const plan = settle(balances(tab.people, tab.expenses, tab.payments));
  $("settlements").innerHTML = plan.length
    ? plan.map((t) => `<li><span>${esc(nameOf(t.from))} → ${esc(nameOf(t.to))}</span><span class="amt">${formatPas(t.amount)}</span></li>`).join("")
    : `<li><span class="hint">${tab.expenses.length ? "Everyone is square." : "Add an expense to see who owes whom."}</span></li>`;

  const meSel = $<HTMLSelectElement>("me");
  if (!tab.people.some((p) => p.id === myId)) myId = tab.people.find((p) => me && p.addr === me.address)?.id ?? "";
  meSel.innerHTML = `<option value="">Choose…</option>` + opts;
  meSel.value = myId;
  $<HTMLButtonElement>("add-me").hidden = !me || tab.people.some((p) => p.addr === me!.address);
  updatePay();
}

function updatePay() {
  const btn = $<HTMLButtonElement>("pay");
  const mine = myTransfers();
  const missing = mine.filter((t) => !tab.people.find((p) => p.id === t.to)?.addr);
  const status = $("pay-status");
  if (!me) { btn.disabled = true; status.textContent = "Open this page in the Polkadot app to pay from your account."; return; }
  if (!myId) { btn.disabled = true; status.textContent = "Pick who you are to see what you owe."; return; }
  if (!mine.length) { btn.disabled = true; status.textContent = "You don't owe anyone on this tab."; return; }
  if (missing.length) { btn.disabled = true; status.textContent = `Add a Paseo address for ${missing.map((t) => nameOf(t.to)).join(", ")} to pay.`; return; }
  btn.disabled = busy || !chain;
  btn.textContent = `Pay ${formatPas(mine.reduce((s, t) => s + t.amount, 0n))} in ${mine.length} payment${mine.length > 1 ? "s" : ""}`;
  if (!busy) status.textContent = chain ? "" : "Connecting to Paseo…";
}

async function pay() {
  if (!me || !chain || busy) return;
  const mine = myTransfers();
  const status = $("pay-status");
  busy = true; updatePay();
  status.className = "hint"; status.textContent = "Waiting for you to approve in the Polkadot app…";
  try {
    const calls = mine.map((t) => chain!.assetHub.tx.Balances.transfer_keep_alive({
      dest: { type: "Id", value: tab.people.find((p) => p.id === t.to)!.addr! },
      value: t.amount,
    }));
    const onStatus = (s: string) => { if (s === "broadcasting" || s === "in-block") status.textContent = s === "in-block" ? "Included in a block…" : "Sending…"; };
    const res = calls.length === 1
      ? await submitAndWatch(calls[0], me.getSigner(), { onStatus })
      : await batchSubmitAndWatch(calls, chain.assetHub, me.getSigner(), { mode: "batch_all", onStatus });
    if (res.ok) {
      status.className = "hint ok";
      status.textContent = `Paid in block #${res.value.block.number}.`;
      tab.payments.push(...mine);
    } else {
      status.className = "hint err"; status.textContent = `Payment failed: ${res.error.message}`;
    }
  } catch (e) {
    status.className = "hint err"; status.textContent = `Payment failed: ${(e as Error).message}`;
  } finally {
    busy = false; render();
  }
}

async function connectHost() {
  const hostEl = $("host");
  const manager = new SignerManager({ ss58Prefix: 0, dappName: "settle-tab", hostTimeout: 6000, maxRetries: 1 });
  const res = await manager.connect();
  if (!res.ok) { hostEl.textContent = "Not inside the Polkadot app. You can still plan the tab and share the link."; return; }
  const acct = await manager.getProductAccount(site.name, 0);
  if (!acct.ok) { hostEl.textContent = `Polkadot app found, but it didn't share an account: ${acct.error.message}`; return; }
  me = acct.value;
  hostEl.classList.add("ok");
  hostEl.innerHTML = `Connected to the Polkadot app.<br><span class="addr">Your address here: ${esc(me.address)}</span>`;
  render();
  try {
    chain = await openChain();
    const info = await chain.assetHub.query.System.Account.getValue(me.address);
    hostEl.innerHTML += `<br><span class="addr">Balance: ${formatPas(info.data.free)}</span>`;
  } catch (e) {
    $("pay-status").textContent = `Couldn't reach Paseo: ${(e as Error).message}`;
  }
  updatePay();
}

$("person-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const name = $<HTMLInputElement>("person-name").value.trim();
  const addr = $<HTMLInputElement>("person-addr").value.trim();
  if (!name) return;
  if (addr && !validAddr(addr)) { $<HTMLInputElement>("person-addr").setCustomValidity("Not a valid address"); $<HTMLInputElement>("person-addr").reportValidity(); return; }
  tab.people.push({ id: newId(), name, addr: addr || undefined });
  (ev.target as HTMLFormElement).reset();
  render();
});
$("person-addr").addEventListener("input", (e) => (e.target as HTMLInputElement).setCustomValidity(""));
$("add-me").addEventListener("click", () => {
  if (!me) return;
  const id = newId();
  tab.people.push({ id, name: "Me", addr: me.address });
  myId = id; render();
});
$("expense-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const amount = parsePas($<HTMLInputElement>("expense-amount").value);
  const payer = $<HTMLSelectElement>("expense-payer").value;
  if (amount === null || amount <= 0n || !payer) return;
  tab.expenses.push({ id: newId(), what: $<HTMLInputElement>("expense-what").value.trim(), amount, payer });
  (ev.target as HTMLFormElement).reset();
  render();
});
document.addEventListener("click", (ev) => {
  const t = ev.target as HTMLElement;
  if (t.dataset.delPerson) { tab.people = tab.people.filter((p) => p.id !== t.dataset.delPerson); tab.expenses = tab.expenses.filter((e) => e.payer !== t.dataset.delPerson); tab.payments = tab.payments.filter((x) => x.from !== t.dataset.delPerson && x.to !== t.dataset.delPerson); render(); }
  if (t.dataset.delExpense) { tab.expenses = tab.expenses.filter((e) => e.id !== t.dataset.delExpense); render(); }
});
$("me").addEventListener("change", (e) => { myId = (e.target as HTMLSelectElement).value; updatePay(); });
$("pay").addEventListener("click", pay);
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(location.href); $("copy").textContent = "Copied"; }
  catch { prompt("Copy this link", location.href); }
  setTimeout(() => ($("copy").textContent = "Copy link"), 1500);
});
$("reset").addEventListener("click", () => { if (confirm("Clear this tab?")) { tab = { people: [], expenses: [], payments: [] }; myId = ""; render(); } });

render();
connectHost().catch((e) => ($("host").textContent = `Polkadot app connection failed: ${(e as Error).message}`));

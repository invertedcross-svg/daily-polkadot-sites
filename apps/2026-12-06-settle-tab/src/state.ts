import type { Person, Expense, Transfer } from "./settle";

export interface Tab { people: Person[]; expenses: Expense[]; payments: Transfer[] }
interface Wire { p: [string, string, string?][]; e: [string, string, string, string][]; t?: [string, string, string][] }

const KEY = "settle-tab:last";

export function encode(tab: Tab): string {
  const w: Wire = {
    p: tab.people.map((p) => (p.addr ? [p.id, p.name, p.addr] : [p.id, p.name])),
    e: tab.expenses.map((e) => [e.id, e.what, e.amount.toString(), e.payer]),
    t: tab.payments.map((t) => [t.from, t.to, t.amount.toString()]),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(w));
  let bin = ""; bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decode(s: string): Tab | null {
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    const w = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as Wire;
    return {
      people: w.p.map(([id, name, addr]) => ({ id, name: String(name).slice(0, 24), addr: addr || undefined })),
      expenses: w.e.map(([id, what, amount, payer]) => ({ id, what: String(what).slice(0, 40), amount: BigInt(amount), payer })),
      payments: (w.t ?? []).map(([from, to, amount]) => ({ from, to, amount: BigInt(amount) })),
    };
  } catch { return null; }
}

export function load(): Tab {
  const fromHash = location.hash.length > 1 ? decode(location.hash.slice(1)) : null;
  if (fromHash) return fromHash;
  try { const s = localStorage.getItem(KEY); if (s) { const t = decode(s); if (t) return t; } } catch { /* storage unavailable */ }
  return { people: [], expenses: [], payments: [] };
}

export function save(tab: Tab): string {
  const s = encode(tab);
  history.replaceState(null, "", `#${s}`);
  try { localStorage.setItem(KEY, s); } catch { /* storage unavailable */ }
  return s;
}

export const newId = () => Math.random().toString(36).slice(2, 8);

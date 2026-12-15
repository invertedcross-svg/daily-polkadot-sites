// Money is kept in whole minor units (cents, pence) as plain integers. Nothing is paid on
// chain: the rent is just a number the group agrees on.

export const CURRENCIES = ["EUR", "GBP", "USD", "CHF", "PLN", "CZK", "SEK", "DKK", "NOK", "HUF", "CAD", "AUD", "JPY", "INR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export function isCurrency(c: unknown): c is Currency {
  return typeof c === "string" && (CURRENCIES as readonly string[]).includes(c);
}

/** Digits after the point for a currency (2 for EUR, 0 for JPY and HUF in practice). */
export function minorDigits(c: Currency): number {
  if (c === "JPY" || c === "HUF") return 0;
  return 2;
}

const fmtCache = new Map<string, Intl.NumberFormat>();
function formatter(c: Currency, whole: boolean, locale?: string): Intl.NumberFormat {
  const key = `${c}|${whole}|${locale ?? ""}`;
  let f = fmtCache.get(key);
  if (!f) {
    const d = minorDigits(c);
    f = new Intl.NumberFormat(locale, { style: "currency", currency: c, minimumFractionDigits: whole ? 0 : d, maximumFractionDigits: whole ? 0 : d });
    fmtCache.set(key, f);
  }
  return f;
}

/** 61250 EUR -> "€612.50"; with whole=true and no cents, "€612". */
export function fmt(minor: number, c: Currency, opts: { whole?: boolean; sign?: boolean; locale?: string } = {}): string {
  const d = minorDigits(c);
  const major = minor / 10 ** d;
  const whole = opts.whole === true && Number.isInteger(major);
  const s = formatter(c, whole, opts.locale).format(Math.abs(major));
  if (opts.sign) return (minor > 0 ? "+" : minor < 0 ? "−" : "±") + s;
  return minor < 0 ? "−" + s : s;
}

/** Just the symbol, for input prefixes: "€", "£", "CHF". */
export function symbol(c: Currency, locale?: string): string {
  const part = formatter(c, true, locale).formatToParts(0).find((p) => p.type === "currency");
  return part?.value ?? c;
}

/**
 * Parse what a person typed ("612.5", "612,50", "1 200", "€1,200.00") into minor units.
 * Returns null when it isn't a non-negative amount.
 */
export function parse(text: string, c: Currency): number | null {
  const d = minorDigits(c);
  const t = text.replace(/[^\d.,]/g, "");
  if (!t) return null;
  const lastSep = Math.max(t.lastIndexOf("."), t.lastIndexOf(","));
  let intPart = t;
  let frac = "";
  if (lastSep >= 0) {
    const after = t.slice(lastSep + 1);
    // A separator followed by exactly three digits with no other decimal part is a thousands mark.
    if (after.length === 3 && d < 3) {
      intPart = t.replace(/[.,]/g, "");
    } else {
      intPart = t.slice(0, lastSep).replace(/[.,]/g, "");
      frac = after;
    }
  }
  if (frac.length > d) return null;
  const n = Number(intPart || "0") * 10 ** d + Number((frac + "0".repeat(d)).slice(0, d) || "0");
  return Number.isSafeInteger(n) ? n : null;
}

/** Major-unit string for an input field, without symbol or grouping: 61250 -> "612.50". */
export function plain(minor: number, c: Currency): string {
  const d = minorDigits(c);
  if (d === 0) return String(minor);
  const sign = minor < 0 ? "-" : "";
  const a = Math.abs(minor);
  return `${sign}${Math.floor(a / 10 ** d)}.${String(a % 10 ** d).padStart(d, "0")}`;
}

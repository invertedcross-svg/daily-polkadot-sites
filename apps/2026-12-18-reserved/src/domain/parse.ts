// What a message in the booking chat asks for, in English or Spanish, the way people text a
// restaurant on WhatsApp: "table for 4 sat 8pm", "mesa para 4 el sábado a las 8", "make it 6",
// "somos 6", "running 15 late", "llegamos 15 min tarde", "cancel", "1". Anything that isn't a
// request is a message for the restaurant. Restaurant owners also get short commands for their
// book ("today", "arrived 12", "no-show 12", "reply 12 see you then"). Pure: no clock; days come
// back as references ("saturday", "tomorrow") that resolveDay turns into a date.

export type Lang = "en" | "es";
export type DayRef = { offset: number } | { weekday: number } | { month: number; day: number };

export type Intent =
  | { kind: "book"; party: number | null; day: DayRef | null; minute: number | null }
  | { kind: "party"; party: number }
  | { kind: "time"; day: DayRef | null; minute: number }
  | { kind: "late"; mins: number }
  | { kind: "cancel" }
  | { kind: "coming" }
  | { kind: "pick"; n: number }
  | { kind: "list" }
  | { kind: "help" }
  | { kind: "today" }
  | { kind: "arrived"; id: number }
  | { kind: "no-show"; id: number }
  | { kind: "reply"; id: number; text: string }
  | { kind: "restaurant-cancel"; id: number }
  | { kind: "message"; text: string };

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  uno: 1, una: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
  couple: 2, pareja: 2,
};
const WEEKDAYS: [RegExp, number][] = [
  [/^(mon|monday|lun|lunes)$/, 0], [/^(tue|tues|tuesday|mar|martes)$/, 1], [/^(wed|weds|wednesday|mie|miercoles)$/, 2],
  [/^(thu|thur|thurs|thursday|jue|jueves)$/, 3], [/^(fri|friday|vie|viernes)$/, 4], [/^(sat|saturday|sab|sabado)$/, 5],
  [/^(sun|sunday|dom|domingo)$/, 6],
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Lower case, accents off, punctuation to spaces (keeping ":" inside times). */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[\u00bf\u00a1!?,;"\u201c\u201d()]/g, " ").replace(/(\d)\.(\d\d)/g, "$1:$2").replace(/\s+/g, " ").trim();
}

const ES_HINTS = /\b(mesa|para|personas|somos|seremos|manana|hoy|esta noche|sabado|domingo|lunes|martes|miercoles|jueves|viernes|las|tarde|cancelar|cancela|reserva|reservar|hola|gracias|llegamos|llego|vamos|quiero|podemos|ahora|si)\b/;
export const langOf = (text: string): Lang => (ES_HINTS.test(normalize(text)) ? "es" : "en");

const num = (w: string): number | null => (/^\d{1,2}$/.test(w) ? Number(w) : NUMBER_WORDS[w] ?? null);

/** "8pm", "8:30 pm", "20:30", "8h30", "a las 8", "at 7", "noon": minute of the day, or null. */
export function parseTime(t: string): number | null {
  const s = normalize(t);
  if (/\b(noon|mediodia)\b/.test(s)) return 720;
  let m = /\b(\d{1,2})(?::|h)(\d{2})\s*(am|pm|a m|p m)?\b/.exec(s);
  if (m) return fix(+m[1], +m[2], m[3]);
  m = /\b(\d{1,2})\s*(am|pm|a m|p m)\b/.exec(s);
  if (m) return fix(+m[1], 0, m[2]);
  m = /\b(?:at|a las|a la|las|around|sobre las|@)\s+(\d{1,2}|[a-z]+)\b(?:\s+(?:y media|thirty|and a half))?/.exec(s);
  if (m) {
    const h = num(m[1]);
    if (h !== null && h >= 1 && h <= 23) return fix(h, /y media|thirty|and a half/.test(m[0]) ? 30 : 0, undefined);
  }
  return null;
  function fix(h: number, min: number, ampm: string | undefined): number | null {
    if (min > 59 || h > 23) return null;
    const pm = ampm?.replace(/\s/g, "");
    if (pm === "am") return h === 12 ? min : h * 60 + min;
    if (pm === "pm") return (h % 12 + 12) * 60 + min;
    // No am/pm: a restaurant evening reading, so 1 to 11 are afternoon or evening.
    return (h >= 1 && h <= 11 ? h + 12 : h) * 60 + min;
  }
}

/** "for 4", "4 people", "party of 4", "para 4", "4 personas", "somos 4", "table for four". */
export function parseParty(t: string): number | null {
  const s = normalize(t);
  const w = "(\\d{1,2}|[a-z]+)";
  const pats = [
    new RegExp(`\\b(?:for|para|party of|table of|mesa de|mesa para)\\s+${w}\\b(?!\\s*(?::|am|pm|h\\d|min))`),
    new RegExp(`\\b${w}\\s+(?:people|persons|guests|pax|personas|adultos|of us|de nosotros)\\b`),
    new RegExp(`\\b(?:we are|we're|were|now|somos|seremos|ahora somos|make it|hazla|que sean|cambia a)\\s+${w}\\b(?!\\s*(?::|am|pm|h\\d|min))`),
  ];
  for (const p of pats) {
    const m = p.exec(s);
    if (!m) continue;
    if (/^\s*(?:de\s+)?[a-z]{3}/.test(s.slice(m.index + m[0].length)) && monthOf(s.slice(m.index + m[0].length).trim().replace(/^de\s+/, "").slice(0, 3)) !== null) continue;
    const n = num(m[1]);
    if (n !== null && n >= 1 && n <= 40) return n;
  }
  return null;
}

/** "today", "tonight", "tomorrow", "sat", "el sábado", "19 dec", "dec 19", "19/12". */
export function parseDay(t: string): DayRef | null {
  const s = normalize(t);
  if (/\b(today|tonight|hoy|esta noche)\b/.test(s)) return { offset: 0 };
  if (/\b(tomorrow|tmrw|tmr|manana)\b/.test(s) && !/\bde la manana\b/.test(s)) return { offset: 1 };
  if (/\b(pasado manana|day after tomorrow)\b/.test(s)) return { offset: 2 };
  let m = /\b(\d{1,2})\s*(?:de\s+)?([a-z]{3})[a-z]*\b/.exec(s);
  if (m) {
    const mon = monthOf(m[2]);
    if (mon !== null && +m[1] >= 1 && +m[1] <= 31) return { month: mon + 1, day: +m[1] };
  }
  m = /\b([a-z]{3})[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b(?!\s*(?::|am|pm|people|personas))/.exec(s);
  if (m) {
    const mon = monthOf(m[1]);
    if (mon !== null && +m[2] >= 1 && +m[2] <= 31) return { month: mon + 1, day: +m[2] };
  }
  m = /\b(\d{1,2})\/(\d{1,2})\b/.exec(s);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return { month: +m[2], day: +m[1] };
  for (const word of s.split(" ")) for (const [re, d] of WEEKDAYS) if (re.test(word)) return { weekday: d };
  return null;
}

function monthOf(word: string): number | null {
  const i = MONTHS.indexOf(word);
  if (i >= 0) return i;
  const j = MESES.indexOf(word);
  return j >= 0 ? j : null;
}

/** "late 15", "running 15 min late", "15 minutes late", "llegamos 15 min tarde", "running late". */
export function parseLate(t: string): number | null {
  const s = normalize(t);
  if (!/\b(late|tarde|retraso|delayed|behind|atrasad[oa]s?)\b/.test(s)) return null;
  if (/\b(tarde)\b/.test(s) && !/\b(llego|llegamos|llegare|llegaremos|vamos|voy|retraso|min|minutos|un poco)\b/.test(s)) return null;
  let n: number | null = null;
  for (const w of s.split(" ")) {
    const v = num(w.replace(/(min|mins|m)$/, ""));
    if (v !== null && w !== "un" && w !== "una") { n = v; break; }
  }
  const mins = n !== null && n >= 1 && n <= 90 ? n : 15;
  return Math.min(45, Math.max(5, Math.round(mins / 5) * 5));
}

export function parse(text: string, restaurantSide = false): Intent {
  const s = normalize(text);
  if (!s) return { kind: "help" };
  if (restaurantSide) {
    let m = /^(?:today|tonight|hoy|plan)$/.exec(s);
    if (m) return { kind: "today" };
    m = /^(?:arrived|here|seated|llegaron|llego|sentados?)\s+#?(\d{1,6})$/.exec(s);
    if (m) return { kind: "arrived", id: +m[1] };
    m = /^(?:no ?show|no-show|noshow|no vinieron|no vino)\s+#?(\d{1,6})$/.exec(s);
    if (m) return { kind: "no-show", id: +m[1] };
    m = /^(?:cancel|cancelar)\s+#?(\d{1,6})$/.exec(s);
    if (m) return { kind: "restaurant-cancel", id: +m[1] };
    const r = /^(?:reply|r|responder|resp)\s+#?(\d{1,6})\s+([\s\S]+)$/i.exec(text.trim());
    if (r) return { kind: "reply", id: +r[1], text: r[2].trim() };
  }
  if (/^\d{1,2}$/.test(s)) return { kind: "pick", n: Number(s) };
  if (/^(help|ayuda|menu|\?)$/.test(s)) return { kind: "help" };
  if (/\b(my bookings|my reservations|bookings|mis reservas|reservas)\b/.test(s) && s.split(" ").length <= 3) return { kind: "list" };
  if (/^(yes|yep|yeah|confirm|confirmed|si|vale|ok|okay|we'll be there|we will be there|alli estaremos|confirmo|confirmado|see you then)\b/.test(s) && s.split(" ").length <= 5) return { kind: "coming" };
  if (/\b(cancel|cancelar|cancela|anular|can't make it|cant make it|won't make it|no podemos ir|no podremos ir|no vamos a poder)\b/.test(s)) return { kind: "cancel" };
  const late = parseLate(text);
  if (late !== null) return { kind: "late", mins: late };
  const party = parseParty(text);
  const minute = parseTime(text);
  const day = parseDay(text);
  const bookWords = /\b(table|book|reserve|reservation|booking|mesa|reservar|reserva|tienen sitio|any room|space for)\b/.test(s);
  if (bookWords || (party !== null && (minute !== null || day !== null))) return { kind: "book", party, day, minute };
  if (party !== null && /\b(make it|now|instead|ahora|cambia|change|somos|we are|we're|seremos)\b/.test(s)) return { kind: "party", party };
  if (minute !== null && /\b(move|instead|change|cambiar|cambia|mejor|later|earlier|push|mas tarde|mas temprano|can we do|could we do|podemos)\b/.test(s)) return { kind: "time", day, minute };
  return { kind: "message", text: text.trim().slice(0, 500) };
}

/** A DayRef as a local date, counting from today's local date ("2026-12-18", Monday = 0 weekday). */
export function resolveDay(ref: DayRef, today: string, todayWeekday: number): string {
  const [y, m, d] = today.split("-").map(Number);
  const at = (days: number) => {
    const t = new Date(Date.UTC(y, m - 1, d + days));
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
  };
  if ("offset" in ref) return at(ref.offset);
  if ("weekday" in ref) return at((ref.weekday - todayWeekday + 7) % 7);
  // A date: this year, or next year when it has already passed.
  const yr = ref.month < m || (ref.month === m && ref.day < d) ? y + 1 : y;
  return `${yr}-${String(ref.month).padStart(2, "0")}-${String(ref.day).padStart(2, "0")}`;
}

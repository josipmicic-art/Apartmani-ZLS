export const TZ = "Europe/Zagreb";

/** Današnji datum u Zagrebu kao "YYYY-MM-DD". */
export function todayISO(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
}

/** Ponedjeljak tjedna kojem pripada datum. */
export function startOfWeek(iso: string): string {
  const d = new Date(iso + "T12:00:00Z");
  const dow = (d.getUTCDay() + 6) % 7;
  return addDays(iso, -dow);
}

export function startOfMonth(iso: string): string {
  return iso.slice(0, 8) + "01";
}

export function daysInMonth(iso: string): number {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Zagrebačko lokalno vrijeme (datum + "HH:MM") kao Date (UTC trenutak). */
export function zagrebDateTime(iso: string, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const guess = new Date(`${iso}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`);
  const offsetMin = tzOffsetMinutes(guess);
  return new Date(guess.getTime() - offsetMin * 60000);
}

function tzOffsetMinutes(d: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUTC = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.round((asUTC - d.getTime()) / 60000);
}

/** Unix timestamp (sekunde) iz Rentlia u datum "YYYY-MM-DD". */
export function unixToISODate(ts: number): string {
  const ms = ts > 1e12 ? ts : ts * 1000;
  // +12 h kako bi ponoć po UTC-u ili po lokalnom vremenu pala na isti dan
  return new Date(ms + 12 * 3600 * 1000).toISOString().slice(0, 10);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("hr-HR", { timeZone: "UTC", ...opts });

/** "subota, 10. srpnja 2027." */
export function longDate(iso: string): string {
  return fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(iso + "T12:00:00Z"));
}
/** "10. 7." */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}.`;
}
/** "Sub" */
export function weekdayShort(iso: string): string {
  const s = fmt({ weekday: "short" }).format(new Date(iso + "T12:00:00Z")).replace(".", "");
  return s.charAt(0).toUpperCase() + s.slice(1, 3);
}
/** "Subota" */
export function weekdayLong(iso: string): string {
  const s = fmt({ weekday: "long" }).format(new Date(iso + "T12:00:00Z"));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/** "Srpanj 2027" */
export function monthTitle(iso: string): string {
  const s = fmt({ month: "long", year: "numeric" }).format(new Date(iso + "T12:00:00Z")).replace(".", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/** "11:40" u Zagrebu */
export function timeOf(ts: string | null | undefined): string {
  if (!ts) return "";
  return new Intl.DateTimeFormat("hr-HR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
}

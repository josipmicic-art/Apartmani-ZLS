import { addDays, shortDate, timeOf, todayISO, weekdayShort } from "./dates";
import type { Cleaning } from "./types";

/** "10:00 – 15:00", "10:00 – sutra 15:00", "10:00 – pet 12. 7. 15:00", "od 10:00" */
export function cleaningWindow(c: Pick<Cleaning, "date" | "window_start" | "window_end" | "next_arrival">): string {
  const start = timeOf(c.window_start);
  if (!c.window_end || !c.next_arrival) return `od ${start}`;
  const end = timeOf(c.window_end);
  if (c.next_arrival === c.date) return `${start} – ${end}`;
  if (c.next_arrival === addDays(c.date, 1)) return `${start} – sutra ${end}`;
  return `${start} – ${weekdayShort(c.next_arrival).toLowerCase()} ${shortDate(c.next_arrival)} ${end}`;
}

/** Je li čišćenje hitno (idući gost dolazi isti dan). */
export function isTight(c: Pick<Cleaning, "date" | "next_arrival">): boolean {
  return c.next_arrival === c.date;
}

export function dayLabel(iso: string, today = todayISO()): string {
  if (iso === today) return "Danas";
  if (iso === addDays(today, 1)) return "Sutra";
  if (iso === addDays(today, -1)) return "Jučer";
  return `${weekdayShort(iso)} ${shortDate(iso)}`;
}

export function eur(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "–";
  return new Intl.NumberFormat("hr-HR", { maximumFractionDigits: n % 1 ? 2 : 0 }).format(n) + " €";
}

/** "Anna Müller" -> "A. Müller" */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0][0]}. ${parts.slice(1).join(" ")}`;
}

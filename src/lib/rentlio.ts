import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, todayISO, unixToISODate } from "./dates";
import { regenerateCleanings } from "./cleanings";

const BASE = "https://api.rentl.io/v1";

/** Rentlio API (samo čitanje). Ključ dolazi isključivo iz varijable okruženja na serveru. */
async function rentlioGet<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const key = process.env.RENTLIO_API_KEY;
  if (!key) throw new Error("Rentlio ključ nije postavljen (RENTLIO_API_KEY).");
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url, { headers: { ApiKey: key, Accept: "application/json" }, cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Rentlio ${path}: HTTP ${res.status}${res.status === 403 ? " (neispravan ključ)" : ""}`);
  }
  return res.json() as Promise<T>;
}

interface ListResponse<T> { data: T[]; total?: number; perPage?: number }

export interface RentlioUnit { id: number; propertiesId: number; name: string }
interface RentlioProperty { id: number; name: string }
export interface RentlioReservation {
  id: number;
  unitsId: number;
  arrivalDate: number;
  departureDate: number;
  guestName?: string;
  guest?: { name?: string };
  adults?: number;
  childrenAbove12?: number;
  childrenUnder12?: number;
  status?: number;
  otaChannelName?: string | null;
  salesChannelName?: string | null;
  note?: string | null;
}
interface RentlioStatus { id: number; name: string }

async function listAll<T>(path: string, params: Record<string, string | number> = {}): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 50; page++) {
    const res = await rentlioGet<ListResponse<T>>(path, { ...params, page });
    const rows = res.data ?? [];
    out.push(...rows);
    const total = res.total ?? out.length;
    if (rows.length === 0 || out.length >= total) break;
  }
  return out;
}

export async function listRentlioUnits(): Promise<(RentlioUnit & { propertyName: string })[]> {
  const props = await listAll<RentlioProperty>("/properties");
  const units: (RentlioUnit & { propertyName: string })[] = [];
  for (const p of props) {
    const us = await listAll<RentlioUnit>(`/properties/${p.id}/units`);
    units.push(...us.map((u) => ({ ...u, propertyName: p.name })));
  }
  return units;
}

let canceledStatusCache: Set<number> | null = null;
/** Statusi rezervacija čiji naziv sadrži "cancel"/"otkaz" smatraju se otkazanima. */
async function canceledStatuses(): Promise<Set<number>> {
  if (canceledStatusCache) return canceledStatusCache;
  const fromEnv = (process.env.RENTLIO_CANCELED_STATUSES ?? "").split(",").map((s) => Number(s.trim())).filter(Boolean);
  const set = new Set<number>(fromEnv);
  try {
    const res = await rentlioGet<ListResponse<RentlioStatus> | RentlioStatus[]>("/reservations/statuses");
    const rows = Array.isArray(res) ? res : res.data ?? [];
    rows.filter((s) => /cancel|otkaz|storn/i.test(s.name)).forEach((s) => set.add(s.id));
  } catch {
    // ako popis statusa nije dostupan, oslanjamo se na webhook "reservation-canceled" i varijablu okruženja
  }
  canceledStatusCache = set;
  return set;
}

/** Sprema jednu rezervaciju iz Rentlia u bazu. Vraća id apartmana ako je poznat. */
export async function upsertReservation(
  db: SupabaseClient,
  r: RentlioReservation,
  opts: { forceCanceled?: boolean } = {},
): Promise<string | null> {
  const cancelSet = await canceledStatuses();
  const { data: unit } = await db.from("units").select("id").eq("rentlio_unit_id", r.unitsId).maybeSingle();
  const canceled = opts.forceCanceled || (r.status != null && cancelSet.has(r.status));
  const row = {
    rentlio_id: r.id,
    rentlio_unit_id: r.unitsId,
    unit_id: unit?.id ?? null,
    guest_name: r.guestName ?? r.guest?.name ?? "",
    adults: r.adults ?? 0,
    children: (r.childrenAbove12 ?? 0) + (r.childrenUnder12 ?? 0),
    arrival: unixToISODate(r.arrivalDate),
    departure: unixToISODate(r.departureDate),
    status: r.status ?? null,
    canceled,
    channel: r.otaChannelName || r.salesChannelName || "",
    note: r.note ?? "",
    synced_at: new Date().toISOString(),
  };
  const { error } = await db.from("reservations").upsert(row, { onConflict: "rentlio_id" });
  if (error) throw new Error("Spremanje rezervacije: " + error.message);
  return unit?.id ?? null;
}

/** Puna sinkronizacija: rezervacije od prije 7 dana do 12 mjeseci unaprijed. */
export async function syncReservations(db: SupabaseClient, source: "cron" | "manual") {
  const from = addDays(todayISO(), -7);
  const to = addDays(todayISO(), 370);
  try {
    // dateFrom filtrira po dolasku, dateTo po odlasku; oba moraju biti postavljena
    const rows = await listAll<RentlioReservation>("/reservations", {
      dateFrom: addDays(from, -60),
      dateTo: to,
      perPage: 100,
      order_by: "arrivalDate",
      order_direction: "ASC",
    });
    const relevant = rows.filter((r) => unixToISODate(r.departureDate) >= from);
    for (const r of relevant) await upsertReservation(db, r);
    await regenerateCleanings(db);
    const msg = `Sinkronizirano ${relevant.length} rezervacija.`;
    await db.from("sync_log").insert({ source, ok: true, message: msg });
    return { ok: true, message: msg };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.from("sync_log").insert({ source, ok: false, message: msg });
    return { ok: false, message: msg };
  }
}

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

/** Izvuci popis iz odgovora bez obzira na omotač ({data: [...]}, [...], {items: [...]}…). */
function rowsOf<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === "object") {
    const o = res as Record<string, unknown>;
    for (const k of ["data", "items", "results", "properties", "units", "reservations"]) {
      if (Array.isArray(o[k])) return o[k] as T[];
      if (o[k] && typeof o[k] === "object" && Array.isArray((o[k] as Record<string, unknown>).data)) {
        return (o[k] as Record<string, unknown>).data as T[];
      }
    }
  }
  return [];
}

async function listAll<T>(path: string, params: Record<string, string | number> = {}): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 50; page++) {
    const res = await rentlioGet<unknown>(path, { ...params, page });
    const rows = rowsOf<T>(res);
    out.push(...rows);
    const total = (res as { total?: number })?.total ?? out.length;
    if (rows.length === 0 || out.length >= total) break;
  }
  return out;
}

/** Dijagnostika za Postavke: što Rentlio vraća (bez osobnih podataka). */
export async function rentlioDiagnostics(): Promise<string> {
  const describe = (res: unknown) => {
    if (Array.isArray(res)) return `popis (${res.length})`;
    if (res && typeof res === "object") {
      return "{" + Object.entries(res as Record<string, unknown>)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? `popis(${v.length})` : typeof v === "object" && v ? "objekt" : JSON.stringify(v)}`)
        .join(", ") + "}";
    }
    return String(res);
  };
  const props = await rentlioGet<unknown>("/properties");
  const lines = [`/properties → ${describe(props)}`];
  const ids = [...new Set([...rowsOf<{ id: number }>(props).map((p) => p.id), ...envPropertyIds()])];
  for (const id of ids.slice(0, 3)) {
    try {
      lines.push(`/properties/${id}/units → ${describe(await rentlioGet<unknown>(`/properties/${id}/units`))}`);
    } catch (e) {
      lines.push(`/properties/${id}/units → GREŠKA ${e instanceof Error ? e.message : e}`);
    }
  }
  const from = addDays(todayISO(), -30);
  const to = addDays(todayISO(), 365);
  for (const id of envPropertyIds()) {
    const units = await listRentlioUnits();
    const asProp = units.filter((u) => u.propertiesId === id);
    const asUnit = units.find((u) => u.id === id);
    lines.push(asProp.length
      ? `ID ${id} = objekt "${asProp[0].propertyName}" s jedinicama: ${asProp.map((u) => `${u.name} (#${u.id})`).join(", ")}`
      : asUnit ? `ID ${id} = jedinica "${asUnit.name}" u objektu "${asUnit.propertyName}"` : `ID ${id} nije pronađen među ${units.length} jedinica`);
  }
  for (const id of envPropertyIds()) {
    const ours = (await listRentlioUnits()).filter((u) => u.propertiesId === id).slice(0, 3);
    for (const u of ours) {
      const res = await rentlioGet<unknown>("/reservations", { unitsId: u.id, perPage: 100, order_by: "arrivalDate", order_direction: "DESC" });
      const rows = rowsOf<RentlioReservation>(res);
      const mine = rows.filter((r) => Number(r.unitsId) === u.id);
      const dates = mine.map((r) => unixToISODate(r.arrivalDate)).sort();
      lines.push(`${u.name}: ${describe(res)}, od toga ove jedinice ${mine.length}${dates.length ? `, dolasci ${dates[0]} … ${dates[dates.length - 1]}` : ""}, statusi: ${[...new Set(mine.map((r) => r.status))].join(",")}`);
    }
  }
  let resv = await rentlioGet<unknown>("/reservations", { dateFrom: from, dateTo: to, perPage: 5 });
  lines.push(`/reservations (${from} – ${to}) → ${describe(resv)}`);
  for (const id of envPropertyIds().slice(0, 1)) {
    resv = await rentlioGet<unknown>("/reservations", { dateFrom: from, dateTo: to, perPage: 5, propertiesId: id });
    lines.push(`/reservations?propertiesId=${id} → ${describe(resv)}`);
  }
  const r0 = rowsOf<Record<string, unknown>>(resv)[0];
  if (r0) lines.push(`prva rezervacija: unitsId=${r0.unitsId}, propertiesId=${r0.propertiesId}, unitName=${JSON.stringify(r0.unitName ?? "")}`);
  return lines.join("\n");
}

/** ID-jevi objekata iz varijable RENTLIO_PROPERTY_IDS (npr. "28766"), ako /properties ne vraća ništa. */
function envPropertyIds(): number[] {
  return (process.env.RENTLIO_PROPERTY_IDS ?? "").split(",").map((s) => Number(s.trim())).filter(Boolean);
}

async function getProperties(): Promise<RentlioProperty[]> {
  const props = await listAll<RentlioProperty>("/properties");
  const known = new Set(props.map((p) => p.id));
  for (const id of envPropertyIds()) if (!known.has(id)) props.push({ id, name: `Objekt ${id}` });
  return props;
}

type UnitWithProperty = RentlioUnit & { propertyName: string; preferred: boolean };
let unitsCache: { at: number; units: UnitWithProperty[] } | null = null;

/**
 * Sve jedinice s računa (račun može voditi desetke objekata). Rezultat se pamti 10 minuta.
 * Jedinice čiji objekt ili jedinica ima ID iz RENTLIO_PROPERTY_IDS idu na vrh popisa.
 */
export async function listRentlioUnits(): Promise<UnitWithProperty[]> {
  if (unitsCache && Date.now() - unitsCache.at < 10 * 60 * 1000) return unitsCache.units;
  const props = await getProperties();
  const wanted = new Set(envPropertyIds());
  const units: UnitWithProperty[] = [];
  // po 5 zahtjeva odjednom, zbog Rentlio ograničenja (15 zahtjeva/s)
  for (let i = 0; i < props.length; i += 5) {
    const batch = props.slice(i, i + 5);
    const results = await Promise.all(batch.map((p) => listAll<RentlioUnit>(`/properties/${p.id}/units`).catch(() => [])));
    results.forEach((us, j) => {
      const p = batch[j];
      us.forEach((u) => units.push({ ...u, propertyName: p.name, preferred: wanted.has(p.id) || wanted.has(u.id) }));
    });
  }
  units.sort((a, b) => Number(b.preferred) - Number(a.preferred) || a.propertyName.localeCompare(b.propertyName, "hr") || a.name.localeCompare(b.name, "hr"));
  unitsCache = { at: Date.now(), units };
  return units;
}

let canceledStatusCache: Set<number> | null = null;
/** Statusi rezervacija čiji naziv sadrži "cancel"/"otkaz" smatraju se otkazanima. */
async function canceledStatuses(): Promise<Set<number>> {
  if (canceledStatusCache) return canceledStatusCache;
  const fromEnv = (process.env.RENTLIO_CANCELED_STATUSES ?? "").split(",").map((s) => Number(s.trim())).filter(Boolean);
  const set = new Set<number>(fromEnv);
  try {
    const rows = rowsOf<RentlioStatus>(await rentlioGet<unknown>("/reservations/statuses"));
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
  if (!unit) return null; // rezervacija nije za naše apartmane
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

/** Rezervacije jedne jedinice čiji je odlazak nakon "from" (bez filtra po datumu, najnovije prvo). */
async function listUnitReservations(unitId: number, from: string): Promise<RentlioReservation[]> {
  const out: RentlioReservation[] = [];
  for (let page = 1; page <= 20; page++) {
    const rows = rowsOf<RentlioReservation>(await rentlioGet<unknown>("/reservations", {
      unitsId: unitId, perPage: 100, page, order_by: "arrivalDate", order_direction: "DESC",
    }));
    const mine = rows.filter((r) => Number(r.unitsId) === unitId);
    out.push(...mine.filter((r) => unixToISODate(r.departureDate) >= from));
    if (rows.length < 100 || mine.some((r) => unixToISODate(r.departureDate) < from)) break;
  }
  return out;
}

/** Puna sinkronizacija: rezervacije od prije 7 dana do 12 mjeseci unaprijed. */
export async function syncReservations(db: SupabaseClient, source: "cron" | "manual") {
  const from = addDays(todayISO(), -7);
  const to = addDays(todayISO(), 370);
  try {
    // dateFrom filtrira po dolasku, dateTo po odlasku; oba moraju biti postavljena
    const params = { dateFrom: addDays(from, -60), dateTo: to, perPage: 100, order_by: "arrivalDate", order_direction: "ASC" };
    let rows = await listAll<RentlioReservation>("/reservations", params);
    if (!rows.length) {
      for (const id of envPropertyIds()) rows = rows.concat(await listAll<RentlioReservation>("/reservations", { ...params, propertiesId: id }));
    }
    // Račun može voditi i tuđe objekte: spremamo samo rezervacije naših (povezanih) apartmana.
    const { data: linked } = await db.from("units").select("rentlio_unit_id").not("rentlio_unit_id", "is", null);
    const ours = new Set((linked ?? []).map((u: { rentlio_unit_id: number }) => Number(u.rentlio_unit_id)));
    let relevant = rows.filter((r) => ours.has(Number(r.unitsId)) && unixToISODate(r.departureDate) >= from);
    // Rentlio filtri po datumu ne vraćaju uvijek sve: dohvati i po jedinici, od najnovijih prema starijima
    for (const unitId of ours) {
      const perUnit = await listUnitReservations(unitId, from);
      relevant = relevant.concat(perUnit);
    }
    relevant = [...new Map(relevant.map((r) => [r.id, r])).values()];
    for (const r of relevant) await upsertReservation(db, r);
    await regenerateCleanings(db);
    const msg = ours.size
      ? `Sinkronizirano ${relevant.length} rezervacija.`
      : "Nijedan apartman nije povezan s Rentlio jedinicom (Objekti → apartman → Rentlio jedinica).";
    await db.from("sync_log").insert({ source, ok: true, message: msg });
    return { ok: true, message: msg };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.from("sync_log").insert({ source, ok: false, message: msg });
    return { ok: false, message: msg };
  }
}

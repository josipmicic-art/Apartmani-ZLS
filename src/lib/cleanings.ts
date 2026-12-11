import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, todayISO, zagrebDateTime } from "./dates";
import type { Reservation, Unit } from "./types";

async function getSetting(db: SupabaseClient, key: string, fallback: string) {
  const { data } = await db.from("settings").select("value").eq("key", key).maybeSingle();
  return data?.value || fallback;
}

/**
 * Iz rezervacija izračunava čišćenja: svaki odlazak gosta = jedno čišćenje,
 * od vremena odjave (10:00) do prijave idućeg gosta (15:00) u istom apartmanu.
 * Statusi koje je servis već postavio (potvrđeno, u tijeku, gotovo) se ne diraju.
 */
export async function regenerateCleanings(db: SupabaseClient) {
  const checkout = await getSetting(db, "checkout_time", "10:00");
  const checkin = await getSetting(db, "checkin_time", "15:00");
  const from = addDays(todayISO(), -7);

  const { data: units } = await db.from("units").select("id, area_m2");
  const { data: resv } = await db
    .from("reservations")
    .select("*")
    .gte("departure", from)
    .not("unit_id", "is", null)
    .order("arrival");

  const all = (resv ?? []) as Reservation[];
  const active = all.filter((r) => !r.canceled);
  const areaByUnit = new Map((units as Pick<Unit, "id" | "area_m2">[] | null ?? []).map((u) => [u.id, u.area_m2]));

  const rows = active.map((r) => {
    const next = active.find((n) => n.unit_id === r.unit_id && n.id !== r.id && n.arrival >= r.departure);
    return {
      unit_id: r.unit_id!,
      checkout_reservation_id: r.id,
      date: r.departure,
      window_start: zagrebDateTime(r.departure, checkout).toISOString(),
      window_end: next ? zagrebDateTime(next.arrival, checkin).toISOString() : null,
      next_guest_name: next?.guest_name ?? "",
      next_adults: next?.adults ?? null,
      next_children: next?.children ?? null,
      next_arrival: next?.arrival ?? null,
      area_m2: areaByUnit.get(r.unit_id!) ?? 0,
    };
  });

  if (rows.length) {
    const { error } = await db.from("cleanings").upsert(rows, { onConflict: "checkout_reservation_id" });
    if (error) throw new Error("Spremanje čišćenja: " + error.message);
  }

  // vrati otkazana čišćenja ako je rezervacija ponovno aktivna
  const activeIds = active.map((r) => r.id);
  if (activeIds.length) {
    await db.from("cleanings").update({ status: "scheduled" }).eq("status", "canceled").in("checkout_reservation_id", activeIds);
  }
  // otkaži čišćenja otkazanih rezervacija (ako još nisu počela)
  const canceledIds = all.filter((r) => r.canceled).map((r) => r.id);
  if (canceledIds.length) {
    await db
      .from("cleanings")
      .update({ status: "canceled" })
      .in("checkout_reservation_id", canceledIds)
      .in("status", ["scheduled", "confirmed"]);
  }
}

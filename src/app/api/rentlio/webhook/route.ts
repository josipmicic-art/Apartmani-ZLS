import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { upsertReservation, type RentlioReservation } from "@/lib/rentlio";
import { regenerateCleanings } from "@/lib/cleanings";

const CANCEL_EVENTS = new Set(["reservation-canceled", "ota-reservation-canceled"]);
const RESERVATION_EVENTS = new Set([
  "reservation-created", "reservation-updated", "reservation-canceled",
  "ota-reservation-received", "ota-reservation-modified", "ota-reservation-canceled",
]);

/** Rentlio šalje obavijest kad se rezervacija stvori, promijeni ili otkaže. */
export async function POST(request: Request) {
  const expected = process.env.RENTLIO_WEBHOOK_TOKEN;
  let body: { token?: string; event?: { type?: string; id?: string; payload?: RentlioReservation } };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  if (!expected || body.token !== expected) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const ev = body.event;
  if (!ev?.type || !ev.id) return NextResponse.json({ ok: true, ignored: true });

  const db = createAdminClient();
  const { error: dupErr } = await db.from("webhook_events").insert({ id: ev.id, type: ev.type });
  if (dupErr) return NextResponse.json({ ok: true, duplicate: true });

  if (RESERVATION_EVENTS.has(ev.type) && ev.payload?.id) {
    try {
      const unitId = await upsertReservation(db, ev.payload, { forceCanceled: CANCEL_EVENTS.has(ev.type) });
      if (!unitId) return NextResponse.json({ ok: true, ignored: "nije naš apartman" });
      await regenerateCleanings(db);
      await db.from("sync_log").insert({ source: "webhook", ok: true, message: `${ev.type} #${ev.payload.id}` });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await db.from("sync_log").insert({ source: "webhook", ok: false, message: msg });
      // ukloni zapis kako bi Rentlio mogao ponoviti
      await db.from("webhook_events").delete().eq("id", ev.id);
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncReservations } from "@/lib/rentlio";
import { requireMember } from "@/lib/auth";
import { getUnits, unitMap } from "@/lib/data";
import { addDays, longDate, shortDate, todayISO } from "@/lib/dates";
import { cleaningWindow, isTight } from "@/lib/format";
import { Badge, cleaningTone, priorityTone } from "@/components/Badge";
import { HeroHeader } from "@/components/Header";
import { hr, guests } from "@/i18n/hr";
import type { Cleaning, MaintenanceItem, Reservation } from "@/lib/types";

function isStale(ts: string | undefined) {
  return !ts || new Date().getTime() - Date.parse(ts) > 60 * 60 * 1000;
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zagreb", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  return h < 11 ? "Dobro jutro" : h < 18 ? "Dobar dan" : "Dobra večer";
}
function vocative(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return /[bcčćdđfghjklmnprsštvzž]$/i.test(first) ? first + "e" : first;
}

type CleaningRow = Cleaning & { checkout: Pick<Reservation, "guest_name"> | null };

export default async function Danas() {
  const { supabase, profile } = await requireMember();
  if (profile.role !== "owner") redirect("/zadaci");

  // Ako zadnja sinkronizacija s Rentliom nije bila u zadnjih sat vremena, pokreni je u pozadini.
  const { data: lastSync } = await supabase.from("sync_log").select("created_at").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (isStale(lastSync?.created_at)) {
    after(async () => { await syncReservations(createAdminClient(), "manual"); });
  }

  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const [units, resv, cleanings, urgent, supplies] = await Promise.all([
    getUnits(supabase),
    supabase.from("reservations").select("*").eq("canceled", false)
      .or(`arrival.in.(${today},${tomorrow}),departure.in.(${today},${tomorrow})`),
    supabase.from("cleanings").select("*, checkout:reservations!cleanings_checkout_reservation_id_fkey(guest_name)")
      .eq("date", today).neq("status", "canceled").order("window_start"),
    supabase.from("maintenance_items").select("*").eq("priority", "hitno").neq("status", "rijeseno").order("created_at"),
    supabase.from("supply_requests").select("id", { count: "exact", head: true }).eq("status", "nedostaje"),
  ]);
  const supplyCount = supplies.count ?? 0;
  const um = unitMap(units);
  const reservations = (resv.data ?? []) as Reservation[];
  const departures = reservations.filter((r) => r.departure === today);
  const arrivals = reservations.filter((r) => r.arrival === today);
  const cl = (cleanings.data ?? []) as CleaningRow[];
  const items = (urgent.data ?? []) as MaintenanceItem[];
  const tArr = reservations.filter((r) => r.arrival === tomorrow);
  const tDep = reservations.filter((r) => r.departure === tomorrow);
  const name = profile.full_name || profile.email.split("@")[0];

  const nextGuestIn = (unitId: string) =>
    reservations.find((r) => r.unit_id === unitId && r.arrival <= today && r.departure > today);

  return (
    <>
      <HeroHeader kicker={longDate(today)} title={`${greeting()}, ${vocative(name)}`}>
        <div className="flex gap-2.5 mt-3">
          {[
            [departures.length, departures.length === 1 ? "Odlazak" : "Odlaska"],
            [arrivals.length, arrivals.length === 1 ? "Dolazak" : "Dolaska"],
            [cl.length, cl.length === 1 ? "Čišćenje" : "Čišćenja"],
          ].map(([n, l]) => (
            <div key={String(l)} className="flex-1 border border-white/35 px-3 py-2.5 flex flex-col gap-0.5">
              <span className="font-serif text-[22px]">{n}</span>
              <span className="text-xs">{l}</span>
            </div>
          ))}
        </div>
      </HeroHeader>

      <main className="px-5 pt-5 flex flex-col gap-3.5">
        <h2 className="h-section">Čišćenja danas</h2>
        {cl.length === 0 && <p className="text-sm text-muted">Danas nema čišćenja.</p>}
        {cl.map((c) => {
          const u = um.get(c.unit_id);
          const meta = [cleaningWindow(c), c.cleaner_name, isTight(c) ? null : c.next_arrival ? "nije hitno" : null,
            c.next_arrival ? `idući gosti: ${guests(c.next_adults, c.next_children)}` : "idući gost još nije rezerviran"]
            .filter(Boolean).join(" · ");
          const arrivalText = c.next_arrival
            ? c.next_arrival === today ? `dolazi ${c.next_guest_name} u 15:00` : `${c.next_arrival === tomorrow ? "sutra" : shortDate(c.next_arrival)} dolazi ${c.next_guest_name}`
            : "";
          return (
            <Link key={c.id} href="/ciscenje" className="card flex flex-col gap-1.5">
              <div className="flex justify-between items-center gap-2">
                <span className="font-serif text-lg">{u?.name ?? "Apartman"}</span>
                <Badge tone={cleaningTone[c.status]}>{hr.cleaningStatus[c.status]}</Badge>
              </div>
              <div className="text-sm text-muted">{meta}</div>
              {(c.checkout?.guest_name || arrivalText) && (
                <div className="text-[13px] text-muted">
                  {[c.checkout?.guest_name && `Odlazi ${c.checkout.guest_name}`, arrivalText].filter(Boolean).join(" · ")}
                </div>
              )}
            </Link>
          );
        })}

        {items.length > 0 && <h2 className="h-section mt-1.5">Hitno održavanje</h2>}
        {items.map((it) => {
          const u = um.get(it.unit_id);
          const guest = nextGuestIn(it.unit_id);
          return (
            <Link key={it.id} href={`/odrzavanje/${it.id}`} className="card flex justify-between items-center gap-3">
              <span className="flex flex-col gap-1">
                <span className="text-[15px] font-medium">{it.title}</span>
                <span className="text-[13px] text-muted">
                  {[u?.name, it.room.toLowerCase(), guest ? `gost do ${shortDate(guest.departure)}` : null].filter(Boolean).join(" · ")}
                </span>
              </span>
              <Badge tone={priorityTone[it.priority]}>{hr.priority[it.priority]}</Badge>
            </Link>
          );
        })}

        {supplyCount > 0 && (
          <Link href="/nabava" className="card flex justify-between items-center">
            <span className="text-[15px]">Potrošni materijal za nabavu</span>
            <span className="text-sm text-rust font-semibold">{supplyCount} ›</span>
          </Link>
        )}

        <h2 className="h-section mt-1.5">Sutra, {shortDate(tomorrow)}</h2>
        <div className="text-sm text-muted leading-relaxed">
          {tArr.length ? tArr.map((r) => <div key={r.id}>Dolazak: {r.guest_name}, {um.get(r.unit_id ?? "")?.name ?? ""}</div>) : <div>Nema dolazaka</div>}
          {tDep.length ? tDep.map((r) => <div key={r.id}>Odlazak: {r.guest_name}, {um.get(r.unit_id ?? "")?.name ?? ""}</div>) : <div>Nema odlazaka</div>}
        </div>
      </main>
    </>
  );
}

import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getUnits } from "@/lib/data";
import { addDays, daysInMonth, diffDays, monthTitle, shortDate, startOfMonth, startOfWeek, todayISO, weekdayShort } from "@/lib/dates";
import { cleaningWindow, shortName } from "@/lib/format";
import { Header } from "@/components/Header";
import { IconChevron } from "@/components/Icons";
import type { Cleaning, Reservation } from "@/lib/types";

const MONTHS_GEN = ["siječnja", "veljače", "ožujka", "travnja", "svibnja", "lipnja", "srpnja", "kolovoza", "rujna", "listopada", "studenoga", "prosinca"];

export default async function Kalendar({ searchParams }: { searchParams: Promise<{ v?: string; d?: string }> }) {
  const { supabase } = await requireOwner();
  const sp = await searchParams;
  const view = sp.v === "mjesec" ? "mjesec" : "tjedan";
  const today = todayISO();
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(sp.d ?? "") ? sp.d! : today;
  const start = view === "tjedan" ? startOfWeek(anchor) : startOfMonth(anchor);
  const nDays = view === "tjedan" ? 7 : daysInMonth(start);
  const end = addDays(start, nDays); // isključivo
  const days = Array.from({ length: nDays }, (_, i) => addDays(start, i));
  const prev = view === "tjedan" ? addDays(start, -7) : startOfMonth(addDays(start, -1));
  const next = end;

  const [units, resv, cl] = await Promise.all([
    getUnits(supabase),
    supabase.from("reservations").select("*").eq("canceled", false).lt("arrival", end).gt("departure", start).order("arrival"),
    supabase.from("cleanings").select("*").gte("date", start).lt("date", end).neq("status", "canceled").order("window_start"),
  ]);
  const reservations = (resv.data ?? []) as Reservation[];
  const cleanings = (cl.data ?? []) as Cleaning[];
  const unitName = new Map(units.map((u) => [u.id, u]));

  const [, sm, sd] = start.split("-").map(Number);
  const last = addDays(end, -1);
  const [, em, ed] = last.split("-").map(Number);
  const rangeLabel = view === "tjedan"
    ? sm === em ? `${sd}. – ${ed}. ${MONTHS_GEN[em - 1]}` : `${sd}. ${MONTHS_GEN[sm - 1]} – ${ed}. ${MONTHS_GEN[em - 1]}`
    : monthTitle(start);

  // svaki dan = 2 stupca (jutro/popodne): gost stiže popodne, odlazi ujutro
  const cols = nDays * 2;
  const minW = view === "mjesec" ? nDays * 30 + 64 : undefined;

  return (
    <>
      <Header kicker={`${units.length} ${units.length === 1 ? "apartman" : "apartmana"}`} title="Kalendar">
        <div className="flex gap-2 items-center">
          <Link href={`/kalendar?v=tjedan&d=${anchor}`} className={view === "tjedan" ? "chip-on" : "chip"}>Tjedan</Link>
          <Link href={`/kalendar?v=mjesec&d=${anchor}`} className={view === "mjesec" ? "chip-on" : "chip"}>Mjesec</Link>
          <span className="flex-1" />
          <Link href={`/kalendar?v=${view}&d=${prev}`} aria-label="Prethodno" className="p-1 text-olive-dark"><IconChevron dir="left" /></Link>
          <span className="text-[13px] text-muted text-center min-w-[110px]">{rangeLabel}</span>
          <Link href={`/kalendar?v=${view}&d=${next}`} aria-label="Sljedeće" className="p-1 text-olive-dark"><IconChevron /></Link>
        </div>
      </Header>

      <main className="px-5 flex flex-col">
        <div className="overflow-x-auto -mx-5 px-5">
          <div style={{ minWidth: minW }}>
            <div className="grid text-[11px] text-muted text-center pb-2 border-b border-line"
              style={{ gridTemplateColumns: `64px repeat(${nDays}, minmax(0,1fr))` }}>
              <span />
              {days.map((d) => (
                <span key={d} className={d === today ? "text-olive font-semibold" : ""}>
                  {view === "tjedan" && <>{weekdayShort(d)}<br /></>}
                  {Number(d.slice(8))}
                </span>
              ))}
            </div>
            {units.map((u) => {
              const rows = reservations.filter((r) => r.unit_id === u.id);
              return (
                <div key={u.id} className="grid border-b border-line h-16 items-center bg-white"
                  style={{ gridTemplateColumns: `64px repeat(${cols}, minmax(0,1fr))` }}>
                  <div className="font-serif text-[15px] pl-1" style={{ gridColumn: 1, gridRow: 1 }}>{u.short_name || u.name}</div>
                  {rows.map((r) => {
                    const sHalf = Math.max(0, diffDays(start, r.arrival) * 2 + 1); // popodne dana dolaska
                    const eHalf = Math.min(cols - 1, diffDays(start, r.departure) * 2); // jutro dana odlaska
                    if (eHalf < sHalf) return null;
                    const label = [shortName(r.guest_name), view === "tjedan" ? r.channel || null : null].filter(Boolean).join(" · ");
                    return (
                      <div key={r.id} title={`${r.guest_name} · ${shortDate(r.arrival)} – ${shortDate(r.departure)}`}
                        className="h-[30px] bg-sand border border-olive flex items-center px-1.5 text-[11px] whitespace-nowrap overflow-hidden"
                        style={{ gridColumn: `${sHalf + 2} / ${eHalf + 3}`, gridRow: 1 }}>
                        {label}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <section className="flex flex-col gap-2.5 mt-5">
          <h2 className="h-section">{view === "tjedan" ? "Smjene ovaj tjedan" : "Smjene ovaj mjesec"}</h2>
          {cleanings.length === 0 && <p className="text-sm text-muted">Nema smjena gostiju u ovom razdoblju.</p>}
          {cleanings.map((c) => (
            <div key={c.id} className="bg-white border border-line px-3.5 py-3 text-sm flex justify-between gap-3">
              <span>{weekdayShort(c.date)} {shortDate(c.date)} · {unitName.get(c.unit_id)?.name}</span>
              <span className="text-muted text-right">{cleaningWindow(c)}</span>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}

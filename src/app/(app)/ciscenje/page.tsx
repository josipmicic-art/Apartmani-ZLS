import { siteUrl } from "@/lib/site";
import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getSettings, getUnits, lines, unitMap } from "@/lib/data";
import { addDays, monthTitle, shortDate, startOfMonth, daysInMonth, todayISO, weekdayLong, weekdayShort, timeOf } from "@/lib/dates";
import { cleaningWindow, eur } from "@/lib/format";
import { Badge, cleaningTone } from "@/components/Badge";
import { Fab, Header } from "@/components/Header";
import { IconChevron, IconWhatsApp } from "@/components/Icons";
import { SubmitButton } from "@/components/SubmitButton";
import { hr, guests } from "@/i18n/hr";
import { cancelCleaning, setCleaningStatus } from "./actions";
import type { Cleaning } from "@/lib/types";

export default async function Ciscenje({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { supabase } = await requireOwner();
  const { m } = await searchParams;
  const today = todayISO();
  const month = /^\d{4}-\d{2}$/.test(m ?? "") ? `${m}-01` : startOfMonth(today);
  const monthEnd = addDays(month, daysInMonth(month));
  const [units, settings, res, weekRes, supplyRes] = await Promise.all([
    getUnits(supabase),
    getSettings(supabase),
    supabase.from("cleanings").select("*").gte("date", month).lt("date", monthEnd).neq("status", "canceled").order("window_start"),
    supabase.from("cleanings").select("*").gte("date", today).lt("date", addDays(today, 8)).neq("status", "canceled").neq("status", "done").order("window_start"),
    supabase.from("supply_requests").select("id", { count: "exact", head: true }).eq("status", "nedostaje"),
  ]);
  const supplyCount = supplyRes.count ?? 0;
  const um = unitMap(units);
  const list = (res.data ?? []) as Cleaning[];
  const checklistItems = lines(settings.cleaning_checklist);
  const price = Number(String(settings.cleaning_price_per_m2 ?? "").replace(",", "."));
  const m2 = list.reduce((s, c) => s + Number(c.area_m2 || 0), 0);
  const upcoming = list.filter((c) => c.status !== "done");
  const done = list.filter((c) => c.status === "done").reverse();
  const byDay = new Map<string, Cleaning[]>();
  upcoming.forEach((c) => byDay.set(c.date, [...(byDay.get(c.date) ?? []), c]));

  // WhatsApp poruka servisu s rasporedom za idućih 7 dana
  const week = (weekRes.data ?? []) as Cleaning[];
  const site = siteUrl();
  const waText = [
    "Pozdrav! Raspored čišćenja za idućih 7 dana:",
    ...week.map((c) => `• ${weekdayShort(c.date)} ${shortDate(c.date)} – ${um.get(c.unit_id)?.name}, ${cleaningWindow(c)}${c.next_adults ? `, ${guests(c.next_adults, c.next_children)}` : ""}`),
    week.length ? "" : "Nema zakazanih čišćenja.",
    `Molimo potvrdite u aplikaciji: ${site}/zadaci`,
  ].join("\n");
  const phone = (settings.cleaning_whatsapp ?? "").replace(/[^\d]/g, "");
  const waHref = `https://wa.me/${phone}?text=${encodeURIComponent(waText)}`;

  const prevM = startOfMonth(addDays(month, -1)).slice(0, 7);
  const nextM = monthEnd.slice(0, 7);

  return (
    <>
      <Header kicker={`${monthTitle(month)} · servis za čišćenje`} title="Čišćenje"
        right={
          <span className="flex items-center">
            <Link href={`/ciscenje?m=${prevM}`} aria-label="Prethodni mjesec" className="p-1 text-olive-dark"><IconChevron dir="left" /></Link>
            <Link href={`/ciscenje?m=${nextM}`} aria-label="Sljedeći mjesec" className="p-1 text-olive-dark"><IconChevron /></Link>
          </span>
        } />
      <main className="px-5 flex flex-col gap-3.5">
        <div className="grid grid-cols-3 gap-px bg-line border border-line">
          <div className="bg-white px-3 py-3"><div className="text-xs text-muted">{monthTitle(month).split(" ")[0]}</div><div className="font-serif text-2xl">{list.length}</div><div className="text-xs text-muted">čišćenja</div></div>
          <div className="bg-white px-3 py-3"><div className="text-xs text-muted">Površina</div><div className="font-serif text-2xl">{Math.round(m2)}</div><div className="text-xs text-muted">m²</div></div>
          <div className="bg-white px-3 py-3"><div className="text-xs text-muted">Iznos</div><div className="font-serif text-2xl">{price ? eur(Math.round(m2 * price * 100) / 100) : "– €"}</div>
            <Link href="/postavke" className="text-xs text-olive-dark underline">{price ? `${eur(price)}/m²` : "upiši cijenu/m²"}</Link></div>
        </div>

        <Link href="/nabava" className="card flex justify-between items-center">
          <span className="text-[15px]">Potrošni materijal</span>
          <span className={`text-sm ${supplyCount ? "text-rust font-semibold" : "text-muted"}`}>
            {supplyCount ? `za nabavu: ${supplyCount}` : "ništa ne nedostaje"} ›
          </span>
        </Link>

        <a href={waHref} target="_blank" rel="noreferrer" className="btn-outline">
          <IconWhatsApp /> Pošalji raspored servisu (WhatsApp)
        </a>
        {!phone && <p className="text-xs text-muted -mt-2">Broj servisa upiši u <Link href="/postavke" className="underline">Postavkama</Link>.</p>}

        {upcoming.length === 0 && <p className="text-sm text-muted">Nema zakazanih čišćenja u ovom mjesecu.</p>}
        {[...byDay.entries()].map(([day, cs]) => (
          <section key={day} className="flex flex-col gap-2.5">
            <h2 className="h-section mt-1.5">{weekdayLong(day)} {shortDate(day)}</h2>
            {cs.map((c) => (
              <div key={c.id} className="card flex flex-col gap-1.5">
                <div className="flex justify-between items-center gap-2">
                  <span className="font-serif text-lg">{um.get(c.unit_id)?.name}</span>
                  <Badge tone={cleaningTone[c.status]}>{hr.cleaningStatus[c.status]}</Badge>
                </div>
                <div className="text-sm text-muted">
                  {[cleaningWindow(c), c.cleaner_name, c.next_arrival ? guests(c.next_adults, c.next_children) : "idući gost još nije rezerviran", c.note].filter(Boolean).join(" · ")}
                </div>
                {day <= today && c.status !== "in_progress" && (
                  <div className="flex gap-2 mt-1">
                    <form action={setCleaningStatus.bind(null, c.id, "done")} className="flex-1">
                      <SubmitButton className="btn-outline w-full min-h-[40px] text-sm">Označi gotovo</SubmitButton>
                    </form>
                    {!c.checkout_reservation_id && (
                      <form action={cancelCleaning.bind(null, c.id)}>
                        <SubmitButton className="btn-danger min-h-[40px] text-sm" confirm="Otkazati ovo čišćenje?">Otkaži</SubmitButton>
                      </form>
                    )}
                  </div>
                )}
              </div>
            ))}
          </section>
        ))}

        {done.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className="h-section mt-1.5">Završeno</h2>
            {done.map((c) => (
              <Link key={c.id} href={`/ciscenje/${c.id}`} className="bg-white border border-line px-4 py-3 flex justify-between items-center gap-2">
                <span className="flex flex-col gap-0.5">
                  <span className="text-[15px]">{um.get(c.unit_id)?.name}</span>
                  <span className="text-[13px] text-muted">{[`${weekdayShort(c.date)} ${shortDate(c.date)}`, c.cleaner_name, timeOf(c.done_at),
                    checklistItems.length ? `✓ ${(c.checklist ?? []).filter((i) => checklistItems.includes(i)).length}/${checklistItems.length}` : null].filter(Boolean).join(" · ")}</span>
                </span>
                <Badge tone="sage">Gotovo</Badge>
              </Link>
            ))}
          </section>
        )}
      </main>
      <Fab href="/ciscenje/nova" label="Dodaj čišćenje" />
    </>
  );
}
